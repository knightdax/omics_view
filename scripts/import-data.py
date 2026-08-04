#!/usr/bin/env python3
from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.app.database import initialize_database
from backend.app.storage import ingest_matrix


def main() -> None:
    parser = argparse.ArgumentParser(description="Download MLOmics once and import it into the local SQLite database.")
    parser.add_argument("--dataset", required=True, help="e.g. GS-BRCA, ACC, Imp-BRCA, Pan-cancer")
    parser.add_argument("--version", default="Top", choices=["Top", "Aligned", "Original"])
    parser.add_argument("--omics", nargs="+", default=["mRNA"], choices=["mRNA", "miRNA", "CNV", "Methy"])
    args = parser.parse_args()

    initialize_database()
    for modality in args.omics:
        print(f"Importing {args.dataset}/{args.version}/{modality}")
        result = ingest_matrix(
            args.dataset,
            args.version,
            modality,
            lambda progress, message: print(f"  {progress * 100:5.1f}% {message}"),
        )
        print(f"  ready: {result['feature_count']} features × {result['sample_count']} samples")


if __name__ == "__main__":
    main()
