from __future__ import annotations
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import (average_precision_score, balanced_accuracy_score,
                             brier_score_loss, classification_report,
                             confusion_matrix, f1_score, precision_recall_curve,
                             roc_auc_score)
from sklearn.model_selection import (GridSearchCV, StratifiedKFold,
                                     cross_val_predict, train_test_split)
import joblib

RANDOM_STATE = 42
TEST_SIZE = 0.25
CV_FOLDS = 5
TARGET = "churn"
ID_COL = "id_client"
VALUE_COL = "montant_total" 

PARAM_GRID = {
    "n_estimators": [300, 500],
    "max_depth": [None, 6, 10],
    "min_samples_leaf": [1, 3, 5],
    "max_features": ["sqrt", 0.5],
}


def find_root(start: Path) -> Path:
    p = start.resolve()
    while p != p.parent:
        if (p / "data").exists():
            return p
        p = p.parent
    return start

def load_dataset(root: Path) -> pd.DataFrame:
    path = root / "data" / "interim" / "features" / "churn_dataset.csv"
    if not path.exists():
        raise FileNotFoundError(
            f"{path} not found. Run: python churn_model/build_churn_dataset.py")
    df = pd.read_csv(path)
    feature_cols = [c for c in df.columns if c not in (ID_COL, TARGET)]
    # hard data-quality guards before training
    assert df[TARGET].notna().all(), "target has nulls"
    assert df[feature_cols].isna().sum().sum() == 0, "features have nulls"
    assert not np.isinf(df[feature_cols].to_numpy(dtype=float)).any(), "features have inf"
    assert df[ID_COL].is_unique, "duplicate clients in dataset"
    return df

def tune_threshold(model, X_train, y_train, cv) -> float:
    """Pick the probability threshold that maximises F1 on OUT-OF-FOLD predictions."""
    oof = cross_val_predict(model, X_train, y_train, cv=cv,
                            method="predict_proba", n_jobs=-1)[:, 1]
    prec, rec, thr = precision_recall_curve(y_train, oof)
    f1 = 2 * prec * rec / (prec + rec + 1e-12)
    # precision_recall_curve returns len(thr) = len(prec) - 1
    best = int(np.nanargmax(f1[:-1])) if len(thr) else 0
    return float(thr[best]) if len(thr) else 0.5

def dzd_at_risk(df: pd.DataFrame, proba: np.ndarray, threshold: float) -> dict:
    flagged = proba >= threshold
    return {
        "clients_flagged": int(flagged.sum()),
        "dzd_at_risk": float(df.loc[flagged, VALUE_COL].sum()),
        "share_of_clients_%": round(flagged.mean() * 100, 1),
    }

def main() -> None:
    root = find_root(Path(__file__).parent)
    df = load_dataset(root)
    feature_cols = [c for c in df.columns if c not in (ID_COL, TARGET)]
    X, y = df[feature_cols], df[TARGET].astype(int)

    print(f"Dataset: {len(df)} customers | churn rate {y.mean()*100:.1f}% "
          f"| {len(feature_cols)} features")

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=TEST_SIZE, random_state=RANDOM_STATE, stratify=y)

    cv = StratifiedKFold(n_splits=CV_FOLDS, shuffle=True, random_state=RANDOM_STATE)

    base = RandomForestClassifier(class_weight="balanced", random_state=RANDOM_STATE,
                                  n_jobs=-1)
    grid = GridSearchCV(base, PARAM_GRID, scoring="roc_auc", cv=cv, n_jobs=-1)
    grid.fit(X_train, y_train)
    model = grid.best_estimator_
    print(f"\nBest params: {grid.best_params_}")
    print(f"CV ROC-AUC : {grid.best_score_:.3f} "
          f"(+/- {grid.cv_results_['std_test_score'][grid.best_index_]:.3f})")

    threshold = tune_threshold(model, X_train, y_train, cv)

    proba_test = model.predict_proba(X_test)[:, 1]
    pred_default = (proba_test >= 0.5).astype(int)
    pred_tuned = (proba_test >= threshold).astype(int)

    roc = roc_auc_score(y_test, proba_test)
    pr = average_precision_score(y_test, proba_test)
    metrics = {
        "n_train": int(len(X_train)), "n_test": int(len(X_test)),
        "churn_rate_%": round(float(y.mean() * 100), 1),
        "cv_roc_auc": round(float(grid.best_score_), 3),
        "cv_roc_auc_std": round(float(grid.cv_results_["std_test_score"][grid.best_index_]), 3),
        "test_roc_auc": round(float(roc), 3),
        "test_pr_auc": round(float(pr), 3),
        "test_brier": round(float(brier_score_loss(y_test, proba_test)), 3),
        "tuned_threshold": round(threshold, 3),
        "test_f1_default@0.5": round(float(f1_score(y_test, pred_default)), 3),
        "test_f1_tuned": round(float(f1_score(y_test, pred_tuned)), 3),
        "test_balanced_acc_tuned": round(float(balanced_accuracy_score(y_test, pred_tuned)), 3),
        "best_params": grid.best_params_,
        "features": feature_cols,
    }

    print(f"\n=== HELD-OUT TEST ({len(X_test)} customers) ===")
    print(f"ROC-AUC : {roc:.3f}   PR-AUC : {pr:.3f}   Brier : {metrics['test_brier']:.3f}")
    print(f"Tuned threshold (OOF-F1): {threshold:.3f}")
    print("\nClassification report @ tuned threshold "
          "(class 1 = churn, class 0 = will return):")
    print(classification_report(y_test, pred_tuned, digits=3,
                                target_names=["return (0)", "churn (1)"]))
    cm = confusion_matrix(y_test, pred_tuned)
    print(f"Confusion matrix [rows=actual, cols=pred]:\n{cm}")

    perm = permutation_importance(model, X_test, y_test, n_repeats=10,
                                  random_state=RANDOM_STATE, scoring="roc_auc", n_jobs=-1)
    imp = (pd.DataFrame({
        "feature": feature_cols,
        "impurity_importance": model.feature_importances_.round(4),
        "permutation_importance": perm.importances_mean.round(4),
        "permutation_std": perm.importances_std.round(4),
    }).sort_values("permutation_importance", ascending=False).reset_index(drop=True))
    print("\nTop features (by permutation importance):")
    print(imp.head(8).to_string(index=False))

    top = imp["permutation_importance"].iloc[0]
    if roc > 0.98 or top > 0.6:
        print("\n[!] LEAKAGE SENTINEL: suspiciously strong result — review feature "
              f"timing (test ROC-AUC={roc:.3f}, top perm importance={top:.3f}).")
    else:
        print("\n[ok] Leakage sentinel passed (no single feature or score is suspicious).")

    proba_full = model.predict_proba(X)[:, 1]
    biz = dzd_at_risk(df, proba_full, threshold)
    metrics["business"] = biz
    print(f"\nBusiness: {biz['clients_flagged']} customers flagged at risk "
          f"({biz['share_of_clients_%']}%) = {biz['dzd_at_risk']:,.0f} DZD of historical value.")

    out_dir = root / "data" / "interim" / "models"
    out_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": model, "threshold": threshold, "features": feature_cols},
                out_dir / "churn_rf.joblib")
    (out_dir / "churn_rf_metrics.json").write_text(json.dumps(metrics, indent=2))
    imp.to_csv(out_dir / "churn_rf_importances.csv", index=False)
    print(f"\nSaved model + metrics + importances -> {out_dir}")

if __name__ == "__main__":
    main()
