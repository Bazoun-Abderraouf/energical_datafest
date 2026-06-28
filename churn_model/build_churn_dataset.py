from __future__ import annotations
from pathlib import Path
import numpy as np
import pandas as pd

MIN_ORDERS = 3            
ALIVE_WITHIN_DAYS = 270  
EXCLUDE_MEGA = True       

HORIZON_MODE = "fixed"     
LAMBDA = 2.0               
HORIZON_MIN = 90          
HORIZON_MAX = 365          

WARMUP_DAYS = 360         
CUTOFF_STEP_DAYS = 90      

FEATURE_COLS = [
    "recence", "anciennete", "frequence", "n_lignes", "montant_total",
    "montant_moyen", "panier_median", "qte_totale", "n_categories",
    "lignes_par_commande", "gap_moyen_j", "gap_median_j", "gap_cv",
    "gap_dernier_ratio", "orders_per_year", "recent_share_180", "est_wholesale",
]


def find_root(start: Path) -> Path:
    p = start.resolve()
    while p != p.parent:
        if (p / "data").exists():
            return p
        p = p.parent
    return start


def _gap_stats(days: np.ndarray) -> tuple[float, float, float]:
    """(mean gap, median gap, gap coefficient-of-variation) from sorted order days."""
    if len(days) < 2:
        return (np.nan, np.nan, np.nan)
    g = np.diff(np.sort(days))
    mean = float(g.mean())
    cv = float(g.std() / mean) if mean > 0 else 0.0
    return (mean, float(np.median(g)), cv)


def _features_at_cutoff(orders: pd.DataFrame, lines: pd.DataFrame,
                        cutoff_day: int) -> pd.DataFrame:
    """Per-customer leak-free features computed from history strictly <= cutoff.

    `orders` = one row per (client, order): order_day, order_value.
    `lines`  = raw transaction lines (for line-level counts/qty/categories).
    """
    o = orders[orders["order_day"] <= cutoff_day]
    l = lines[lines["day"] <= cutoff_day]
    if o.empty:
        return pd.DataFrame()

    og = o.groupby("id_client")
    feats = pd.DataFrame({
        "frequence": og["id_commande_anon"].nunique(),
        "last_day": og["order_day"].max(),
        "first_day": og["order_day"].min(),
        "montant_total": og["order_value"].sum(),
        "panier_median": og["order_value"].median(),
    })
    feats["recence"] = cutoff_day - feats["last_day"]
    feats["anciennete"] = cutoff_day - feats["first_day"]
    feats["montant_moyen"] = feats["montant_total"] / feats["frequence"]
    feats["orders_per_year"] = feats["frequence"] / (feats["anciennete"] / 365.0).clip(lower=0.25)

    gstats = og["order_day"].apply(lambda s: _gap_stats(s.to_numpy()))
    feats[["gap_moyen_j", "gap_median_j", "gap_cv"]] = pd.DataFrame(
        gstats.tolist(), index=gstats.index)
    feats["gap_dernier_ratio"] = feats["recence"] / feats["gap_median_j"].clip(lower=1)

    recent = (o[o["order_day"] > cutoff_day - 180].groupby("id_client")["order_value"].sum())
    feats["recent_share_180"] = (recent.reindex(feats.index).fillna(0.0)
                                 / feats["montant_total"].clip(lower=1e-9))

    lg = l.groupby("id_client")
    feats["n_lignes"] = lg["id_transaction"].count()
    feats["qte_totale"] = lg["quantite"].sum()
    feats["n_categories"] = lg["categorie_produit"].nunique()
    feats["est_wholesale"] = lg["is_wholesale_client"].max().astype(int)
    feats["lignes_par_commande"] = feats["n_lignes"] / feats["frequence"]
    return feats


def build_churn_dataset(df: pd.DataFrame, *, min_orders: int = MIN_ORDERS,
                        alive_within_days: int = ALIVE_WITHIN_DAYS,
                        horizon_mode: str = HORIZON_MODE, lam: float = LAMBDA,
                        horizon_min: int = HORIZON_MIN, horizon_max: int = HORIZON_MAX,
                        warmup_days: int = WARMUP_DAYS, step_days: int = CUTOFF_STEP_DAYS,
                        exclude_mega: bool = EXCLUDE_MEGA) -> pd.DataFrame:
    """Return the leak-free churn PANEL: one row per (active customer, cutoff)."""
    d = df[df["is_valid_monetary"]].dropna(subset=["date_commande", "id_client"]).copy()
    if exclude_mega and "is_mega_client" in d.columns:
        d = d[~d["is_mega_client"]]

    base = d["date_commande"].min().normalize()
    d["day"] = (d["date_commande"] - base).dt.days
    last_day = int(d["day"].max())

    orders = (d.groupby(["id_client", "id_commande_anon"])
                .agg(order_day=("day", "min"), order_value=("montant_da", "sum"))
                .reset_index())

    cutoffs = list(range(warmup_days, last_day - horizon_min + 1, step_days))
    panel: list[pd.DataFrame] = []
    for cut in cutoffs:
        feats = _features_at_cutoff(orders, d, cut)
        if feats.empty:
            continue

        feats = feats[(feats["frequence"] >= min_orders)
                      & (feats["recence"] <= alive_within_days)].copy()
        if feats.empty:
            continue

        if horizon_mode == "adaptive":
            window = (lam * feats["gap_median_j"]).clip(horizon_min, horizon_max)
        else:
            window = pd.Series(horizon_max, index=feats.index, dtype=float)

        observable = (cut + window) <= last_day
        feats, window = feats[observable], window[observable]
        if feats.empty:
            continue

        fut = orders[orders["order_day"] > cut]
        next_day = fut.groupby("id_client")["order_day"].min()
        next_gap = (next_day.reindex(feats.index) - cut)
        feats["churn"] = ((next_gap.isna()) | (next_gap > window)).astype(int)

        feats["cutoff"] = (base + pd.Timedelta(days=cut)).date()
        panel.append(feats.reset_index())

    if not panel:
        raise RuntimeError("No observations produced — relax the population gates.")

    out = pd.concat(panel, ignore_index=True)
    out = out.fillna({c: 0.0 for c in FEATURE_COLS})
    cols = ["id_client", "cutoff", *FEATURE_COLS, "churn"]
    out = out[cols]
    out.attrs.update(horizon_mode=horizon_mode, min_orders=min_orders,
                     alive_within_days=alive_within_days,
                     n_cutoffs=len(cutoffs), n_customers=out["id_client"].nunique())
    return out


def main() -> None:
    root = find_root(Path(__file__).parent)
    df = pd.read_csv(root / "data" / "interim" / "transactions_clean.csv",
                     parse_dates=["date_commande"])
    for c in ["is_valid_monetary", "is_wholesale_client", "is_mega_client"]:
        df[c] = df[c].astype(bool)

    ds = build_churn_dataset(df)
    out_dir = root / "data" / "interim" / "features"
    out_dir.mkdir(parents=True, exist_ok=True)
    ds.to_csv(out_dir / "churn_dataset.csv", index=False)

    a = ds.attrs
    print(f"horizon={a['horizon_mode']} (<= {HORIZON_MAX}d)  min_orders={a['min_orders']}  "
          f"alive_within={a['alive_within_days']}d  cutoffs={a['n_cutoffs']}")
    print(f"observations={len(ds):,}  unique_customers={a['n_customers']:,}  "
          f"churn_rate={ds['churn'].mean()*100:.1f}%")
    print(f"nulls in features: {int(ds[FEATURE_COLS].isna().sum().sum())}")
    print(f"-> {out_dir / 'churn_dataset.csv'}")


if __name__ == "__main__":
    main()
