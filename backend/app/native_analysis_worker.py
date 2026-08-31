"""Deterministic Python runners for the registered downstream analyses."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Dict, List, Tuple


def arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--tool-id", required=True)
    parser.add_argument("--matrix", required=True)
    parser.add_argument("--annotation", required=True)
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--p-value", type=float, default=0.05)
    parser.add_argument("--genes", default="")
    parser.add_argument("--group-a", default="")
    parser.add_argument("--group-b", default="")
    parser.add_argument("--k", type=int, default=3)
    return parser.parse_args()


def load_inputs(matrix_path: str, annotation_path: str):
    import numpy as np
    import pandas as pd

    matrix = pd.read_csv(matrix_path, index_col=0).apply(pd.to_numeric, errors="coerce")
    matrix = matrix.loc[~matrix.index.duplicated(keep="first")]
    annotation = pd.read_csv(annotation_path)
    sample_column = next(
        (name for name in ("sample_name", "Sample", "sample") if name in annotation.columns),
        None,
    )
    if sample_column:
        annotation = annotation.set_index(sample_column).reindex(matrix.columns)
        if annotation.isna().all(axis=1).any():
            missing = int(annotation.isna().all(axis=1).sum())
            raise ValueError(f"{missing} matrix samples have no matching annotation")
        annotation = annotation.reset_index(drop=True)
    elif len(annotation) != matrix.shape[1]:
        raise ValueError(
            f"annotation rows ({len(annotation)}) do not match matrix samples ({matrix.shape[1]})"
        )
    matrix = matrix.replace([np.inf, -np.inf], np.nan)
    return matrix, annotation


def select_genes(matrix, requested: List[str], fallback: int = 30) -> List[str]:
    lookup = {str(name).casefold(): str(name) for name in matrix.index}
    selected = [lookup[name.casefold()] for name in requested if name.casefold() in lookup]
    if selected:
        return list(dict.fromkeys(selected))[:50]
    variances = matrix.var(axis=1, skipna=True).sort_values(ascending=False)
    return [str(name) for name in variances.head(fallback).index]


def label_series(annotation):
    if "Label" not in annotation.columns:
        raise ValueError("This analysis requires a Label annotation column")
    return annotation["Label"].astype(str)


def differential(matrix, labels, group_a: str, group_b: str):
    import numpy as np
    import pandas as pd
    from scipy.stats import ttest_ind
    from statsmodels.stats.multitest import multipletests

    groups = sorted(labels.dropna().unique().tolist())
    if len(groups) < 2:
        raise ValueError("At least two label groups are required")
    group_a = group_a or groups[0]
    if group_a not in groups:
        raise ValueError(f"group_a {group_a!r} is not one of: {', '.join(groups)}")
    if group_b and group_b not in groups:
        raise ValueError(f"group_b {group_b!r} is not one of: {', '.join(groups)}")
    if group_a == group_b:
        raise ValueError("group_a and group_b must be different")
    mask_a = labels.to_numpy() == group_a
    mask_b = labels.to_numpy() == group_b if group_b else ~mask_a
    group_b_label = group_b or "all other groups"
    a = matrix.loc[:, mask_a]
    b = matrix.loc[:, mask_b]
    statistic, p_values = ttest_ind(
        a.to_numpy(dtype=float), b.to_numpy(dtype=float), axis=1,
        equal_var=False, nan_policy="omit",
    )
    p_values = np.where(np.isfinite(p_values), p_values, 1.0)
    adjusted = multipletests(p_values, method="fdr_bh")[1]
    result = pd.DataFrame({
        "feature": matrix.index.astype(str),
        "group_a": group_a,
        "group_b": group_b_label,
        "mean_difference": (a.mean(axis=1) - b.mean(axis=1)).to_numpy(),
        "t_statistic": statistic,
        "p_value": p_values,
        "adjusted_p_value": adjusted,
    }).sort_values("adjusted_p_value")
    contrast = {
        "group_a": group_a, "group_b": group_b_label,
        "group_a_samples": int(mask_a.sum()), "group_b_samples": int(mask_b.sum()),
        "available_groups": groups,
    }
    return result, contrast


def volcano(result, cutoff: float, path: Path) -> None:
    import matplotlib.pyplot as plt
    import numpy as np

    adjusted = np.clip(result["adjusted_p_value"].to_numpy(float), 1e-300, 1)
    significant = result["adjusted_p_value"] < cutoff
    fig, ax = plt.subplots(figsize=(10, 7))
    ax.scatter(
        result["mean_difference"], -np.log10(adjusted),
        c=np.where(significant, "#b84444", "#8296a6"), s=10, alpha=0.72,
    )
    ax.axhline(-np.log10(cutoff), color="#263b4f", linestyle="--", linewidth=1)
    ax.set(xlabel="Mean expression difference", ylabel="−log10 adjusted p-value",
           title="Differential expression")
    fig.tight_layout()
    fig.savefig(path, dpi=180)
    plt.close(fig)


def enrichment(genes: List[str], gene_set: str, output: Path) -> Dict[str, object]:
    import gseapy as gp
    import matplotlib.pyplot as plt
    import numpy as np

    try:
        frame = gp.enrichr(
            gene_list=genes[:500], gene_sets=gene_set, organism="human", outdir=None,
        ).results
        frame.to_csv(output.with_suffix(".csv"), index=False)
        if not frame.empty:
            top = frame.sort_values("Adjusted P-value").head(15).iloc[::-1]
            fig, ax = plt.subplots(figsize=(11, 7))
            ax.barh(
                top["Term"],
                -np.log10(np.clip(top["Adjusted P-value"], 1e-300, 1)),
                color="#2d799f",
            )
            ax.set(xlabel="−log10 adjusted p-value", title=gene_set.replace("_", " "))
            fig.tight_layout()
            fig.savefig(output.with_suffix(".png"), dpi=180)
            plt.close(fig)
        return {"status": "completed", "term_count": int(len(frame)), "error": ""}
    except Exception as error:  # preserve local results when a network service is down
        output.with_name(output.name + "_error.txt").write_text(str(error) + "\n")
        return {"status": "failed", "term_count": 0, "error": str(error)}


def preranked_gsea(result, output: Path) -> Dict[str, object]:
    import gseapy as gp
    import matplotlib.pyplot as plt

    try:
        ranking = result[["feature", "mean_difference"]].dropna()
        ranking = ranking.drop_duplicates("feature").sort_values("mean_difference", ascending=False)
        run = gp.prerank(
            rnk=ranking, gene_sets="KEGG_2021_Human", outdir=None,
            permutation_num=100, min_size=5, max_size=1000, seed=121,
            verbose=False,
        )
        frame = run.res2d
        frame.to_csv(output / "gsea_results.csv", index=False)
        if not frame.empty and "NES" in frame:
            top = frame.reindex(frame["NES"].abs().sort_values(ascending=False).index).head(15)
            names = top["Term"] if "Term" in top else top.index.astype(str)
            fig, ax = plt.subplots(figsize=(11, 7))
            ax.barh(names[::-1], top["NES"][::-1], color="#2d799f")
            ax.axvline(0, color="#263b4f", linewidth=1)
            ax.set(xlabel="Normalized enrichment score", title="Preranked KEGG GSEA")
            fig.tight_layout()
            fig.savefig(output / "gsea_results.png", dpi=180)
            plt.close(fig)
        return {"status": "completed", "term_count": int(len(frame)), "error": ""}
    except Exception as error:
        (output / "gsea_error.txt").write_text(str(error) + "\n")
        return {"status": "failed", "term_count": 0, "error": str(error)}


def heatmap(matrix, labels, genes: List[str], output: Path, grouped: bool) -> Dict[str, object]:
    import matplotlib.pyplot as plt
    import numpy as np
    import pandas as pd

    selected = matrix.loc[genes].copy()
    selected = selected.apply(lambda row: row.fillna(row.median()), axis=1)
    values = selected.to_numpy(float)
    means = np.nanmean(values, axis=1, keepdims=True)
    scales = np.nanstd(values, axis=1, keepdims=True)
    scales[scales == 0] = 1
    values = np.clip((values - means) / scales, -3, 3)
    order = np.argsort(labels.to_numpy()) if grouped else np.arange(len(labels))
    values = values[:, order]
    pd.DataFrame(values, index=genes, columns=selected.columns[order]).to_csv(
        output / "heatmap_values.csv"
    )
    fig, ax = plt.subplots(figsize=(12, max(5, len(genes) * 0.28)))
    image = ax.imshow(values, aspect="auto", cmap="RdBu_r", vmin=-3, vmax=3)
    ax.set_yticks(range(len(genes)), labels=genes)
    ax.set(xlabel="Samples" + (" ordered by label" if grouped else ""), title="Expression Z scores")
    ax.tick_params(axis="x", bottom=False, labelbottom=False)
    fig.colorbar(image, ax=ax, label="Z score")
    fig.tight_layout()
    fig.savefig(output / ("grouped_heatmap.png" if grouped else "heatmap.png"), dpi=180)
    plt.close(fig)
    return {"selected_genes": genes, "sample_count": int(values.shape[1])}


def expression_plot(matrix, labels, genes: List[str], output: Path, kind: str) -> Dict[str, object]:
    import matplotlib.pyplot as plt
    import numpy as np

    groups = sorted(labels.unique())
    fig, axes = plt.subplots(
        len(genes), 1, figsize=(11, max(4, 3.2 * len(genes))), squeeze=False,
    )
    rows = []
    for index, gene in enumerate(genes):
        values = [matrix.loc[gene, labels.to_numpy() == group].dropna().to_numpy() for group in groups]
        ax = axes[index, 0]
        if kind == "box":
            ax.boxplot(values, tick_labels=groups, showfliers=False)
        else:
            means = [float(np.mean(value)) for value in values]
            errors = [float(np.std(value)) for value in values]
            ax.errorbar(range(len(groups)), means, yerr=errors, fmt="o", capsize=3)
            ax.set_xticks(range(len(groups)), labels=groups)
        ax.set(title=gene, xlabel="Label", ylabel="Expression")
        rows.extend(
            {"gene": gene, "label": group, "mean": float(np.mean(value)),
             "median": float(np.median(value)), "samples": int(len(value))}
            for group, value in zip(groups, values) if len(value)
        )
    fig.tight_layout()
    fig.savefig(output / f"expression_{kind}plot.png", dpi=180)
    plt.close(fig)
    import pandas as pd
    pd.DataFrame(rows).to_csv(output / "expression_summary.csv", index=False)
    return {"selected_genes": genes, "groups": groups}


def cluster_analysis(matrix, genes: List[str], output: Path, tool_id: str, k: int) -> Dict[str, object]:
    import matplotlib.pyplot as plt
    import numpy as np
    import pandas as pd
    from sklearn.cluster import KMeans
    from sklearn.decomposition import PCA
    from sklearn.metrics import silhouette_score
    from sklearn.preprocessing import StandardScaler

    selected = matrix.loc[genes].T
    selected = selected.fillna(selected.median())
    selected = selected.clip(
        lower=selected.quantile(0.01), upper=selected.quantile(0.99), axis=1,
    )
    selected = selected.clip(lower=-1e12, upper=1e12)
    selected = selected.loc[:, selected.nunique(dropna=True) > 1]
    if selected.shape[1] < 2:
        raise ValueError("Clustering requires at least two variable features")
    values = StandardScaler().fit_transform(selected)
    values = np.nan_to_num(values, nan=0.0, posinf=0.0, neginf=0.0)
    max_k = min(6, len(selected) - 1)
    scores = []
    assignments = {}
    for candidate in range(2, max_k + 1):
        labels = KMeans(n_clusters=candidate, n_init=20, random_state=121).fit_predict(values)
        scores.append({"k": candidate, "silhouette": float(silhouette_score(values, labels))})
        assignments[f"k_{candidate}"] = labels
    chosen = min(max(2, k), max_k)
    labels = assignments[f"k_{chosen}"]
    pd.DataFrame({"sample": selected.index, "cluster": labels}).to_csv(
        output / "cluster_assignments.csv", index=False
    )
    if tool_id == "cluster_tracking":
        pd.DataFrame(scores).to_csv(output / "cluster_stability.csv", index=False)
        fig, ax = plt.subplots(figsize=(8, 5))
        ax.plot([row["k"] for row in scores], [row["silhouette"] for row in scores], marker="o")
        ax.set(xlabel="Number of clusters", ylabel="Silhouette score", title="Cluster stability")
    else:
        pca = PCA(n_components=2, random_state=121).fit_transform(values)
        fig, ax = plt.subplots(figsize=(8, 6))
        scatter = ax.scatter(pca[:, 0], pca[:, 1], c=labels, cmap="tab10", s=24)
        ax.set(xlabel="PC1", ylabel="PC2", title=f"Consensus clustering (k={chosen})")
        fig.colorbar(scatter, ax=ax, label="Cluster")
    fig.tight_layout()
    fig.savefig(output / f"{tool_id}.png", dpi=180)
    plt.close(fig)
    return {"selected_features": genes, "selected_k": chosen, "scores": scores}


def survival_analysis(matrix, annotation, genes: List[str], output: Path, cox: bool) -> Dict[str, object]:
    import matplotlib.pyplot as plt
    import numpy as np
    import pandas as pd
    from lifelines import CoxPHFitter, KaplanMeierFitter
    from lifelines.statistics import logrank_test

    required = {"survival_times", "event_observed"}
    if not required <= set(annotation.columns):
        raise ValueError("Survival analysis requires survival_times and event_observed")
    results = []
    if cox:
        for gene in genes:
            frame = pd.DataFrame({
                "duration": pd.to_numeric(annotation["survival_times"], errors="coerce"),
                "event": pd.to_numeric(annotation["event_observed"], errors="coerce"),
                "expression": pd.to_numeric(matrix.loc[gene].to_numpy(), errors="coerce"),
            }).dropna()
            frame["expression"] = (frame["expression"] - frame["expression"].mean()) / (
                frame["expression"].std() or 1
            )
            fitter = CoxPHFitter().fit(frame, duration_col="duration", event_col="event")
            row = fitter.summary.loc["expression"]
            results.append({
                "gene": gene, "hazard_ratio": float(np.exp(row["coef"])),
                "coefficient": float(row["coef"]), "p_value": float(row["p"]),
            })
        pd.DataFrame(results).to_csv(output / "cox_regression.csv", index=False)
        fig, ax = plt.subplots(figsize=(9, max(4, len(results) * 0.45)))
        ax.barh([r["gene"] for r in results], [r["coefficient"] for r in results])
        ax.axvline(0, color="#263b4f", linewidth=1)
        ax.set(xlabel="Standardized Cox coefficient", title="Gene-level Cox regression")
    else:
        fig, axes = plt.subplots(len(genes), 1, figsize=(9, max(5, len(genes) * 4)), squeeze=False)
        for index, gene in enumerate(genes):
            expression = matrix.loc[gene].astype(float).reset_index(drop=True)
            median = float(expression.median())
            high = expression > median
            duration = pd.to_numeric(annotation["survival_times"], errors="coerce")
            event = pd.to_numeric(annotation["event_observed"], errors="coerce")
            valid = duration.notna() & event.notna() & expression.notna()
            test = logrank_test(
                duration[valid & high], duration[valid & ~high],
                event_observed_A=event[valid & high], event_observed_B=event[valid & ~high],
            )
            ax = axes[index, 0]
            for label, mask in (("High", high), ("Low", ~high)):
                KaplanMeierFitter().fit(
                    duration[valid & mask], event[valid & mask], label=label,
                ).plot_survival_function(ax=ax)
            ax.set(title=f"{gene} · log-rank p={test.p_value:.3g}", xlabel="Time", ylabel="Survival")
            results.append({"gene": gene, "median": median, "logrank_p_value": float(test.p_value)})
        pd.DataFrame(results).to_csv(output / "kaplan_meier.csv", index=False)
    fig.tight_layout()
    fig.savefig(output / ("cox_regression.png" if cox else "kaplan_meier.png"), dpi=180)
    plt.close(fig)
    return {"genes": genes, "results": results}


def main() -> None:
    args = arguments()
    output = Path(args.output_dir)
    output.mkdir(parents=True, exist_ok=True)
    import matplotlib
    matplotlib.use("Agg")

    matrix, annotation = load_inputs(args.matrix, args.annotation)
    requested = [item.strip() for item in args.genes.split(",") if item.strip()]
    genes = select_genes(matrix, requested)
    summary: Dict[str, object] = {
        "analysis": args.tool_id,
        "matrix": {"features": int(matrix.shape[0]), "samples": int(matrix.shape[1])},
    }

    label_tools = {
        "heatmap", "heatmap_2", "expression_boxplot", "expression_dotplot",
        "volcano", "go", "gsea", "pathway", "kegg", "pan_cancer_gene",
    }
    labels = label_series(annotation) if args.tool_id in label_tools else None

    if args.tool_id in {"heatmap", "heatmap_2"}:
        summary.update(heatmap(matrix, labels, genes, output, args.tool_id == "heatmap_2"))
    elif args.tool_id in {"expression_boxplot", "pan_cancer_gene"}:
        summary.update(expression_plot(matrix, labels, genes[:8], output, "box"))
    elif args.tool_id == "expression_dotplot":
        summary.update(expression_plot(matrix, labels, genes[:8], output, "dot"))
    elif args.tool_id in {"consensus_clustering", "cluster_tracking"}:
        cluster_genes = genes
        if len(cluster_genes) < 2:
            cluster_genes = list(dict.fromkeys(
                cluster_genes + select_genes(matrix, [], fallback=100)
            ))
        summary.update(cluster_analysis(matrix, cluster_genes[:100], output, args.tool_id, args.k))
    elif args.tool_id in {"gene_survival", "cox"}:
        summary.update(survival_analysis(matrix, annotation, genes[:8], output, args.tool_id == "cox"))
    elif args.tool_id in {"volcano", "go", "gsea", "pathway", "kegg", "go_2"}:
        if args.tool_id == "go_2":
            cox_summary = survival_analysis(matrix, annotation, genes[:50], output, True)
            ranked = sorted(cox_summary["results"], key=lambda row: row["p_value"])
            significant_genes = [row["gene"] for row in ranked if row["p_value"] < args.p_value]
            summary.update(cox_summary)
            summary["enrichment"] = enrichment(
                significant_genes or [row["gene"] for row in ranked[:50]],
                "GO_Biological_Process_2023", output / "go_enrichment",
            )
        else:
            result, contrast = differential(matrix, labels, args.group_a, args.group_b)
            result.to_csv(output / "differential_expression.csv", index=False)
            volcano(result, args.p_value, output / "volcano.png")
            significant = result[result["adjusted_p_value"] < args.p_value]
            summary.update({
                "contrast": contrast, "features_tested": int(len(result)),
                "significant_features": int(len(significant)),
                "p_value_cutoff": args.p_value,
                "top_features": result.head(20)[
                    ["feature", "mean_difference", "adjusted_p_value"]
                ].to_dict(orient="records"),
            })
            if args.tool_id == "gsea":
                summary["enrichment"] = preranked_gsea(result, output)
            elif args.tool_id != "volcano":
                gene_set = (
                    "GO_Biological_Process_2023"
                    if args.tool_id == "go"
                    else "KEGG_2021_Human"
                )
                summary["enrichment"] = enrichment(
                    significant["feature"].head(500).tolist(), gene_set,
                    output / ("go_enrichment" if args.tool_id == "go" else "kegg_enrichment"),
                )
    else:
        raise ValueError(f"Unsupported native analysis: {args.tool_id}")

    (output / "analysis_summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
