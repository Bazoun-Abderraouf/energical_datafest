from __future__ import annotations
import numpy as np
import pandas as pd


# ----------------------------------------------------------------- scoring
def _freq_score(freq: int) -> int:
    if freq >= 5:
        return 4
    if freq >= 3:
        return 3
    return int(freq)  # 1 -> 1, 2 -> 2


def _quartile(series: pd.Series, ascending_is_good: bool) -> pd.Series:
    ranks = series.rank(method="first")
    labels = [1, 2, 3, 4] if ascending_is_good else [4, 3, 2, 1]
    return pd.qcut(ranks, 4, labels=labels).astype(int)


_ACTIONS = {
    "Champions":            "Reward & upsell — they are the core revenue.",
    "Loyal":                "Nurture with loyalty perks; ask for referrals.",
    "Potential Loyalist":   "Onboard with a 2nd-order incentive.",
    "New / Promising":      "Welcome series; convert the first into a habit.",
    "At Risk":              "Win-back campaign before they churn.",
    "Can't Lose Them":      "High-value but cooling — personal outreach now.",
    "Hibernating / Lost":   "Low-cost reactivation or let go.",
}


def _segment(r: int, f: int, m: int) -> str:
    if r >= 4 and f >= 4:
        return "Champions"
    if r >= 3 and f >= 3:
        return "Loyal"
    if r >= 4 and f <= 2:
        return "New / Promising"
    if r >= 3 and f <= 2:
        return "Potential Loyalist"
    if r <= 2 and f >= 4:
        return "Can't Lose Them"
    if r == 2:
        return "At Risk"
    return "Hibernating / Lost"


def compute_rfm(df: pd.DataFrame, snapshot_date: pd.Timestamp | None = None) -> pd.DataFrame:
    d = df.dropna(subset=["date_commande", "id_client"]).copy()
    money = d[d["is_valid_monetary"]]

    if snapshot_date is None:
        snapshot_date = d["date_commande"].max() + pd.Timedelta(days=1)

    base = d.groupby("id_client").agg(
        recence=("date_commande", lambda s: (snapshot_date - s.max()).days),
        anciennete=("date_commande", lambda s: (snapshot_date - s.min()).days),
        frequence=("id_commande_anon", "nunique"),
        n_lignes=("id_transaction", "count"),
        n_categories=("categorie_produit", "nunique"),
        is_wholesale_client=("is_wholesale_client", "max"),
        is_mega_client=("is_mega_client", "max"),
    )
    mon = money.groupby("id_client").agg(
        montant=("montant_da", "sum"),
        qte_totale=("quantite", "sum"),
    )
    rfm = base.join(mon, how="left").fillna({"montant": 0.0, "qte_totale": 0.0}).reset_index()

    primary = (money.groupby(["id_client", "categorie_produit"])["montant_da"].sum()
                    .reset_index()
                    .sort_values("montant_da", ascending=False)
                    .drop_duplicates("id_client")
                    .set_index("id_client")["categorie_produit"])
    rfm["categorie_principale"] = rfm["id_client"].map(primary).fillna("Inconnu")

    rfm["panier_moyen"] = (rfm["montant"] / rfm["frequence"]).round(0)
    rfm["lignes_par_commande"] = (rfm["n_lignes"] / rfm["frequence"]).round(2)
    tenure_floor = rfm["anciennete"].clip(lower=30)
    rfm["valeur_mensuelle_est"] = np.where(
        rfm["frequence"] >= 2,
        (rfm["montant"] / tenure_floor * 30).round(0),
        np.nan,
    )

    rfm["R"] = _quartile(rfm["recence"], ascending_is_good=False)
    rfm["F"] = rfm["frequence"].apply(_freq_score)
    rfm["M"] = _quartile(rfm["montant"], ascending_is_good=True)
    rfm["rfm_cell"] = rfm["R"].astype(str) + rfm["F"].astype(str) + rfm["M"].astype(str)
    rfm["rfm_sum"] = rfm["R"] + rfm["F"] + rfm["M"]
    rfm["segment"] = [_segment(r, f, m) for r, f, m in zip(rfm["R"], rfm["F"], rfm["M"])]
    rfm["action_recommandee"] = rfm["segment"].map(_ACTIONS)

    return rfm.sort_values("montant", ascending=False).reset_index(drop=True)


AT_RISK_SEGMENTS = ["At Risk", "Can't Lose Them", "Hibernating / Lost"]


def segment_summary(rfm: pd.DataFrame) -> pd.DataFrame:
    g = rfm.groupby("segment").agg(
        clients=("id_client", "nunique"),
        revenu_total=("montant", "sum"),
        revenu_moyen=("montant", "mean"),
        recence_med=("recence", "median"),
        frequence_med=("frequence", "median"),
    )
    g["part_clients_%"] = (g["clients"] / g["clients"].sum() * 100).round(1)
    g["part_revenu_%"] = (g["revenu_total"] / g["revenu_total"].sum() * 100).round(1)
    g["valeur_a_risque"] = g.index.isin(AT_RISK_SEGMENTS)
    money_cols = ["revenu_total", "revenu_moyen", "recence_med", "frequence_med"]
    g[money_cols] = g[money_cols].round(0)
    return g.sort_values("revenu_total", ascending=False)


def value_at_risk(rfm: pd.DataFrame) -> dict:
    risk = rfm[rfm["segment"].isin(AT_RISK_SEGMENTS)]
    return {
        "clients_a_risque": int(risk["id_client"].nunique()),
        "dzd_a_risque": float(risk["montant"].sum()),
        "part_revenu_%": round(risk["montant"].sum() / rfm["montant"].sum() * 100, 1),
    }
