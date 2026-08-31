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
| Classification | XGBoost, SVM, RF, LR, DeepCC, DCAP, MAUI, XOmiVAE, CustOmics | Stable platform adapters preserve official loaders and model implementations |
| Clustering | SNF, NEMO, CIMLR, iClusterBayes, moCluster, SubtypeGAN, MCluster-VAEs | Resource-bounded Python and R adapters with isolated outputs and cluster-count controls |
| Imputation | Mean, KNN, MICE, SVD, Spectral, GAIN, GRAPE | Resource-bounded adapters prevent unbounded memory use and normalize emitted metrics |
| Classification metrics | ACC, PREC, RE, F1, NMI, ARI | Unified results view with per-sample predictions where available |
| Clustering metrics | SIL, LPS | Unified results view |
| Imputation metrics | MAE, RMSE | Unified results view |

## Downstream analysis coverage

The analysis registry includes Heatmap, Heatmap_2, Consensus Clustering, Cluster
Tracking, Expression Box Plot, Expression Dot Plot, Volcano Plot, Gene
Kaplan–Meier, Cox Regression, Pan-cancer Single Gene, GO, GO_2, GSEA, Pathway,
and KEGG tools. All 15 use the same Python execution engine and accept
structured study, scale, omics, genes, group contrast, cluster count, and
P-value parameters. Each run emits a JSON summary plus relevant CSV and image
artifacts. Survival annotations are aligned by sample identifier; multi-class
differential analysis uses an explicit pairwise contrast or one-versus-rest.

STRING mappings, KEGG mappings, and `Clinical_Rec.csv` are exposed as reference
and clinical resources after the official repository is initialized. Every
analysis records its parameters, execution status, logs, warnings, and
artifacts. Helix can read these managed outputs and use them as evidence for a
result interpretation.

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
Helix can install declared Python and R packages plus the restricted R,
`libomp`, and `libpng` system prerequisites when explicitly requested.
Data Management reports the status of Python, Rscript, Docker, the official
repository, model dependencies, and indexed datasets. Benchmark and analysis
views check dependencies and matrices before submission, reject invalid jobs,
and never generate synthetic result values.
