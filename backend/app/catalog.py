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
    _dataset("Pan-cancer", "Pan-cancer Classification", "classification", ["Original"], 8314),
    _dataset("GS-BRCA", "Breast Invasive Carcinoma Subtypes", "classification", VERSIONS, 671),
    _dataset("GS-COAD", "Colon Adenocarcinoma Subtypes", "classification", VERSIONS, 260),
    _dataset("GS-GBM", "Glioblastoma Subtypes", "classification", VERSIONS, 244),
    _dataset("GS-LGG", "Lower Grade Glioma Subtypes", "classification", VERSIONS, 247),
    _dataset("GS-OV", "Ovarian Serous Cystadenocarcinoma Subtypes", "classification", VERSIONS, 284),
    _dataset("ACC", "Adrenocortical Carcinoma", "clustering", VERSIONS, 177),
    _dataset("KIRC", "Kidney Renal Clear Cell Carcinoma", "clustering", VERSIONS, 314),
    _dataset("KIRP", "Kidney Renal Papillary Cell Carcinoma", "clustering", VERSIONS, 273),
    _dataset("LIHC", "Liver Hepatocellular Carcinoma", "clustering", VERSIONS, 364),
    _dataset("LUAD", "Lung Adenocarcinoma", "clustering", VERSIONS, 450),
    _dataset("LUSC", "Lung Squamous Cell Carcinoma", "clustering", VERSIONS, 363),
    _dataset("PRAD", "Prostate Adenocarcinoma", "clustering", VERSIONS, 368),
    _dataset("THCA", "Thyroid Carcinoma", "clustering", VERSIONS, 291),
    _dataset("THYM", "Thymoma", "clustering", VERSIONS, 119),
    _dataset("Imp-BRCA", "Breast Cancer Omics Imputation", "imputation", ["Top"], 671),
    _dataset("Imp-COAD", "Colon Cancer Omics Imputation", "imputation", ["Top"], 260),
    _dataset("Imp-GBM", "Glioblastoma Omics Imputation", "imputation", ["Top"], 244),
    _dataset("Imp-LGG", "Lower Grade Glioma Omics Imputation", "imputation", ["Top"], 247),
    _dataset("Imp-OV", "Ovarian Cancer Omics Imputation", "imputation", ["Top"], 284),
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
    {"id": "heatmap", "name": "Multi-omics Heatmap", "source": "Heatmap.R", "task": "classification", "engine": "python"},
    {"id": "heatmap_2", "name": "Grouped Heatmap", "source": "Heatmap_2.R", "task": "classification", "engine": "python"},
    {"id": "consensus_clustering", "name": "Consensus Clustering", "source": "Consensus Clustering.R", "task": "clustering", "engine": "python"},
    {"id": "cluster_tracking", "name": "Cluster Tracking Plot", "source": "Cluster Tracking Plot.R", "task": "clustering", "engine": "python"},
    {"id": "expression_boxplot", "name": "Pan-cancer Expression Box Plot", "source": "Gene Expression Box Plot.R", "task": "pan-cancer", "engine": "python"},
    {"id": "expression_dotplot", "name": "Gene Expression Dot Plot", "source": "Gene Expression Dot Plot.R", "task": "classification", "engine": "python"},
    {"id": "volcano", "name": "Differential Expression and Volcano Plot", "source": "Volcano Plot.R", "task": "classification", "engine": "python"},
    {"id": "gene_survival", "name": "Single-gene Kaplan–Meier", "source": "Gene Kaplan-Meier.R", "task": "clustering", "engine": "python"},
    {"id": "cox", "name": "Cox Regression", "source": "Cox Regression Analysis.R", "task": "clustering", "engine": "python"},
    {"id": "pan_cancer_gene", "name": "Pan-cancer Single-gene Analysis", "source": "Single gene analysis on pan-cancer.R", "task": "pan-cancer", "engine": "python"},
    {"id": "go", "name": "GO Enrichment", "source": "GO Enrichment.R", "task": "classification", "engine": "python"},
    {"id": "go_2", "name": "Extended GO Enrichment", "source": "GO Enrichment_2.R", "task": "clustering", "engine": "python"},
    {"id": "gsea", "name": "GSEA", "source": "GSEA.R", "task": "classification", "engine": "python"},
    {"id": "pathway", "name": "Pathway Analysis", "source": "Pathway Analysis.R", "task": "classification", "engine": "python"},
    {"id": "kegg", "name": "Differential Expression and KEGG Enrichment", "source": "Analysis_Tools.py", "task": "classification", "engine": "python"},
]


def dataset_or_error(dataset_id: str) -> Dict[str, object]:
    if dataset_id not in DATASET_BY_ID:
        raise KeyError(f"Unknown MLOmics dataset: {dataset_id}")
    return DATASET_BY_ID[dataset_id]
