# Churn Model (Phase 3) — Random Forest

Predicts which **established customers** are about to stop buying, so the business can
intervene before they lapse. Trained on the engineered features from Phase 2.

## Files

| File | Role |
|---|---|
| `build_churn_dataset.py` | Builds the **leak-free** training table (point-in-time design) |
| `train_rf.py` | Trains, tunes, evaluates & saves the Random Forest |
| `README.md` | This file |

**Run:**
```powershell
.\.venv\Scripts\python.exe churn_model\build_churn_dataset.py   # -> data/interim/features/churn_dataset.csv
.\.venv\Scripts\python.exe churn_model\train_rf.py              # -> data/interim/models/churn_rf.*
```

---

## The one decision that makes or breaks a churn model: the label

**You cannot build a valid churn label from `rfm_features.csv`.** Its recency is measured at
the *global snapshot* (the last date in the data), so there is no future to observe — and
defining churn as "high recency" then training on recency is **target leakage**.

So we use a **point-in-time (cutoff / horizon) design**:

```
        |<-------- features (history) -------->|<--- label window --->|
  ......|......................................|......................|
   first order                              CUTOFF               CUTOFF + 180d
                                         (2023-12-24)

  features  = computed ONLY from orders on/before the cutoff
  churn = 1 = customer made NO valid purchase in (cutoff, cutoff + 180 days]
```

**Modeling population:** established customers (≥ 2 valid orders by the cutoff), excluding
the single mega-client (a 900-order, 66M-DZD outlier managed individually). Wholesale
customers are kept and flagged (`est_wholesale`). → **574 customers, 81.9% churn.**

Why these choices (data-driven, see the build script):
- **180-day horizon**, not 90 — at 90 days even repeat buyers are ~87% "churned", too degenerate.
- **Established customers only** — one-time buyers are a near-deterministic separate story;
  the actionable question is whether customers *with a relationship* will lapse.

---

## Features (all strictly pre-cutoff — no leakage)

`recence`, `anciennete`, `frequence`, `n_lignes`, `montant_total`, `montant_moyen`,
`panier_median`, `qte_totale`, `n_categories`, `lignes_par_commande`, `gap_moyen_j`,
`gap_median_j`, **`gap_dernier_ratio`** (recency ÷ usual cadence — "how overdue is this
customer vs their own rhythm"), `est_wholesale`.

---

## Modeling choices (the "reviewed" part)

| Concern | How it's handled |
|---|---|
| **Leakage** | Features `<= cutoff`, label in the future window only; builder enforces it; trainer has a sentinel that flags ROC-AUC > 0.98 or any single feature > 0.6 importance |
| **Imbalance (82% churn)** | `class_weight="balanced"`; we judge by **ROC-AUC / PR-AUC**, never accuracy (predicting "all churn" = 82% accuracy but useless) |
| **Threshold** | Tuned for best F1 on **out-of-fold** predictions — *never* on the test set |
| **Honest evaluation** | 5-fold stratified CV for stability + a held-out 25% test set for the final unbiased number |
| **Hyper-parameters** | `GridSearchCV` (n_estimators, max_depth, min_samples_leaf, max_features) scored by ROC-AUC |
| **Explainability** | Impurity importances **and** permutation importances (the reliable kind) |
| **Reproducibility** | Fixed `random_state=42` throughout |
| **Data-quality gates** | Asserts no nulls / inf / duplicate clients before training |

---

## Results (held-out test, 144 customers)

| Metric | Value | Reading |
|---|---|---|
| **ROC-AUC** | **0.81** | Ranks at-risk customers well above chance (0.5) |
| PR-AUC | 0.94 | Strong given the 82% positive base rate |
| CV ROC-AUC | 0.73 ± 0.07 | Stable across folds |
| Brier score | 0.16 | Reasonably calibrated probabilities |
| Churn recall | 0.97 | Catches almost every customer who will lapse |
| Return recall | 0.42 | Hardest part — spotting the few who come back |

**Top drivers (permutation importance):** `recence` and `gap_dernier_ratio` — i.e. *how long
since the last order, relative to the customer's normal rhythm.* Intuitive and leak-free.

**Business output:** scoring all established customers flags **514 at risk = ~27.8M DZD** of
historical value — the headline number for the dashboard's Customers tab.

> Honest framing for the pitch: this is a low-repeat business, so churn is the norm. An
> ROC-AUC of 0.81 means the model **reliably ranks** who is most at risk — which is exactly
> what's needed to prioritise a limited retention budget.

---

## Outputs (gitignored — NDA-safe, under `data/interim/`)

| Artifact | Contents |
|---|---|
| `models/churn_rf.joblib` | Fitted model + tuned threshold + feature list |
| `models/churn_rf_metrics.json` | Every metric above |
| `models/churn_rf_importances.csv` | Impurity + permutation importances |
| `features/churn_dataset.csv` | The leak-free training table |

## Possible next steps
- Calibrate probabilities (isotonic / Platt) if exact probabilities are needed.
- Compare against Gradient Boosting (`src/churn.py`) on the same dataset.
- Add seasonality/basket-derived features per customer for a small lift.
