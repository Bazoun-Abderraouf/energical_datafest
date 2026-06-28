from __future__ import annotations

from pathlib import Path

import pandas as pd


def find_root(start: Path | None = None) -> Path:
    base = (start or Path(__file__).resolve()).resolve()
    current = base if base.is_dir() else base.parent
    while current != current.parent:
        if (current / "data").exists() or (current / "src").exists():
            return current
        current = current.parent
    return base if base.is_dir() else base.parent


def load_clean(root: Path | None = None) -> pd.DataFrame:
    project_root = find_root(root)
    path = project_root / "data" / "interim" / "transactions_clean.csv"
    if not path.exists():
        raise FileNotFoundError(
            f"{path} not found. Run notebooks/02_data_cleaning.ipynb first."
        )

    df = pd.read_csv(path, parse_dates=["date_commande"])
    for col in ["is_valid_monetary", "is_wholesale_client", "is_mega_client"]:
        if col in df.columns:
            df[col] = df[col].astype(bool)
    return df
