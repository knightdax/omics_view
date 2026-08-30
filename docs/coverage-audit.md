# Cancer-Multi-Omics-Benchmark Coverage Audit

Audited upstream repository: `chenzRG/Cancer-Multi-Omics-Benchmark`, verified
locally at commit `e88c5a4`.

## Dataset coverage

| Upstream capability | Datasets | Local implementation |
|---|---:|---|
| Pan-cancer classification | Pan-cancer | Batch download and ingestion, indexed retrieval, and classification runtime |
| Gold-standard subtype classification | GS-BRCA, GS-COAD, GS-GBM, GS-LGG, GS-OV | Top, Aligned, and Original ingestion, labels, and model execution |
| Unsupervised clustering | ACC, KIRC, KIRP, LIHC, LUAD, LUSC, PRAD, THCA, THYM | Four-omics ingestion, survival data, clustering runtime, and job logs |
| Missing-value imputation | Imp-BRCA, Imp-COAD, Imp-GBM, Imp-LGG, Imp-OV | Four-omics ingestion, 30/50/70% missingness, and imputation runtime |
| Data modalities | mRNA, miRNA, CNV, Methy | Fully supported |
| Feature scales | Original, Top, Aligned | Supported according to dataset availability |

## Method and metric coverage

| Task | Upstream methods | Platform integration |
|---|---|---|
| Classification | XGBoost, SVM, RF, LR, DeepCC, DCAP, MAUI, XOmiVAE, CustOmics | Classical methods use stable adapters around official data loaders; deep-learning methods map to official scripts |
| Clustering | SNF, NEMO, CIMLR, iClusterBayes, moCluster, SubtypeGAN, MCluster-VAEs | Mapped to the official `scripts/Clustering` entry points |
| Imputation | Mean, KNN, MICE, SVD, Spectral, GAIN, GRAPE | Mapped to the official `scripts/Imputation` entry points |
| Classification metrics | PREC, RE, F1, NMI, ARI | Unified results view; classical methods also preserve ACC and per-sample predictions |
| Clustering metrics | SIL, LPS | Unified results view |
| Imputation metrics | MAE, RMSE | Unified results view |

## Downstream analysis coverage

The analysis registry includes the upstream Heatmap, Heatmap_2, Consensus
Clustering, Cluster Tracking, Expression Box Plot, Expression Dot Plot, Volcano
Plot, Gene Kaplan–Meier, Cox Regression, Pan-cancer Single Gene, GO, GO_2, GSEA,
Pathway, and Python KEGG tools. R workflows receive structured study, scale,
omics, and gene parameters through local adapter copies and return generated
PDF artifacts. The Python KEGG workflow returns differential expression,
volcano plot, and enrichment outputs.

STRING mappings, KEGG mappings, and `Clinical_Rec.csv` are exposed as reference
and clinical resources after the official repository is initialized. Every
analysis records its parameters, execution status, and logs.

## Changes from the previous version

- Dataset browsing expands from 14 primary cohorts to include Pan-cancer and
  five imputation datasets, with executable model adapters.
- Feature queries use indexed SQLite BLOBs instead of remotely scanning CSV
  files. CSV files are downloaded only during initial ingestion.
- The landing view reports dataset readiness, available tasks, and recent jobs.
- The deliverable runs locally or through Docker Compose and is no longer
  hosted through GPT Sites.

## Runtime boundaries

Deep-learning and R methods retain their upstream dependency requirements.
Their Python, R, CUDA, and system packages must be installed before execution.
Data Management reports the status of Python, Rscript, Docker, the official
repository, model dependencies, and indexed datasets. Benchmark and analysis
views check dependencies and matrices before submission, reject invalid jobs,
and never generate synthetic result values.
