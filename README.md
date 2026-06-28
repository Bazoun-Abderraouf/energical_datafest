# Notebooks — ENERGICAL Data Intelligence (Challenge 2)

| Notebook | Purpose |
|---|---|
| `01_eda.ipynb` | Exploratory analysis — find and narrate the data's anomalies (the "why"). |
| `02_data_cleaning.ipynb` | The cleaning pipeline — turn the raw file into one trustworthy dataset (the "how"). |

This README documents **`02_data_cleaning.ipynb`**: the problems hidden in the raw data and
how each one was solved. It is the rationale a jury wants to see — *documented* treatment of
intentional imperfections is explicitly graded.

---

## The guiding principle: flag, don't silently delete

The challenge brief says the imperfections are deliberate and that *how you treat them* is
scored. So the pipeline's rule is: **keep every row we can, and attach a `flag_*` / `is_*`
column that records what is wrong with it.** Each downstream analysis (RFM, churn, geography)
then decides what to filter. Only genuinely unrecoverable rows are physically dropped.

Result: **17,263 raw rows → 16,814 clean rows (97.4% retained)** with a full audit trail.

---

## How each main issue was tackled

### 1. The "ghost checkout" pattern — diagnosed, not blindly imputed

**The trap.** An earlier version tried to "mathematically recover" missing amounts via
`amount = quantity × catalogue_price`. We proved this recovers **nothing**: the three core
fields (`produit`, `quantite`, `montant_da`) are *never* missing individually — they vanish
**together** on exactly 101 rows. You cannot compute an amount from a quantity that is also
missing.

**The insight.** All 101 rows share `categorie_produit = "Non catégorisé"`, are single-line
orders, and carry `nouveau_ou_fidele = "Unknown"`. They are order shells created before any
product was attached (MNAR — missing *because* nothing was ever recorded).

**The fix.** Drop **only** those 101 unrecoverable rows. Crucially, *keep* the 9 rows that
miss merely the product name but have valid quantity and amount (real revenue) — fill the name
with `Inconnu` and flag it. Nothing recoverable is thrown away.

### 2. Missing dates — recovered with a validated method, then flagged

**The trap.** 16 orders have no date. Dropping them loses real revenue; naïvely imputing dates
is usually reckless.

**The insight.** We discovered `id_commande_anon` is **perfectly chronological**
(Spearman ρ = 1.000 against date). The order placed just before a dateless one is therefore an
almost-exact estimate.

**The fix.** Forward-fill each missing date along sorted order IDs — and **flag every imputed
value** (`flag_date_imputee`) so it stays auditable. We *validated* the method with a holdout
test (hide a known date, reconstruct it, measure the error):

| Holdout metric | Result |
|---|---|
| Median error | **0 days** |
| Within ±7 days | 99.8% |
| Lands in correct month | 99.3% |

All 16 dates resolve to `2022-02-28` — the true neighbourhood of orders 11164–11170.
Hardened with a `.bfill()` safety net and a numeric sort so a string-typed ID column can never
silently corrupt the fill order.

### 3. One honest definition of revenue

**The trap.** A previous version dropped refunds but kept *pending/unpaid* orders as revenue,
inflating the monetary totals by ~2.3M DZD.

**The fix.** Realized revenue is **only** `Terminée` and `En livraison par NOEST`. Everything
else — returns, refunds, pending, partially paid — is excluded by one consistent rule.

### 4. Amounts — zeros and negatives are different problems

**The trap.** An earlier flag merged `montant_da <= 0`, lumping 62 **negative** amounts in with
456 true **zeros** under the misleading name `is_zero_amount`.

**The fix.** Separate them: `flag_montant_negatif` (62 refund/adjustment artifacts),
`flag_montant_zero` (456 possible promos/free items), and a single `is_valid_monetary`
(`montant_da > 0`) mask to use in every money calculation. Net revenue reconciles to
**219.96M DZD**.

### 5. Wilaya — canonical mapping, not `.str.title()`

**The trap.** `.str.title()` only fixes letter casing. It silently keeps foreign garbage and
cannot unify accent variants.

**The fix.** Match every value **accent- and punctuation-insensitively** against the official
**58 Algerian wilayas**, then flag whatever doesn't match. This immediately caught two foreign
cities that title-casing would have left in the geography charts:

| Flagged value | Reality |
|---|---|
| `Bamako` | Capital of **Mali** |
| `Les Ulis` | A town in **France** |

It also correctly recognises tricky real names like `El M'Ghair` (vs. `El Mghair`) that a
casing-only approach would either miss or mis-handle.

### 6. Category reclassification — keywords, because the catalogue can't help

**The check.** We verified that **0** of the "Non catégorisé" product names exist in the
catalogue — so a catalogue join is impossible. Keyword inference is the only option.

**The fix.** Map products to categories with **word-boundary** regex (so `prise` matches the
word, not a substring), ordered specific → general. **281** products reclassified, each marked
with `flag_categorie_inferee`.

### 7. Wholesale segmentation — at the client level, not per row

**The trap.** A previous version set `is_wholesale` per *line* (`quantite >= 15`), making the
same client "wholesale" on some orders and not others (224 contradictory clients).

**The fix.** Compute one verdict per client (bulk buyer, very frequent, or B2B) and broadcast
it — **0 inconsistencies**. Separately flag `is_mega_client`, the single account that is
**32.8% of all revenue**, so it can never silently distort an average.

---

## Output schema

The pipeline writes `data/interim/transactions_clean.csv` (gitignored) — the 13 original
columns plus this flag system:

| Column | Meaning |
|---|---|
| `is_valid_monetary` | **Use this mask for any revenue calc** (`montant_da > 0`) |
| `flag_montant_negatif` / `flag_montant_zero` | The two amount anomalies, kept separate |
| `flag_date_imputee` | The 16 dates reconstructed from order IDs |
| `flag_wilaya_invalide` + `wilaya_raw` | Foreign/garbage geography, preserved but excluded |
| `flag_categorie_inferee` | Products whose category we inferred |
| `flag_produit_manquant` | Product name was missing (set to `Inconnu`) |
| `flag_hors_periode_officielle` | 2021 rows (real data; brief's "2022–2024" is incomplete) |
| `is_wholesale_client` | Client-level wholesale verdict (consistent across their orders) |
| `is_mega_client` | The 32.8%-of-revenue account |

---

## How to run

```powershell
# From the project root
.\.venv\Scripts\jupyter.exe lab
# open notebooks/02_data_cleaning.ipynb  ->  Run All
```

The notebook locates the project root automatically, so it runs from anywhere.

---

## Validation summary (verified against the real data)

| Check | Result |
|---|---|
| Rows raw → clean | 17,263 → **16,814** (97.4% kept) |
| Remaining nulls | **0** (dates imputed & flagged) |
| Ghost rows removed | 101 (unrecoverable MNAR) |
| Net revenue | 219.96M DZD |
| Date imputation accuracy | median 0 days (holdout) |
| Foreign wilayas caught | Bamako (Mali), Les Ulis (France) |
| Wholesale flag inconsistencies | **0** |

---

## ⚠️ NDA

The output CSV contains real (anonymized) data and **must never be committed** — it is written
to the gitignored `data/interim/`. This notebook is committed only with its **outputs cleared**.

## Next step — one source of truth

This notebook is a self-contained narrative. The logic it pioneered (canonical-wilaya mapping,
keyword category inference, validated date imputation) should be **ported into
`src/cleaning.py`** so the dashboard, churn model, and notebooks all clean data identically.
