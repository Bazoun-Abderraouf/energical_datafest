from __future__ import annotations
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.metrics import (accuracy_score, average_precision_score,
                             classification_report, confusion_matrix,
                             precision_recall_curve, precision_score,
                             recall_score, roc_auc_score, f1_score)
from sklearn.model_selection import (GroupShuffleSplit, StratifiedGroupKFold,
                                     cross_val_predict)
import warnings
warnings.filterwarnings('ignore')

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
    if path is None:
        path = _find_root(Path(__file__).parent) / "data" / "interim" / "features" / "churn_dataset.csv"
    path = Path(path)
    if not path.exists():
        raise FileNotFoundError("Dataset not found. Run build_churn_dataset.py first.")
    return pd.read_csv(path)

def feature_columns(dataset: pd.DataFrame) -> list[str]:
    return [c for c in dataset.columns if c not in NON_FEATURES]

def build_model(model_type: str = "rf", random_state: int = RANDOM_STATE, scale_pos_weight: float = 1.0):
    if model_type == "xgb":
        from xgboost import XGBClassifier
        return XGBClassifier(
            n_estimators=150, max_depth=3, learning_rate=0.05, 
            subsample=0.8, colsample_bytree=0.8, reg_lambda=5.0, 
            scale_pos_weight=scale_pos_weight, # Handles imbalance for XGBoost
            random_state=random_state, n_jobs=-1, eval_metric="logloss"
        )
    elif model_type == "lgbm":
        from lightgbm import LGBMClassifier
        return LGBMClassifier(
            n_estimators=150, max_depth=3, num_leaves=7, 
            learning_rate=0.05, subsample=0.8, colsample_bytree=0.8, 
            reg_lambda=5.0, class_weight="balanced", # Built-in balancing
            random_state=random_state, n_jobs=-1, verbose=-1
        )
    else: # Default: Random Forest
        from sklearn.ensemble import RandomForestClassifier
        return RandomForestClassifier(
            n_estimators=600, max_depth=6, min_samples_leaf=5,
            class_weight="balanced", # Built-in balancing
            random_state=random_state, n_jobs=-1
        )

def cv_ranking(dataset: pd.DataFrame, model_type: str = "rf", random_state: int = RANDOM_STATE) -> dict:
    feats = feature_columns(dataset)
    X = dataset[feats].fillna(0.0)
    y = dataset["churn"].astype(int)
    groups = dataset["id_client"]
    
    # Calculate pos_weight for XGBoost
    pos_weight = (len(y) - y.sum()) / y.sum() if y.sum() > 0 else 1.0
    
    cv = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=random_state)
    model = build_model(model_type, random_state, scale_pos_weight=pos_weight)

    proba = cross_val_predict(model, X, y, groups=groups, cv=cv, method="predict_proba", n_jobs=-1)[:, 1]

    prec_curve, rec_curve, thr_curve = precision_recall_curve(y, proba)
    f1_curve = 2 * prec_curve * rec_curve / (prec_curve + rec_curve + 1e-12)
    best_idx = int(np.nanargmax(f1_curve[:-1])) if len(thr_curve) else 0
    best_thr = float(thr_curve[best_idx]) if len(thr_curve) else 0.5

    pred = (proba >= best_thr).astype(int)
    
    return {
        "model": model_type.upper(),
        "cv_roc_auc": round(float(roc_auc_score(y, proba)), 3),
        "cv_pr_auc": round(float(average_precision_score(y, proba)), 3),
        "opt_threshold": round(best_thr, 3),
        "cv_f1": round(float(f1_score(y, pred)), 3),
        "cv_accuracy": round(float(accuracy_score(y, pred)), 3),
        "cv_precision": round(float(precision_score(y, pred, zero_division=0)), 3),
        "cv_recall": round(float(recall_score(y, pred)), 3)
    }

def main() -> None:
    ds = load_churn_dataset()
    print(f"Dataset: {len(ds)} established customers | churn rate {ds['churn'].mean():.1%}\n")
    print("="*85)
    print("🏆 ALGORITHM BAKE-OFF: 5-FOLD CROSS VALIDATION (WITH F1-OPTIMAL THRESHOLDS)")
    print("="*85)
    
    models_to_test = ["rf", "xgb", "lgbm"]
    results = []
    
    for m in models_to_test:
        print(f"Training {m.upper()}...")
        try:
            res = cv_ranking(ds, model_type=m)
            results.append(res)
        except ImportError:
            print(f"  -> Skipping {m.upper()}: library not installed.")

    # Print the comparison table
    print("\n" + "="*85)
    print(f"{'MODEL':<8} | {'ROC-AUC':<8} | {'PR-AUC':<8} | {'BEST_THR':<8} | {'F1-SCORE':<8} | {'PRECISION':<10} | {'RECALL':<8}")
    print("-" * 85)

    results.sort(key=lambda x: x["cv_roc_auc"], reverse=True)
    
    for r in results:
        print(f"{r['model']:<8} | {r['cv_roc_auc']:<8} | {r['cv_pr_auc']:<8} | {r['opt_threshold']:<8} | {r['cv_f1']:<8} | {r['cv_precision']:<10} | {r['cv_recall']:<8}")
    
    print("="*85)
    winner = results[0]
    print(f"🥇 WINNER: {winner['model']} with a ROC-AUC of {winner['cv_roc_auc']}")
    print(f"💡 PITCH THIS: \"Our {winner['model']} model caught {winner['cv_recall']*100:.0f}% of churning VIPs")
    print(f"               by optimizing the decision threshold to {winner['opt_threshold']}!\"")

if __name__ == "__main__":
    main()