from __future__ import annotations

from typing import Dict, List, Optional

OMICS = ["mRNA", "miRNA", "CNV", "Methy"]
VERSIONS = ["Top", "Aligned", "Original"]


def _dataset(
    dataset_id: str,
    name: str,
    task: str,
    versions: List[str],
    samples: Optional[int] = None,
) -> Dict[str, object]:
    return {
        "id": dataset_id,
        "name": name,
        "task": task,
        "versions": versions,
        "omics": OMICS,
        "published_samples": samples,
    }


DATASETS = [
    _dataset("Pan-cancer", "泛癌种分类", "classification", ["Original"], 8314),
    _dataset("GS-BRCA", "乳腺浸润性癌亚型", "classification", VERSIONS, 671),
    _dataset("GS-COAD", "结肠腺癌亚型", "classification", VERSIONS, 260),
    _dataset("GS-GBM", "胶质母细胞瘤亚型", "classification", VERSIONS, 244),
    _dataset("GS-LGG", "低级别胶质瘤亚型", "classification", VERSIONS, 247),
    _dataset("GS-OV", "卵巢浆液性癌亚型", "classification", VERSIONS, 284),
    _dataset("ACC", "肾上腺皮质癌", "clustering", VERSIONS, 177),
    _dataset("KIRC", "肾透明细胞癌", "clustering", VERSIONS, 314),
    _dataset("KIRP", "肾乳头状细胞癌", "clustering", VERSIONS, 273),
    _dataset("LIHC", "肝细胞癌", "clustering", VERSIONS, 364),
    _dataset("LUAD", "肺腺癌", "clustering", VERSIONS, 450),
    _dataset("LUSC", "肺鳞状细胞癌", "clustering", VERSIONS, 363),
    _dataset("PRAD", "前列腺腺癌", "clustering", VERSIONS, 368),
    _dataset("THCA", "甲状腺癌", "clustering", VERSIONS, 291),
    _dataset("THYM", "胸腺瘤", "clustering", VERSIONS, 119),
    _dataset("Imp-BRCA", "乳腺癌组学填补", "imputation", ["Top"], 671),
    _dataset("Imp-COAD", "结肠癌组学填补", "imputation", ["Top"], 260),
    _dataset("Imp-GBM", "胶质母细胞瘤组学填补", "imputation", ["Top"], 244),
    _dataset("Imp-LGG", "低级别胶质瘤组学填补", "imputation", ["Top"], 247),
    _dataset("Imp-OV", "卵巢癌组学填补", "imputation", ["Top"], 284),
]

DATASET_BY_ID = {item["id"]: item for item in DATASETS}

# Where each baseline lives in the official benchmark repository, so the portal
# can send users to the implementation behind a published number.
_CLASSIFICATION_CODE = "Baseline_and_Metric/Classification/Baselines/Python"
_CLUSTERING_CODE = "Baseline_and_Metric/Clustering/Baselines"
_IMPUTATION_CODE = "Baseline_and_Metric/Imputation"
# The four classical classifiers share one script, as do the classical imputers.
_SHARED_CLASSIFIERS = f"{_CLASSIFICATION_CODE}/XGBoost_SVM_RF_LR"
_SHARED_IMPUTERS = f"{_IMPUTATION_CODE}/run_classical_impute.py"

METHODS = {
    "classification": [
        {"id": "XGBoost", "runtime": "python", "family": "classical", "code": _SHARED_CLASSIFIERS},
        {"id": "SVM", "runtime": "python", "family": "classical", "code": _SHARED_CLASSIFIERS},
        {"id": "RF", "runtime": "python", "family": "classical", "code": _SHARED_CLASSIFIERS},
        {"id": "LR", "runtime": "python", "family": "classical", "code": _SHARED_CLASSIFIERS},
        {"id": "DeepCC", "runtime": "r", "family": "deep", "code": f"{_CLASSIFICATION_CODE}/DeepCC"},
        {"id": "DCAP", "runtime": "python+r", "family": "deep", "code": f"{_CLASSIFICATION_CODE}/DCAP"},
        {"id": "MAUI", "runtime": "python", "family": "deep", "code": f"{_CLASSIFICATION_CODE}/MAUI"},
        {"id": "XOmiVAE", "runtime": "python", "family": "deep", "code": f"{_CLASSIFICATION_CODE}/XOmiVAE"},
        {"id": "CustOmics", "runtime": "python", "family": "deep", "code": f"{_CLASSIFICATION_CODE}/CustOmics"},
    ],
    "clustering": [
        {"id": "SNF", "runtime": "r", "family": "similarity", "code": f"{_CLUSTERING_CODE}/R/SNF"},
        {"id": "NEMO", "runtime": "r", "family": "similarity", "code": f"{_CLUSTERING_CODE}/R/NEMO"},
        {"id": "CIMLR", "runtime": "python", "family": "similarity", "code": f"{_CLUSTERING_CODE}/Python/CIMLR"},
        {"id": "iClusterBayes", "runtime": "r", "family": "latent", "code": f"{_CLUSTERING_CODE}/R/iClusterBayes"},
        {"id": "moCluster", "runtime": "r", "family": "latent", "code": f"{_CLUSTERING_CODE}/R/moCluster"},
        {"id": "SubtypeGAN", "runtime": "python", "family": "deep", "code": f"{_CLUSTERING_CODE}/Python/Subtype-GAN"},
        {"id": "MCluster-VAEs", "runtime": "python", "family": "deep", "code": f"{_CLUSTERING_CODE}/Python/MCluster-VAEs"},
    ],
    "imputation": [
        {"id": "Mean", "runtime": "python", "family": "classical", "code": _SHARED_IMPUTERS},
        {"id": "KNN", "runtime": "python", "family": "classical", "code": _SHARED_IMPUTERS},
        {"id": "MICE", "runtime": "python", "family": "classical", "code": _SHARED_IMPUTERS},
        {"id": "SVD", "runtime": "python", "family": "matrix", "code": _SHARED_IMPUTERS},
        # The published table abbreviates this method, so results lookups need the alias.
        {"id": "Spectral", "runtime": "python", "family": "matrix", "code": _SHARED_IMPUTERS, "board": "SPEC"},
        {"id": "GAIN", "runtime": "python", "family": "deep", "code": f"{_IMPUTATION_CODE}/GAIN"},
        {"id": "GRAPE", "runtime": "python", "family": "graph", "code": f"{_IMPUTATION_CODE}/GRAPE"},
    ],
}

BENCHMARK_REPO = "https://github.com/chenzRG/Cancer-Multi-Omics-Benchmark"

METRICS = {
    "classification": ["PREC", "RE", "F1", "NMI", "ARI"],
    "clustering": ["SIL", "LPS"],
    "imputation": ["MAE", "RMSE"],
}

ANALYSIS_TOOLS = [
    {"id": "heatmap", "name": "多组学热图", "source": "Heatmap.R", "task": "classification", "engine": "r"},
    {"id": "heatmap_2", "name": "分组热图", "source": "Heatmap_2.R", "task": "classification", "engine": "r"},
    {"id": "consensus_clustering", "name": "共识聚类", "source": "Consensus Clustering.R", "task": "clustering", "engine": "r"},
    {"id": "cluster_tracking", "name": "聚类追踪图", "source": "Cluster Tracking Plot.R", "task": "clustering", "engine": "r"},
    {"id": "expression_boxplot", "name": "泛癌表达箱线图", "source": "Gene Expression Box Plot.R", "task": "pan-cancer", "engine": "r"},
    {"id": "expression_dotplot", "name": "基因表达点图", "source": "Gene Expression Dot Plot.R", "task": "classification", "engine": "r"},
    {"id": "volcano", "name": "差异表达与火山图", "source": "Volcano Plot.R", "task": "classification", "engine": "r"},
    {"id": "gene_survival", "name": "单基因 Kaplan–Meier", "source": "Gene Kaplan-Meier.R", "task": "clustering", "engine": "r"},
    {"id": "cox", "name": "Cox 回归", "source": "Cox Regression Analysis.R", "task": "clustering", "engine": "r"},
    {"id": "pan_cancer_gene", "name": "泛癌单基因分析", "source": "Single gene analysis on pan-cancer.R", "task": "pan-cancer", "engine": "r"},
    {"id": "go", "name": "GO 富集", "source": "GO Enrichment.R", "task": "classification", "engine": "r"},
    {"id": "go_2", "name": "GO 富集扩展", "source": "GO Enrichment_2.R", "task": "clustering", "engine": "r"},
    {"id": "gsea", "name": "GSEA", "source": "GSEA.R", "task": "classification", "engine": "r"},
    {"id": "pathway", "name": "通路分析", "source": "Pathway Analysis.R", "task": "classification", "engine": "r"},
    {"id": "kegg", "name": "差异表达与 KEGG 富集", "source": "Analysis_Tools.py", "task": "classification", "engine": "python"},
]


def dataset_or_error(dataset_id: str) -> Dict[str, object]:
    if dataset_id not in DATASET_BY_ID:
        raise KeyError(f"Unknown MLOmics dataset: {dataset_id}")
    return DATASET_BY_ID[dataset_id]
