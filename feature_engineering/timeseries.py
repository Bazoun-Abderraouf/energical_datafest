from __future__ import annotations
import numpy as np
import pandas as pd

_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
           "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def _money(df: pd.DataFrame) -> pd.DataFrame:
    return df[df["is_valid_monetary"]].dropna(subset=["date_commande"]).copy()


def _partial_edges(df: pd.DataFrame):
    d = _money(df)
    dmin, dmax = d["date_commande"].min(), d["date_commande"].max()
    first = pd.Period(dmin, "M") if dmin.day > 1 else None
    last = pd.Period(dmax, "M") if dmax != (dmax + pd.offsets.MonthEnd(0)) else None
    return first, last


def _complete_money(df: pd.DataFrame) -> pd.DataFrame:
    d = _money(df)
    bad = [p for p in _partial_edges(df) if p is not None]
    if not bad:
        return d
    return d[~d["date_commande"].dt.to_period("M").isin(bad)]


def _calendar_means(d: pd.DataFrame) -> pd.Series:
    monthly_total = d.groupby(d["date_commande"].dt.to_period("M"))["montant_da"].sum()
    cal = monthly_total.groupby(monthly_total.index.month).mean()
    return cal.reindex(range(1, 13)).fillna(0.0)

def monthly_metrics(df: pd.DataFrame) -> pd.DataFrame:
    d = _money(df)
    d["mois"] = d["date_commande"].dt.to_period("M")
    m = d.groupby("mois").agg(
        revenu=("montant_da", "sum"),
        commandes=("id_commande_anon", "nunique"),
        clients=("id_client", "nunique"),
        unites=("quantite", "sum"),
    )
    m = m.reindex(pd.period_range(m.index.min(), m.index.max(), freq="M")).fillna(0)
    m["panier_moyen"] = (m["revenu"] / m["commandes"].replace(0, np.nan)).round(0)
    m["yoy_%"] = (m["revenu"].pct_change(12) * 100).round(1)

    first, last = _partial_edges(df)
    m["is_complete"] = ~m.index.isin([p for p in (first, last) if p is not None])

    m["trend"] = m["seasonal"] = m["resid"] = np.nan
    try:
        from statsmodels.tsa.seasonal import STL
        comp = m[m["is_complete"]]
        s = comp["revenu"].astype(float)
        s.index = comp.index.to_timestamp()
        s = s.asfreq("MS")
        if len(s) >= 24:
            res = STL(s, period=12, robust=True).fit()
            m.loc[m["is_complete"], "trend"] = res.trend.values.round(0)
            m.loc[m["is_complete"], "seasonal"] = res.seasonal.values.round(0)
            m.loc[m["is_complete"], "resid"] = res.resid.values.round(0)
    except Exception as e:
        print(f"[timeseries] STL skipped: {e}")

    return m.reset_index(names="mois")

def _fit_hw(s: pd.Series, horizon: int):
    """Holt-Winters; multiplicative seasonality (best fit) with additive fallback."""
    from statsmodels.tsa.holtwinters import ExponentialSmoothing
    for seasonal in ("mul", "add"):
        try:
            if seasonal == "mul" and (s <= 0).any():
                continue
            fit = ExponentialSmoothing(s, trend="add", seasonal=seasonal,
                                       seasonal_periods=12).fit()
            return fit, seasonal
        except Exception:
            continue
    raise RuntimeError("Holt-Winters failed to fit")


def forecast_revenue(df: pd.DataFrame, horizon: int = 6, holdout: int = 6,
                     exclude_mega_wholesale: bool = True) -> dict:
    pop = df
    if exclude_mega_wholesale:
        pop = df[~df["is_mega_client"] & ~df["is_wholesale_client"]]

    all_rev = df.loc[df["is_valid_monetary"], "montant_da"].sum()
    pop_rev = pop.loc[pop["is_valid_monetary"], "montant_da"].sum()

    m = monthly_metrics(pop)
    comp = m[m["is_complete"]].copy()
    s = pd.Series(comp["revenu"].values,
                  index=comp["mois"].dt.to_timestamp(), dtype="float64").asfreq("MS")

    metrics = {
        "population": "retail (excl. mega & wholesale)" if exclude_mega_wholesale else "all revenue",
        "n_months": len(s),
        "excluded_revenue_share_%": round((1 - pop_rev / all_rev) * 100, 1),
    }

    if len(s) >= 24 + holdout:
        fit_bt, _ = _fit_hw(s.iloc[:-holdout], holdout)
        pred = fit_bt.forecast(holdout)
        test = s.iloc[-holdout:]
        metrics.update({
            "backtest_mape_%": round(float(np.abs((test.values - pred.values) / test.values).mean() * 100), 1),
            "backtest_mae": round(float(np.abs(test.values - pred.values).mean()), 0),
            "holdout_months": holdout,
        })

    fit, seasonal = _fit_hw(s, horizon)
    metrics["seasonality"] = seasonal

    last_complete = s.index.max()
    last_actual = (pop.loc[pop["is_valid_monetary"], "date_commande"].max()
                   .to_period("M").to_timestamp())
    gap = (last_actual.year - last_complete.year) * 12 + (last_actual.month - last_complete.month)
    fc = fit.forecast(max(gap, 0) + horizon)
    fc = fc[fc.index > last_actual].iloc[:horizon]
    out = pd.DataFrame({
        "mois": fc.index.to_period("M").astype(str),
        "revenu_prevu": fc.values.round(0),
    })
    metrics["forecast_window"] = f"{out['mois'].iloc[0]} → {out['mois'].iloc[-1]}"
    return {"forecast": out, "metrics": metrics, "history": s}

def seasonality_index(df: pd.DataFrame) -> pd.DataFrame:
    cal = _calendar_means(_complete_money(df))
    idx = (cal / cal.mean() * 100).round(0)
    return pd.DataFrame({"mois_num": range(1, 13), "mois": _MONTHS,
                         "revenu_moyen_mensuel": cal.values.round(0),
                         "indice_saison": idx.values})


def category_seasonality(df: pd.DataFrame) -> pd.DataFrame:
    d = _complete_money(df)
    rows = []
    for cat, sub in d.groupby("categorie_produit"):
        cal = _calendar_means(sub)
        if cal.sum() == 0:
            continue
        idx = cal / cal.mean() * 100
        winter = cal.reindex([12, 1, 2]).sum()
        summer = cal.reindex([6, 7, 8]).sum()
        peak_month = int(cal.idxmax())
        rows.append({
            "categorie": cat,
            "revenu_total": round(sub["montant_da"].sum()),
            "mois_pic": _MONTHS[peak_month - 1],
            "indice_pic": round(idx.max()),
            "ratio_hiver_ete": round(winter / summer, 2) if summer else np.nan,
        })
    return pd.DataFrame(rows).sort_values("revenu_total", ascending=False).reset_index(drop=True)


def restock_plan(df: pd.DataFrame, catalogue: pd.DataFrame | None = None,
                 default_lead_days: int = 45) -> pd.DataFrame:
    d = _complete_money(df)
    lead_by_cat, global_lead = {}, default_lead_days
    if catalogue is not None and "delai_reappro_jours" in catalogue.columns:
        lead = pd.to_numeric(catalogue["delai_reappro_jours"], errors="coerce")
        global_lead = float(np.nanmedian(lead)) if lead.notna().any() else default_lead_days
        if "categorie" in catalogue.columns:
            lead_by_cat = (catalogue.assign(_l=lead).dropna(subset=["_l"])
                           .groupby("categorie")["_l"].median().to_dict())

    rows = []
    for cat, sub in d.groupby("categorie_produit"):
        cal = _calendar_means(sub)
        if cal.sum() == 0:
            continue
        peak = int(cal.idxmax())
        lead_days = lead_by_cat.get(cat, global_lead)
        months_back = int(np.ceil(lead_days / 30))
        order_month = ((peak - months_back - 1) % 12) + 1
        rows.append({
            "categorie": cat,
            "revenu_total": round(sub["montant_da"].sum()),
            "mois_pic_demande": _MONTHS[peak - 1],
            "delai_reappro_j": round(lead_days),
            "commander_avant": _MONTHS[order_month - 1],
        })
    return (pd.DataFrame(rows).sort_values("revenu_total", ascending=False)
            .reset_index(drop=True))
