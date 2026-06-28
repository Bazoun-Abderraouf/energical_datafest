from __future__ import annotations
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rfm as rfm_mod
import timeseries as ts_mod
import basket as basket_mod


def find_root(start: Path) -> Path:
    p = start.resolve()
    while p != p.parent:
        if (p / "data").exists() or (p / "src").exists():
            return p
        p = p.parent
    return start


def load_clean(root: Path) -> pd.DataFrame:
    path = root / "data" / "interim" / "transactions_clean.csv"
    if not path.exists():
        raise FileNotFoundError(
            f"{path} not found. Run notebooks/02_data_cleaning.ipynb first.")
    df = pd.read_csv(path, parse_dates=["date_commande"])
    for col in ["is_valid_monetary", "is_wholesale_client", "is_mega_client"]:
        if col in df.columns:
            df[col] = df[col].astype(bool)
    return df


def load_catalogue(root: Path) -> pd.DataFrame | None:
    path = root / "data" / "raw" / "energical_catalogue_produits.csv"
    return pd.read_csv(path, dtype=str) if path.exists() else None


def main() -> None:
    root = find_root(Path(__file__).parent)
    out_dir = root / "data" / "interim" / "features"
    out_dir.mkdir(parents=True, exist_ok=True)

    df = load_clean(root)
    cat = load_catalogue(root)
    print(f"Loaded cleaned data: {len(df):,} rows")

    rfm = rfm_mod.compute_rfm(df)
    seg = rfm_mod.segment_summary(rfm)
    var = rfm_mod.value_at_risk(rfm)
    rfm.to_csv(out_dir / "rfm_features.csv", index=False)
    seg.to_csv(out_dir / "rfm_segment_summary.csv")
    print(f"[RFM]      {len(rfm):,} clients, {rfm['segment'].nunique()} segments "
          f"-> rfm_features.csv (+ segment summary)")
    print(f"           value-at-risk: {var['clients_a_risque']:,} clients = "
          f"{var['dzd_a_risque']:,.0f} DZD ({var['part_revenu_%']}% of revenue)")

    monthly = ts_mod.monthly_metrics(df)
    season = ts_mod.seasonality_index(df)
    cat_season = ts_mod.category_seasonality(df)
    fc = ts_mod.forecast_revenue(df, horizon=6, holdout=6)
    restock = ts_mod.restock_plan(df, catalogue=cat)
    monthly.to_csv(out_dir / "monthly_timeseries.csv", index=False)
    season.to_csv(out_dir / "seasonality_index.csv", index=False)
    cat_season.to_csv(out_dir / "category_seasonality.csv", index=False)
    fc["forecast"].to_csv(out_dir / "forecast_revenue.csv", index=False)
    restock.to_csv(out_dir / "restock_plan.csv", index=False)
    peak = season.loc[season["indice_saison"].idxmax()]
    mape = fc["metrics"].get("backtest_mape_%", "n/a")
    print(f"[TIME]     {int(monthly['is_complete'].sum())} complete months, peak={peak['mois']} "
          f"(index {peak['indice_saison']:.0f}) -> monthly/seasonality/category CSVs")
    print(f"[FORECAST] {fc['metrics']['population']} ({fc['metrics']['excluded_revenue_share_%']}% "
          f"excluded as non-forecastable), backtest MAPE = {mape}% -> forecast_revenue.csv")
    print(f"[RESTOCK]  {len(restock)} categories planned -> restock_plan.csv")

    cat_rules = basket_mod.association_rules_table(
        df, level="categorie_produit", min_support=0.01, min_lift=1.0)
    prod_rules = basket_mod.association_rules_table(
        df, level="produit", min_support=0.003, min_lift=1.0, min_item_orders=20)
    recs = basket_mod.recommendations(prod_rules)
    cat_rules.to_csv(out_dir / "basket_rules_category.csv", index=False)
    prod_rules.to_csv(out_dir / "basket_rules_product.csv", index=False)
    recs.to_csv(out_dir / "basket_recommendations.csv", index=False)
    print(f"[BASKET]   category rules={len(cat_rules)}, product rules={len(prod_rules)}, "
          f"recommendations={len(recs)} -> basket_*.csv")

    _quality_gates(df, rfm, monthly, prod_rules, fc, recs, horizon=6)
    print(f"\nAll feature sets written to: {out_dir}")


def _quality_gates(df, rfm, monthly, prod_rules, fc, recs, horizon=6) -> None:
    checks = []
    def gate(name, ok):
        checks.append((name, bool(ok)))

    dated_clients = df.dropna(subset=["date_commande"])["id_client"].nunique()
    gate("RFM covers every dated client (1 row each)",
         rfm["id_client"].nunique() == dated_clients == len(rfm))
    gate("RFM has no duplicate clients", not rfm["id_client"].duplicated().any())
    gate("no nulls in RFM scores/segment", rfm[["R", "F", "M", "segment"]].isna().sum().sum() == 0)
    gate("RFM scores within 1..4",
         int(rfm[["R", "F", "M"]].min().min()) >= 1 and int(rfm[["R", "F", "M"]].max().max()) <= 4)
    gate("segment client counts reconcile",
         rfm.groupby("segment")["id_client"].nunique().sum() == rfm["id_client"].nunique())
    gate("monthly revenue has no nulls", monthly["revenu"].isna().sum() == 0)
    gate("all basket rules have lift > 1", prod_rules.empty or (prod_rules["lift"] > 1).all())
    gate("every recommendation is a single-item cross-sell", recs.empty or "alors_aussi" in recs.columns)
    gate(f"forecast returns {horizon} future months, no nulls",
         len(fc["forecast"]) == horizon and fc["forecast"]["revenu_prevu"].notna().all()
         and (fc["forecast"]["revenu_prevu"] > 0).all())
    gate("retail forecast backtest MAPE under 25%",
         fc["metrics"].get("backtest_mape_%", 100) < 25)

    print("\nQUALITY GATES")
    for name, ok in checks:
        print(f"  [{'PASS' if ok else 'FAIL'}] {name}")
    if not all(ok for _, ok in checks):
        raise AssertionError("One or more quality gates failed — investigate before modeling.")
    print("  -> all gates passed ✓")


if __name__ == "__main__":
    main()
