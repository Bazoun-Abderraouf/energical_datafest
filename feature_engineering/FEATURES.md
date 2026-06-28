# Feature dictionary — Phase 2 outputs

Every engineered column, its meaning, and how it's computed. All files live in the
gitignored `data/interim/features/`.

---

## `rfm_features.csv` — one row per client (4,031)

| Column | Type | Meaning |
|---|---|---|
| `id_client` | str | Anonymised client id |
| `recence` | int | Days since last order (snapshot = last date + 1) |
| `anciennete` | int | Days since first order (tenure) |
| `frequence` | int | Number of distinct orders |
| `n_lignes` | int | Number of order lines |
| `n_categories` | int | Distinct product categories bought |
| `montant` | float | Lifetime revenue (valid-monetary rows only) |
| `qte_totale` | float | Total units purchased |
| `categorie_principale` | str | Category the client spends most on |
| `panier_moyen` | float | Average order value (`montant / frequence`) |
| `lignes_par_commande` | float | Avg lines per order |
| `valeur_mensuelle_est` | float | Monthly spend rate — **repeat buyers only** (NaN for one-timers); tenure floored at 30 days so a recent one-off can't fake a value |
| `R` | int 1–4 | Recency score (4 = most recent) — rank quartile |
| `F` | int 1–4 | Frequency score — **business bins** (1→1, 2→2, 3-4→3, 5+→4) |
| `M` | int 1–4 | Monetary score — rank quartile |
| `rfm_cell` | str | Concatenated `R F M` (e.g. `444`) |
| `rfm_sum` | int 3–12 | `R + F + M` |
| `segment` | str | One of 7 segments (see below) |
| `action_recommandee` | str | Next-best-action for that segment |
| `is_wholesale_client` | bool | Client-level wholesale verdict (from cleaning) |
| `is_mega_client` | bool | The single ~33%-of-revenue account |

**Segments:** Champions · Loyal · Potential Loyalist · New / Promising · At Risk ·
Can't Lose Them · Hibernating / Lost. The last three are tagged `valeur_a_risque` (churn target).

## `rfm_segment_summary.csv` — one row per segment

`clients`, `revenu_total`, `revenu_moyen`, `recence_med`, `frequence_med`,
`part_clients_%`, `part_revenu_%`, `valeur_a_risque` (bool).

---

## `monthly_timeseries.csv` — one row per month (37)

| Column | Meaning |
|---|---|
| `mois` | Calendar month (`YYYY-MM`) |
| `revenu`, `commandes`, `clients`, `unites` | Monthly totals |
| `panier_moyen` | Avg order value that month |
| `yoy_%` | Year-over-year revenue growth |
| `is_complete` | `False` for the partial first/last half-months (excluded from trend & forecast) |
| `trend`, `seasonal`, `resid` | STL decomposition (complete months only) |

## `seasonality_index.csv` — month-of-year (12)
`mois_num`, `mois`, `revenu_moyen_mensuel`, `indice_saison` (**100 = average month**; Dec = 159).
Computed as the *mean* monthly revenue per calendar month over **complete months only**, so
unequal month occurrence counts (June appears 4×, others 3×) and partial months can't bias it.

## `category_seasonality.csv` — per category
`revenu_total`, `mois_pic`, `indice_pic`, `ratio_hiver_ete` (winter ÷ summer).

## `forecast_revenue.csv` — next 6 months
`mois`, `revenu_prevu`. Holt-Winters on the **retail base** (excl. mega & wholesale, ~52%
of revenue removed as non-forecastable). Backtest MAPE ≈ 16%.

## `restock_plan.csv` — per category
`mois_pic_demande`, `delai_reappro_j` (median supplier lead time from catalogue),
`commander_avant` (peak month minus lead time = the order-by month).

---

## `basket_rules_product.csv` / `basket_rules_category.csv` — association rules

| Column | Meaning |
|---|---|
| `si_achete` | Antecedent items (the basket so far) |
| `alors_aussi` | Consequent item(s) recommended |
| `n_si` / `n_alors` | Item counts of antecedent / consequent (robust to product names containing ' + ') |
| `support` | Share of orders containing the whole itemset |
| `confidence` | P(consequent \| antecedent) |
| `lift` | How many × more likely than chance (**> 1 = real association**) |
| `leverage`, `conviction` | Additional strength metrics |
| `commandes_concernees` | Order count behind the rule |

## `basket_recommendations.csv` — best single cross-sell per antecedent
`si_achete` → `alors_aussi`, with `lift`, `confidence`, `commandes_concernees`.
