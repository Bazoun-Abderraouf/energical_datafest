from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (accuracy_score, average_precision_score,
                             classification_report, confusion_matrix,
                             precision_recall_curve, precision_score,
                             recall_score, roc_auc_score)
from sklearn.model_selection import (GroupShuffleSplit, StratifiedGroupKFold,
                                     cross_val_predict)

RANDOM_STATE = 42

NON_FEATURES = ("id_client", "cutoff", "churn")


def _find_root(start: Path) -> Path:
    p = start.resolve()
    while p != p.parent:
        if (p / "data").exists():
            return p
        p = p.parent
    return start


def load_churn_dataset(path: str | Path | None = None) -> pd.DataFrame:
    """Load the canonical leak-free churn table (single source of truth).

    Built by ``churn_model/build_churn_dataset.py``. We deliberately do NOT
    rebuild it here so the GB model and the RF model are compared on identical
    rows, label and features.
    """
    if path is None:
        path = _find_root(Path(__file__).parent) / "data" / "interim" / "features" / "churn_dataset.csv"
    path = Path(path)
    if not path.exists():
        raise FileNotFoundError(
            f"{path} not found. Build it first:\n"
            f"    python churn_model/build_churn_dataset.py")
    return pd.read_csv(path)


def feature_columns(dataset: pd.DataFrame) -> list[str]:
    """Single source of truth for the feature list (no copy-pasted name lists)."""
    return [c for c in dataset.columns if c not in NON_FEATURES]


def build_model(random_state: int = RANDOM_STATE) -> RandomForestClassifier:
    """The estimator — defined once so training and CV can never drift apart.

    ponytail: this exact config (RF, n=600, max_depth=6, min_samples_leaf=5) was
    picked by a 5-fold grouped-CV bake-off vs GradientBoosting / HistGB / LogReg /
    ExtraTrees / voting ensembles on this 364-row balanced panel; the depth/leaf
    caps regularize against the small n (accuracy plateaus ~0.69 — the data ceiling,
    so heavier tuning just overfits CV). Re-run the bake-off if the data grows.
    """
    return RandomForestClassifier(n_estimators=600, max_depth=6, min_samples_leaf=5,
                                  random_state=random_state, n_jobs=-1)


def cv_ranking(dataset: pd.DataFrame, *, random_state: int = RANDOM_STATE) -> dict:
    """Seed-stable HEADLINE metric: 5-fold grouped-CV ranking over the whole panel.

    This is the number to quote — unlike a single train/test split it does not hinge
    on one lucky seed, and it is grouped by ``id_client`` so no customer leaks across
    folds.
    """
    feats = feature_columns(dataset)
    X = dataset[feats].fillna(0.0)
    y = dataset["churn"].astype(int)
    groups = dataset["id_client"]
    cv = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=random_state)
    proba = cross_val_predict(build_model(random_state), X, y, groups=groups, cv=cv,
                              method="predict_proba", n_jobs=-1)[:, 1]
    pred = (proba >= 0.5).astype(int)
    return {"cv_roc_auc": round(float(roc_auc_score(y, proba)), 3),
            "cv_pr_auc": round(float(average_precision_score(y, proba)), 3),
            "cv_accuracy": round(float(accuracy_score(y, pred)), 3),
            "cv_precision": round(float(precision_score(y, pred, zero_division=0)), 3)}


def choose_threshold(y_true, proba, *, target_recall: float | None = None,
                     objective: str = "accuracy"):
    """Pick the decision threshold on these (out-of-fold) predictions.

    * ``target_recall`` set     -> highest-precision threshold whose churn recall
      is >= target (the honest way to "deliver a recall floor"); a guard flags it
      when the threshold has collapsed into the "flag everyone" baseline.
    * else ``objective="accuracy"`` (default) -> threshold maximising accuracy. On
      this BALANCED panel that is the principled choice and what the brief asks for.
    * else ``objective="f1"``   -> threshold maximising F1 (recall-leaning).

    Returns ``(threshold, info)`` documenting the operating point.
    """
    prec, rec, thr = precision_recall_curve(y_true, proba)
    base_rate = float(np.mean(y_true))

    if target_recall is not None:
        ok = np.where(rec[:-1] >= target_recall)[0]
        idx = int(ok.max()) if ok.size else 0
        t = float(thr[idx]) if len(thr) else 0.5
        mode = f"recall>={target_recall:.3f}"
    elif objective == "f1":
        f1 = 2 * prec * rec / (prec + rec + 1e-12)
        idx = int(np.nanargmax(f1[:-1])) if len(thr) else 0
        t = float(thr[idx]) if len(thr) else 0.5
        mode = "f1"
    else:
        cands = np.unique(np.r_[thr, 0.5]) if len(thr) else np.array([0.5])
        t = float(cands[int(np.argmax([accuracy_score(y_true, proba >= c) for c in cands]))])
        mode = "accuracy"

    pred = (proba >= t).astype(int)
    op_recall = recall_score(y_true, pred)
    op_prec = precision_score(y_true, pred, zero_division=0)
    degenerate = (op_prec <= base_rate + 0.02) or (recall_score(y_true, pred, pos_label=0) < 0.10)
    return t, {
        "mode": mode,
        "threshold": round(t, 4),
        "recall_churn": round(float(op_recall), 3),
        "precision_churn": round(float(op_prec), 3),
        "share_flagged": round(float(pred.mean()), 3),
        "base_rate": round(base_rate, 3),
        "degenerate_like_flag_everyone": bool(degenerate),
    }


def operating_points(y_true, proba) -> pd.DataFrame:
    """Trade-off table so the recall target is judged against its real cost."""
    rows = []
    specs = [("default@0.5", 0.5, None, None),
             ("accuracy-opt", None, None, "accuracy"),
             ("F1-optimal", None, None, "f1"),
             ("recall>=0.80", None, 0.80, None),
             ("recall>=0.90", None, 0.90, None)]
    for tag, fixed, tr, obj in specs:
        if fixed is not None:
            t = fixed
        elif tr is not None:
            t = choose_threshold(y_true, proba, target_recall=tr)[0]
        else:
            t = choose_threshold(y_true, proba, objective=obj)[0]
        pred = (proba >= t).astype(int)
        rows.append({
            "operating_point": tag,
            "threshold": round(float(t), 3),
            "recall_churn": round(recall_score(y_true, pred), 3),
            "precision_churn": round(precision_score(y_true, pred, zero_division=0), 3),
            "return_recall": round(recall_score(y_true, pred, pos_label=0), 3),
            "share_flagged": round(float(pred.mean()), 3),
        })
    return pd.DataFrame(rows)


def train_churn_model(dataset: pd.DataFrame, *, target_recall: float | None = None,
                      test_size: float = 0.25, random_state: int = RANDOM_STATE):
    """Train the model, pick the threshold out-of-fold, evaluate on a held-out split.

    The dataset is a PANEL (a customer appears at several cutoffs), so every split
    is grouped by ``id_client``: no customer is in both train and test, and the
    out-of-fold threshold tuning is group-aware too. ``target_recall=None`` (default)
    picks the F1-optimal threshold; pass a float to chase a recall target instead.
    Returns ``(model, threshold, X_test, y_test, metrics)``.
    """
    feats = feature_columns(dataset)
    X = dataset[feats].fillna(0.0)
    y = dataset["churn"].astype(int)
    groups = dataset["id_client"]

    tr_idx, te_idx = next(GroupShuffleSplit(
        n_splits=1, test_size=test_size, random_state=random_state).split(X, y, groups))
    X_tr, X_te = X.iloc[tr_idx], X.iloc[te_idx]
    y_tr, y_te = y.iloc[tr_idx], y.iloc[te_idx]
    g_tr = groups.iloc[tr_idx]

    cv = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=random_state)
    model = build_model(random_state)

    oof = cross_val_predict(model, X_tr, y_tr, groups=g_tr, cv=cv,
                            method="predict_proba", n_jobs=-1)[:, 1]
    threshold, op_info = choose_threshold(y_tr, oof, target_recall=target_recall)

    model.fit(X_tr, y_tr)
    proba_te = model.predict_proba(X_te)[:, 1]
    pred_te = (proba_te >= threshold).astype(int)

    metrics = {
        "n_train": int(len(X_tr)), "n_test": int(len(X_te)),
        "churn_rate": round(float(y.mean()), 3),
        "test_roc_auc": round(float(roc_auc_score(y_te, proba_te)), 3),
        "test_pr_auc": round(float(average_precision_score(y_te, proba_te)), 3),
        "operating_point": op_info,
        "test_accuracy": round(float(accuracy_score(y_te, pred_te)), 3),
        "test_recall_churn": round(float(recall_score(y_te, pred_te)), 3),
        "test_precision_churn": round(float(precision_score(y_te, pred_te, zero_division=0)), 3),
        "test_return_recall": round(float(recall_score(y_te, pred_te, pos_label=0)), 3),
        "report": classification_report(y_te, pred_te, digits=3,
                                        target_names=["return (0)", "churn (1)"]),
        "confusion_matrix": confusion_matrix(y_te, pred_te).tolist(),
        "features": feats,
    }
    return model, threshold, X_te, y_te, metrics


def dzd_at_risk(dataset: pd.DataFrame, model, threshold: float) -> dict:
    """Historical revenue of customers scored as churn = 'DZD at risk' (pitch number).

    Scores ONE row per customer — their most recent checkpoint — so the panel does
    not double-count. Portfolio sizing figure, not an out-of-sample metric.
    """
    latest = (dataset.sort_values("cutoff").groupby("id_client", as_index=False).tail(1))
    feats = feature_columns(dataset)
    proba = model.predict_proba(latest[feats].fillna(0.0))[:, 1]
    flagged = proba >= threshold
    return {
        "clients_at_risk": int(flagged.sum()),
        "dzd_at_risk": float(latest.loc[flagged, "montant_total"].sum()),
        "share_clients": round(float(flagged.mean()), 3),
    }


def main() -> None:
    ds = load_churn_dataset()
    feats = feature_columns(ds)
    print(f"Dataset: {len(ds)} established customers | churn rate {ds['churn'].mean():.1%} "
          f"| {len(feats)} features")

    cv = cv_ranking(ds)
    print(f"\nHEADLINE - 5-fold grouped CV (seed-stable, no customer leaks across folds):")
    print(f"  ROC-AUC={cv['cv_roc_auc']:.3f}  PR-AUC={cv['cv_pr_auc']:.3f}  "
          f"accuracy={cv['cv_accuracy']:.3f}  precision={cv['cv_precision']:.3f}")

    model, threshold, X_te, y_te, metrics = train_churn_model(ds)

    print(f"Held-out split (one seed): ROC-AUC={metrics['test_roc_auc']:.3f}  "
          f"PR-AUC={metrics['test_pr_auc']:.3f}")
    print(f"\nChosen operating point ({metrics['operating_point']['mode']}): "
          f"threshold={threshold:.3f}")
    if metrics["operating_point"]["degenerate_like_flag_everyone"]:
        print("  [!] WARNING: this operating point flags ~everyone -- precision ~= base "
              "rate and almost no returning customer is spared. It is statistically "
              "equivalent to 'contact every customer'. Quote ROC-AUC, not this recall.")
    print(f"  test accuracy       = {metrics['test_accuracy']:.3f}")
    print(f"  test churn-precision= {metrics['test_precision_churn']:.3f}")
    print(f"  test churn-recall   = {metrics['test_recall_churn']:.3f}")
    print(f"  test return-recall  = {metrics['test_return_recall']:.3f}")

    proba_te = model.predict_proba(X_te)[:, 1]
    print("\nOperating-point trade-off (held-out test):")
    print(operating_points(y_te, proba_te).to_string(index=False))

    print("\nTop churn drivers (RF feature importance):")
    imp = pd.Series(model.feature_importances_, index=metrics["features"])
    print(imp.sort_values(ascending=False).head(6).round(3).to_string())

    print("\nClassification report @ chosen threshold:")
    print(metrics["report"])

    biz = dzd_at_risk(ds, model, threshold)
    print(f"Business: {biz['clients_at_risk']} customers flagged "
          f"({biz['share_clients']:.0%}) = {biz['dzd_at_risk']:,.0f} DZD historical value.")


if __name__ == "__main__":
    main()
