Notebooks — ENERGICAL Data Intelligence (Challenge 2)
| Notebook | Purpose |
|---|---|
| 01_eda.ipynb | Exploratory data analysis and anomaly diagnosis. |
| 02_data_cleaning.ipynb | Data cleaning pipeline and audit trail implementation. |
This document details the architecture and rationale behind 02_data_cleaning.ipynb. Documenting treatments for deliberate data imperfections is a core evaluation criterion for this challenge.
Pipeline Design Principle: Flag vs. Drop
Rather than silently discarding imperfect records, the pipeline enforces a strict audit trail: retain all viable rows and append descriptive flag_* or is_* columns. This allows downstream modeling (RFM, churn, geography) to apply custom filtering thresholds while preserving visibility into raw data quality.
 * Raw Rows: 17,263
 * Clean Rows: 16,814
 * Retention Rate: 97.4% with a complete audit trail.
Technical Treatment of Data Imperfections
1. Ghost Checkout Handling (MNAR Rows)
 * Diagnosis: Initial attempts to reconstruct missing amounts via amount = quantity x catalogue_price proved ineffective because the three core fields (produit, quantite, montant_da) vanish simultaneously across exactly 101 records. These rows share categorie_produit = "Non catégorisé" and nouveau_ou_fidele = "Unknown", representing pre-product order shells (Missing Not At Random).
 * Treatment: Drop the 101 unrecoverable order shells. Retain the 9 rows missing only product names (which retain valid quantities and monetary values) by assigning them Inconnu and flagging them.
2. Date Imputation
 * Diagnosis: 16 orders lack timestamps. The primary key id_commande_anon exhibits strict chronological ordering (Spearman correlation of 1.000 against date), making adjacent orders reliable proxies.
 * Treatment: Forward-fill missing dates using sorted order IDs, backed by a .bfill() safety fallback, and mark them with flag_date_imputee.
 * Validation: Tested via a holdout method (masking known dates), yielding a median error of 0 days, 99.8% within plus/minus 7 days, and 99.3% landing in the correct calendar month. All 16 missing records resolve to 2022-02-28.
3. Revenue Definition
 * Diagnosis: Previous iterations mixed pending or unpaid orders into revenue totals, inflating figures by approximately 2.3M DZD.
 * Treatment: Restrict realized revenue strictly to Terminée and En livraison par NOEST. All other statuses (returns, refunds, pending, partial payments) are explicitly excluded via a uniform filter.
4. Monetary Amount Disaggregation
 * Diagnosis: Negative values and zero-amount orders were previously merged under a single flag, confounding refunds with promotional items.
 * Treatment: Separate into distinct indicators (flag_montant_negatif for 62 adjustment/refund artifacts, flag_montant_zero for 456 zero-value items) and define an explicit monetary mask (is_valid_monetary where montant_da > 0). Net realized revenue reconciles to 219.96M DZD.
5. Geographic Normalization (Wilaya)
 * Diagnosis: Standard casing methods (.str.title()) fail to handle accent variants or detect out-of-scope foreign entries.
 * Treatment: Match values accent- and punctuation-insensitively against the official 58 Algerian wilayas, flagging anomalies. This successfully intercepted international records such as Bamako (Mali) and Les Ulis (France), while correctly resolving edge cases like El M'Ghair.
6. Category Reclassification
 * Diagnosis: None of the "Non catégorisé" product names exist in the master catalogue, preventing standard relational joins.
 * Treatment: Apply word-boundary regular expressions ordered from specific to general categories. Reclassified 281 products, tagging each with flag_categorie_inferee.
7. Wholesale Client Segmentation
 * Diagnosis: Row-level wholesale flags (quantite >= 15) resulted in 224 client-level inconsistencies across multiple orders.
 * Treatment: Compute wholesale status at the client level (aggregating behavior for bulk buyers and B2B accounts) and broadcast a unified flag. Additionally, isolate is_mega_client to prevent a single account representing 32.8% of revenue from skewing analytical averages.
Output Schema
The cleaned dataset is written to data/interim/transactions_clean.csv, containing the original 13 columns augmented with these audit flags:
| Column | Description |
|---|---|
| is_valid_monetary | Primary revenue calculation mask (montant_da > 0) |
| flag_montant_negatif / flag_montant_zero | Disaggregated monetary anomaly indicators |
| flag_date_imputee | Indicator for chronologically imputed dates (16 records) |
| flag_wilaya_invalide / wilaya_raw | Preserved foreign or unrecognized geography |
| flag_categorie_inferee | Products categorized via keyword regex |
| flag_produit_manquant | Indicator for missing product names (Inconnu) |
| flag_hors_periode_officielle | Historical 2021 records retained outside the nominal 2022–2024 scope |
| is_wholesale_client | Client-level wholesale classification flag |
| is_mega_client | Indicator for the single major account (32.8% of revenue) |
Execution
Run the cleaning pipeline locally from the project root:
# From the project root
.\.venv\Scripts\jupyter.exe lab
# Open notebooks/02_data_cleaning.ipynb and run all cells

Summary of Pipeline Results
| Metric | Value |
|---|---|
| Row Count (Raw \to Clean) | 17,263 \to 16,814 (97.4% retained) |
| Residual Null Values | 0 |
| Unrecoverable Rows Dropped | 101 (MNAR order shells) |
| Net Realized Revenue | 219.96M DZD |
| Date Imputation Accuracy | Median error = 0 days (holdout tested) |
| Foreign Wilayas Intercepted | Bamako, Les Ulis |
| Wholesale Classification Inconsistencies | 0 |
Security & Next Steps
 * Data Privacy: The output CSV contains anonymized operational data and is excluded from version control (data/interim/). Notebooks are committed with cleared outputs.
 * Production Porting: Logic developed in this notebook (canonical wilaya mapping, keyword category inference, and validated date imputation) should be integrated into src/cleaning.py to ensure consistency across the data pipeline, models, and reporting layers.
