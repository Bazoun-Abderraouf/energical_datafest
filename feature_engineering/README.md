# Feature Engineering (Phase 2) — ENERGICAL Data Intelligence

This folder turns the **cleaned** dataset from Phase 1
(`data/interim/transactions_clean.csv`) into the three feature families that power the
models and the dashboard: **RFM**, **time series**, and **market basket**.

> Folder named `feature_engineering` (underscore) so Python can `import` the modules —
> a space would break imports on every OS.

---

## Files

| File | What it does |
|---|---|
| `rfm.py` | Customer RFM scores, 7 segments, enrichment, value-at-risk |
| `timeseries.py` | Monthly metrics, STL decomposition, seasonality index, **validated forecast**, **restock plan** |
| `basket.py` | Apriori frequent itemsets → cross-sell association rules |
| `build_features.py` | Orchestrator — runs everything and enforces **quality gates** |
| `03_feature_engineering.ipynb` | Narrated, visual walkthrough (outputs stripped for NDA) |
| `FEATURES.md` | Data dictionary — every output column defined |
| `README.md` | This file |

**Run everything headless:**
```powershell
.\.venv\Scripts\python.exe feature_engineering\build_features.py
```

---

## Where the outputs are

All feature sets are written to **`data/interim/features/`** — a **gitignored** folder
(NDA: real data never enters git). They are regenerated in seconds from the script above.

| Output CSV | Grain | Key columns |
|---|---|---|
| `rfm_features.csv` | 1 row / client (4,031) | `R`,`F`,`M`,`rfm_cell`,`segment`,`valeur_mensuelle_est`,`action_recommandee` |
| `rfm_segment_summary.csv` | 1 row / segment (7) | clients, revenue, % shares, `valeur_a_risque` |
| `monthly_timeseries.csv` | 1 row / month (37) | `revenu`,`trend`,`seasonal`,`resid`,`yoy_%`,`is_complete` |
| `seasonality_index.csv` | 1 row / month-of-year (12) | `indice_saison` (100 = average) |
| `category_seasonality.csv` | 1 row / category | `mois_pic`,`ratio_hiver_ete` |
| `forecast_revenue.csv` | next 6 months | `revenu_prevu` (retail base, MAPE ≈ 16%) |
| `restock_plan.csv` | 1 row / category | `mois_pic_demande`,`delai_reappro_j`,`commander_avant` |
| `basket_rules_category.csv` | association rules | `si_achete`,`alors_aussi`,`lift`,`confidence` |
| `basket_rules_product.csv` | association rules (442) | same, product level |
| `basket_recommendations.csv` | best cross-sell / product (117) | `si_achete` → `alors_aussi` |

See `FEATURES.md` for a full column-by-column data dictionary.

---

## The approaches (and why they're the right call)

### 1. RFM — scoring adapted to a one-time-buyer business

Classic RFM scores all three dimensions by quartiles. **That fails here**, because 81% of
customers buy exactly once — quartiles would scatter identical one-order customers across
Frequency scores 1–4 at random. So:

- **Frequency uses business bins** (`1 order → 1, 2 → 2, 3-4 → 3, 5+ → 4`) — meaningful and stable.
- **Recency & Monetary use rank-based quartiles** — robust to ties and the heavy revenue skew.
- **Enrichment beyond R/F/M**: tenure, average order value, lines-per-order, primary category.
- **A safe value estimate** (`valeur_mensuelle_est`): monthly spend rate for **repeat buyers
  only**, with the tenure floored at 30 days so a recent one-off order can't fake a huge value.
  One-time buyers get NaN — we don't pretend to know their recurring value.
- **A next-best-action per segment** (`action_recommandee`) — turns the segmentation into
  something a non-technical director can act on directly.
- The **mega-client and wholesale buyers are flagged, not dropped**, so the dashboard can
  isolate them — the single mega-client alone is ~33% of revenue and would otherwise distort
  the Monetary quartiles.

**Result:** 7 clean segments. **Champions = 79 customers (2%) but 45% of revenue.**
And the pitch headline — **value at risk: 2,015 customers in churn-prone segments = 61.6M DZD
(28% of revenue)** — computed by `value_at_risk()`.

### 2. Time series — separating trend from the winter spike

- **STL decomposition** (Seasonal-Trend on monthly revenue, 12-month period) splits revenue
  into **trend / seasonal / residual**, so we can say *"the winter spike is seasonal, the
  underlying trend is X"* instead of conflating the two.
- A **seasonality index** rebases each month so 100 = an average month — instantly readable:
  **December = 159 (+59%)**, June = 50 (−50%). Computed as a mean over *complete* months
  (occurrence-robust), so unequal month counts and partial edges don't bias it.
- **Per-category seasonality** isolates the driver: **Sanitaire peaks in December with a
  winter/summer ratio of 2.06×** (boilers).
- **Partial-month handling.** The data starts 2021-06-21 and ends 2024-06-21, so the first
  and last calendar months are half-months. They're detected and flagged `is_complete=False`,
  and excluded from the trend and forecast so they can't bend the curve.

### 2b. A *validated* forecast — and the decision that makes it credible

A naïve forecast of total monthly revenue backtests at **MAPE ≈ 65%** — useless. The reason
is structural: one account is ~33% of revenue and orders erratically. So we forecast the
**stable retail base** (excluding the mega-client and wholesale buyers, ~52% of revenue) and
manage the big accounts separately, the way a real business would.

- Model: **Holt-Winters** (additive trend, multiplicative seasonality, 12-month period).
- **Validated with a holdout backtest** (last 6 months hidden, then predicted):
  **MAPE ≈ 16%** — a number you can defend, not a black box.

### 2c. Restock plan — seasonality × supplier lead time

`restock_plan()` joins each category's peak-demand month with the catalogue's median
`delai_reappro_jours` and backs off by that lead time to produce a concrete **order-by month**:

| Category | Peak demand | Lead time | Order by |
|---|---|---|---|
| Sanitaire | December | 30 d | **November** |
| Électricité | February | 21 d | January |
| Menuiserie | January | 46 d | November |

That single table answers the brief's *"when do we restock boilers before winter?"* directly.

### 3. Market basket — a real cross-sell engine

- Built at **two granularities**: category level (the broad story) and **product level**
  (the actual recommendation engine), justified because **40% of orders contain ≥2 products**.
- **Apriori frequent itemsets → association rules** with the full metric set (support,
  confidence, **lift**, leverage, conviction). We keep only rules with **lift > 1** (bought
  together more than chance) and rank by lift.
- Product level is restricted to products appearing in **≥20 orders**, keeping the itemset
  search tractable and the rules statistically meaningful.
- Frozensets are rendered as readable `A + B` strings for the CSV and dashboard.

**Result:** 442 product rules. The strongest are intuitive and immediately actionable —
e.g. *Prise Simple + Interrupteur* (outlet + switch, **lift 176**), *Doorbell + intercom
monitor* (**lift 139**), *Heat-exchanger 16 + 18* (**lift 117**). These become "frequently
bought together" prompts in the Products tab.

---

## How Phase 2 feeds Phase 3

| Feature set | Powers |
|---|---|
| `rfm_features.csv` | Churn-model inputs · dashboard **Customers** tab |
| `monthly_timeseries.csv` + `seasonality_index.csv` | **Forecast** tab + restock alert |
| `category_seasonality.csv` | The boiler/winter restock story |
| `basket_*` | Cross-sell engine · **Products** tab |

---

## Design notes

- **Pure functions + thin orchestrator.** The modules take a DataFrame and return DataFrames
  (easy to test and reuse); `build_features.py` handles all file I/O. The notebook only
  visualizes.
- **One upstream dependency.** Everything reads the single Phase-1 output, so the pipeline
  boundary is clean: `raw → cleaned → features → models`.
- **Quality gates.** `build_features.py` ends with 7 self-checks (RFM coverage, score ranges,
  segment reconciliation, all rules `lift > 1`, no null months, forecast MAPE < 25%). The run
  **fails loudly** if any gate breaks — the pipeline proves its own outputs before modeling.
- **NDA.** Outputs live in gitignored `data/interim/features/`; the notebook is committed with
  outputs cleared. Never `git add` a CSV.
