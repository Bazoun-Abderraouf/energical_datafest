from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import classification_report, roc_auc_score
from sklearn.model_selection import train_test_split

HORIZON_DAYS = 90  # "3 prochains mois"


def build_churn_dataset(
    df: pd.DataFrame,
    cutoff: pd.Timestamp | str,
    horizon_days: int = HORIZON_DAYS,
    revenue_only: bool = True,
) -> pd.DataFrame:
    """Construit la table (features + label churn) au niveau client."""
    cutoff = pd.Timestamp(cutoff)
    horizon_end = cutoff + pd.Timedelta(days=horizon_days)

    if revenue_only:
        if "is_valid_monetary" in df.columns:
            data = df[df["is_valid_monetary"]]
        else:
            data = df[df["montant_da"] > 0]
    else:
        data = df
    data = data.dropna(subset=["date_commande", "id_client", "montant_da"])

    past = data[data["date_commande"] <= cutoff]
    future = data[(data["date_commande"] > cutoff) & (data["date_commande"] <= horizon_end)]

    # Features sur l'historique (<= cutoff)
    feats = past.groupby("id_client").agg(
        recence=("date_commande", lambda s: (cutoff - s.max()).days),
        anciennete=("date_commande", lambda s: (cutoff - s.min()).days),
        frequence=("id_commande_anon", "nunique"),
        montant_total=("montant_da", "sum"),
        montant_moyen=("montant_da", "mean"),
        n_categories=("categorie_produit", "nunique"),
        qte_totale=("quantite", "sum"),
    )
    feats["est_b2b"] = (
        past.groupby("id_client")["type_client"].agg(lambda s: (s == "B2B").mean()) >= 0.5
    ).astype(int)

    rachat = set(future["id_client"].unique())
    feats["churn"] = (~feats.index.isin(rachat)).astype(int)

    return feats.reset_index()


def train_churn_model(dataset: pd.DataFrame, test_size: float = 0.25, random_state: int = 42):
    feature_cols = [
        "recence", "anciennete", "frequence", "montant_total",
        "montant_moyen", "n_categories", "qte_totale", "est_b2b",
    ]
    X = dataset[feature_cols].fillna(0)
    y = dataset["churn"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, random_state=random_state, stratify=y
    )
    model = GradientBoostingClassifier(random_state=random_state)
    model.fit(X_train, y_train)

    proba = model.predict_proba(X_test)[:, 1]
    pred = (proba >= 0.5).astype(int)
    metrics = {
        "roc_auc": roc_auc_score(y_test, proba),
        "report": classification_report(y_test, pred, digits=3),
        "taux_churn_reel": float(y.mean()),
    }
    return model, X_test, y_test, metrics


def dzd_at_risk(dataset: pd.DataFrame, model, threshold: float = 0.5) -> dict:
    feature_cols = [
        "recence", "anciennete", "frequence", "montant_total",
        "montant_moyen", "n_categories", "qte_totale", "est_b2b",
    ]
    proba = model.predict_proba(dataset[feature_cols].fillna(0))[:, 1]
    at_risk = dataset.loc[proba >= threshold]
    return {
        "n_clients_a_risque": int(len(at_risk)),
        "dzd_a_risque": float(at_risk["montant_total"].sum()),
        "part_clients": float(len(at_risk) / len(dataset)),
    }


if __name__ == "__main__":
    try:
        from .cleaning import load_clean
    except ImportError:
        from cleaning import load_clean

    df = load_clean()
    # Cutoff = 3 mois avant la derniere date observee (pour avoir un horizon complet)
    cutoff = df["date_commande"].max() - pd.Timedelta(days=HORIZON_DAYS)
    ds = build_churn_dataset(df, cutoff)
    print(f"Cutoff={cutoff.date()}  clients={len(ds)}  taux churn={ds['churn'].mean():.1%}")
    model, Xte, yte, metrics = train_churn_model(ds)
    print(f"ROC-AUC = {metrics['roc_auc']:.3f}")
    print(metrics["report"])
    print(dzd_at_risk(ds, model))
