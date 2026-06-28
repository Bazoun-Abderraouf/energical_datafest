from __future__ import annotations
import numpy as np
import pandas as pd


def _orders(df: pd.DataFrame, level: str) -> pd.DataFrame:
    d = df[df["is_valid_monetary"]].dropna(subset=["id_commande_anon", level])
    return d


def basket_onehot(df: pd.DataFrame, level: str, min_item_orders: int = 1) -> pd.DataFrame:
    """One-hot matrix: rows = orders, columns = items (category or product)."""
    d = _orders(df, level)
    if min_item_orders > 1:
        counts = d.groupby(level)["id_commande_anon"].nunique()
        keep = counts[counts >= min_item_orders].index
        d = d[d[level].isin(keep)]
    basket = (d.groupby(["id_commande_anon", level]).size().unstack(fill_value=0) > 0)
    return basket


def _fmt(s) -> str:
    return " + ".join(sorted(s))


def association_rules_table(df: pd.DataFrame, level: str = "categorie_produit",
                            min_support: float = 0.01, min_lift: float = 1.0,
                            min_item_orders: int = 1, max_len: int = 3) -> pd.DataFrame:

    from mlxtend.frequent_patterns import apriori, association_rules

    basket = basket_onehot(df, level, min_item_orders=min_item_orders)
    n_orders = len(basket)
    if basket.shape[1] < 2 or n_orders == 0:
        return pd.DataFrame()

    items = apriori(basket, min_support=min_support, use_colnames=True, max_len=max_len)
    if items.empty:
        return pd.DataFrame()

    try:
        rules = association_rules(items, metric="lift", min_threshold=min_lift)
    except TypeError:  # forward-compat with mlxtend signatures that add num_itemsets
        rules = association_rules(items, metric="lift", min_threshold=min_lift,
                                  num_itemsets=len(items))
    if rules.empty:
        return pd.DataFrame()

    rules["n_si"] = rules["antecedents"].apply(len)
    rules["n_alors"] = rules["consequents"].apply(len)
    rules["si_achete"] = rules["antecedents"].apply(_fmt)
    rules["alors_aussi"] = rules["consequents"].apply(_fmt)
    rules["commandes_concernees"] = (rules["support"] * n_orders).round().astype(int)
    out = rules[["si_achete", "alors_aussi", "n_si", "n_alors", "support", "confidence",
                 "lift", "leverage", "conviction", "commandes_concernees"]].copy()
    for c in ["support", "confidence", "lift", "leverage", "conviction"]:
        out[c] = out[c].round(3)
    return out.sort_values("lift", ascending=False).reset_index(drop=True)


def recommendations(rules: pd.DataFrame) -> pd.DataFrame:
    if rules.empty or "n_alors" not in rules.columns:
        return pd.DataFrame()
    one = rules[rules["n_alors"] == 1]
    best = (one.sort_values("lift", ascending=False)
               .drop_duplicates("si_achete")
               [["si_achete", "alors_aussi", "lift", "confidence", "commandes_concernees"]])
    return best.reset_index(drop=True)
