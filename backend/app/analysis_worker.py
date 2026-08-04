from __future__ import annotations

import argparse
from pathlib import Path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="MLOmics structured differential expression and KEGG worker")
    parser.add_argument("--matrix", required=True)
    parser.add_argument("--annotation", required=True)
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--p-value", type=float, default=0.05)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import numpy as np
    import pandas as pd
    from scipy.stats import ttest_ind
    from statsmodels.stats.multitest import multipletests

    matrix = pd.read_csv(args.matrix, index_col=0)
    annotation = pd.read_csv(args.annotation)
    label_column = "Label" if "Label" in annotation.columns else annotation.columns[-1]
    labels = annotation[label_column].astype(str)
    if len(labels) != matrix.shape[1]:
        raise ValueError(
            f"annotation rows ({len(labels)}) do not match matrix samples ({matrix.shape[1]})"
        )
    groups = sorted(labels.dropna().unique().tolist())
    if len(groups) < 2:
        raise ValueError("at least two label groups are required")
    group_a, group_b = groups[:2]
    values_a = matrix.loc[:, labels.to_numpy() == group_a]
    values_b = matrix.loc[:, labels.to_numpy() == group_b]
    statistic, p_values = ttest_ind(
        values_a.to_numpy(dtype=float),
        values_b.to_numpy(dtype=float),
        axis=1,
        equal_var=False,
        nan_policy="omit",
    )
    finite_p = np.where(np.isfinite(p_values), p_values, 1.0)
    adjusted = multipletests(finite_p, method="fdr_bh")[1]
    mean_difference = values_a.mean(axis=1) - values_b.mean(axis=1)
    results = pd.DataFrame(
        {
            "feature": matrix.index.astype(str),
            "group_a": group_a,
            "group_b": group_b,
            "mean_difference": mean_difference.to_numpy(),
            "t_statistic": statistic,
            "p_value": finite_p,
            "adjusted_p_value": adjusted,
        }
    ).sort_values("adjusted_p_value")
    results.to_csv(output_dir / "differential_expression.csv", index=False)

    safe_adjusted = np.clip(results["adjusted_p_value"].to_numpy(dtype=float), 1e-300, 1)
    significant = results["adjusted_p_value"] < args.p_value
    colors = np.where(significant, "#d64545", "#8ba0b3")
    fig, ax = plt.subplots(figsize=(10, 7))
    ax.scatter(results["mean_difference"], -np.log10(safe_adjusted), c=colors, s=10, alpha=0.72)
    ax.axhline(-np.log10(args.p_value), color="#263b4f", linestyle="--", linewidth=1)
    ax.set_xlabel(f"Mean difference ({group_a} − {group_b})")
    ax.set_ylabel("−log10 adjusted p-value")
    ax.set_title("MLOmics differential expression")
    fig.tight_layout()
    fig.savefig(output_dir / "volcano.png", dpi=180)
    plt.close(fig)

    genes = results.loc[significant, "feature"].head(500).tolist()
    if genes:
        import gseapy as gp

        enrichment = gp.enrichr(
            gene_list=genes,
            gene_sets="KEGG_2021_Human",
            organism="Human",
            outdir=None,
        ).results
        enrichment.to_csv(output_dir / "kegg_enrichment.csv", index=False)
        if not enrichment.empty:
            top = enrichment.sort_values("Adjusted P-value").head(15).iloc[::-1]
            fig, ax = plt.subplots(figsize=(11, 7))
            ax.barh(top["Term"], -np.log10(np.clip(top["Adjusted P-value"], 1e-300, 1)), color="#2d799f")
            ax.set_xlabel("−log10 adjusted p-value")
            ax.set_title("KEGG pathway enrichment")
            fig.tight_layout()
            fig.savefig(output_dir / "kegg_enrichment.png", dpi=180)
            plt.close(fig)


if __name__ == "__main__":
    main()
