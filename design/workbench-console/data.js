// Snapshot shaped after MLOmics2 (33 cancers · 10,651 tumour patients · 4 views).
// Cohort sizes follow Fig. 1b, matrix feature counts Fig. 2, task/metric layout Fig. 6.
// Benchmark scores are DEMO values shaped after the published result sets; they are not
// the official export. Nothing here is fetched at runtime.

/* ---------------- Resource totals ---------------- */

window.DEMO = true;

window.TOTALS = {
  cancers: 33,
  tumourPatients: 10651,
  normalPatients: 1094,
  pairedPatients: 713,
  patientAssayRecords: 56472,
  matrices: { Full: 296, Aligned: 296, Top: 295, Normal: 166 },
  combos: { Full: 230, Aligned: 230, Top: 229, Normal: 166 },
  tracks: 4,
  tasks: 13,
  baselines: 20,
  resultSets: 54,
  externalRefs: 5,
};

/* ---------------- Matrix views and molecular categories ---------------- */

window.VIEWS = ["Full", "Aligned", "Top", "Normal"];

window.OMICS = [
  { id: "Gene", label: "Gene expression", short: "GE", color: "#2f5d8a" },
  { id: "miRNA", label: "Mature miRNA", short: "mi", color: "#b07a2a" },
  { id: "Isoform", label: "miRNA isoform", short: "is", color: "#c98a3a" },
  { id: "Methyl", label: "DNA methylation", short: "me", color: "#7b4b6e" },
  { id: "CNV", label: "Copy number", short: "cn", color: "#5e7f3a" },
  { id: "RPPA", label: "Proteome", short: "pr", color: "#8a3b3b" },
];

// Feature counts per view and category, as published (Fig. 2a). Ranges stay strings.
window.FEATURES = {
  Full: {
    Gene: "59,427", miRNA: "1,881", Isoform: "2,167", Methyl: "23,793–417,109",
    CNV: "60,579", RPPA: "457",
  },
  Aligned: {
    Gene: "59,427", miRNA: "1,881", Isoform: "325", Methyl: "22,235",
    CNV: "60,579", RPPA: "216",
  },
  Top: {
    Gene: "2,000", miRNA: "412–500", Isoform: "500", Methyl: "5,000",
    CNV: "2,000", RPPA: "100",
  },
  Normal: {
    Gene: "59,427 (24 cancers)", miRNA: "1,881 (23 cancers)", Isoform: "2,167 (23 cancers)",
    Methyl: "407,654 (23 cancers)", RPPA: "457 (BRCA)",
  },
};

// protein-coding is a second feature key inside the RNA family; TPM (default) & FPKM (optional) give 296 total Full matrices.
window.PROTEIN_CODING = { Full: "19,938", Aligned: "19,938", Top: "2,000", Normal: "19,938 (24 cancers)" };
window.RNA_VARIANTS = [
  { id: "tpm_all", label: "All genes · log2(TPM + 1) [default]", features: { Full: 59427, Aligned: 59427, Top: 2000, Normal: 59427 } },
  { id: "tpm_pc", label: "Protein-coding (Gene PC) · log2(TPM + 1)", features: { Full: 19938, Aligned: 19938, Top: 2000, Normal: 19938 } },
  { id: "fpkm_all", label: "All genes · log2(FPKM + 1) [optional]", features: { Full: 59427, Aligned: 59427, Top: 2000, Normal: 59427 } },
  { id: "fpkm_pc", label: "Protein-coding (Gene PC) · log2(FPKM + 1) [optional]", features: { Full: 19938, Aligned: 19938, Top: 2000, Normal: 19938 } },
];

/* ---------------- Cohorts (Exact Fig. 1a–b & Fig. 3b–e, sum = 10,651) ---------------- */

const ALL6 = "Gene miRNA Isoform Methyl CNV RPPA";
const ALL_ENDPOINTS = ["OS", "DSS", "DFI", "PFI"];
const NO_DFI = ["OS", "DSS", "PFI"];

function cohort(id, name, samples, extra) {
  const base = Object.assign(
    {
      id, name, samples, omics: ALL6, normal: true, normalOmics: ["Gene", "miRNA", "Isoform", "Methyl"],
      paired: 0, rmdPct: 95, assays: null, labels: [], endpoints: ALL_ENDPOINTS,
      runs: 0, ok: 0, failed: 0, indexed: [],
    },
    extra,
  );
  if (!base.normal) base.normalOmics = [];
  return base;
}

window.COHORTS = [
  cohort("ACC", "Adrenocortical carcinoma", 92, { normal: false, rmdPct: 85, assays: [78, 79, 79, 79, 89, 46], labels: ["ACC_CIMP"], runs: 9, ok: 6, failed: 3, indexed: ["Full", "Top"] }),
  cohort("BLCA", "Bladder urothelial carcinoma", 412, { paired: 19, rmdPct: 97, assays: [403, 405, 405, 408, 387, 343], labels: ["BLCA_CONSENSUS_MIBC"] }),
  cohort("BRCA", "Breast invasive carcinoma", 1096, { normalOmics: ["Gene", "miRNA", "Isoform", "Methyl", "RPPA"], paired: 98, rmdPct: 70, assays: [1084, 1067, 1067, 778, 1055, 881], labels: ["BRCA_PAM50"], runs: 21, ok: 16, failed: 5, indexed: ["Full", "Aligned", "Top", "Normal"] }),
  cohort("CESC", "Cervical squamous cell carcinoma", 307, { paired: 3, rmdPct: 98, assays: [301, 303, 303, 303, 288, 172], labels: ["CESC_ICLUSTER_KERATIN"] }),
  cohort("CHOL", "Cholangiocarcinoma", 36, { paired: 9, rmdPct: 97, assays: [35, 36, 36, 36, 36, 30] }),
  cohort("COAD", "Colon adenocarcinoma", 455, { paired: 41, rmdPct: 63, assays: [441, 430, 430, 287, 431, 360], labels: ["CRC_CMS (COAD)"] }),
  cohort("DLBC", "Diffuse large B-cell lymphoma", 48, { normal: false, rmdPct: 98, assays: [48, 47, 47, 48, 48, 33] }),
  cohort("ESCA", "Oesophageal carcinoma", 184, { paired: 13, rmdPct: 98, assays: [182, 182, 182, 183, 180, 126], labels: ["ESCA_HISTOLOGY"], runs: 7, ok: 5, failed: 2, indexed: ["Full", "Top"] }),
  cohort("GBM", "Glioblastoma multiforme", 536, { normalOmics: ["Gene", "Methyl"], paired: 5, rmdPct: 22, assays: [284, 267, 267, 285, 504, 232], labels: ["GLIOMA_WHO2021 (GBM)"], endpoints: NO_DFI, runs: 3, ok: 2, failed: 1, indexed: ["Full"] }),
  cohort("HNSC", "Head and neck squamous cell carcinoma", 523, { paired: 44, rmdPct: 98, assays: [514, 518, 518, 522, 507, 354], labels: ["HNSC_MRNA_4CLASS", "HNSC_HPV_P16"] }),
  cohort("KICH", "Kidney chromophobe", 66, { paired: 25, rmdPct: 98, assays: [65, 65, 65, 65, 65, 63], labels: ["KICH_EOSIN_CLASSIC"] }),
  cohort("KIRC", "Kidney renal clear cell carcinoma", 536, { paired: 72, rmdPct: 58, assays: [515, 499, 499, 312, 499, 478], runs: 6, ok: 5, failed: 1, indexed: ["Full", "Top"] }),
  cohort("KIRP", "Kidney renal papillary cell carcinoma", 290, { paired: 32, rmdPct: 93, assays: [285, 271, 271, 271, 279, 215], labels: ["KIRP_COCA"] }),
  cohort("LAML", "Acute myeloid leukaemia", 200, { omics: "Gene miRNA Isoform Methyl CNV", normal: false, rmdPct: 74, assays: [151, 188, 188, 194, 190, null], endpoints: ["OS"] }),
  cohort("LGG", "Lower grade glioma", 515, { normal: false, rmdPct: 99, assays: [514, 510, 510, 514, 507, 429], labels: ["GLIOMA_WHO2021 (LGG)"], runs: 3, ok: 2, failed: 1, indexed: ["Full", "Top"] }),
  cohort("LIHC", "Liver hepatocellular carcinoma", 377, { paired: 50, rmdPct: 97, assays: [368, 369, 369, 374, 366, 184] }),
  cohort("LUAD", "Lung adenocarcinoma", 519, { paired: 58, rmdPct: 87, assays: [512, 508, 508, 456, 502, 365], labels: ["LUAD_EXPRESSION_TRU_PI_PP"], runs: 5, ok: 4, failed: 1, indexed: ["Full", "Top"] }),
  cohort("LUSC", "Lung squamous cell carcinoma", 498, { paired: 51, rmdPct: 72, assays: [486, 466, 466, 363, 478, 328], labels: ["LUSC_MRNA_4CLASS"] }),
  cohort("MESO", "Mesothelioma", 87, { normal: false, rmdPct: 100, assays: [87, 87, 87, 87, 86, 62], labels: ["MESO_HISTOLOGY"] }),
  cohort("OV", "Ovarian serous cystadenocarcinoma", 596, { normal: false, rmdPct: 49, assays: [300, 404, 371, 579, 553, 421], labels: ["OV_MRNA_4CLASS"] }),
  cohort("PAAD", "Pancreatic adenocarcinoma", 167, { paired: 4, rmdPct: 93, assays: [156, 156, 156, 162, 160, 111], labels: ["PAAD_MOFFITT"] }),
  cohort("PCPG", "Pheochromocytoma and paraganglioma", 178, { paired: 3, rmdPct: 100, assays: [178, 178, 178, 178, 161, 79], labels: ["PCPG_TCGA_MOLECULAR"] }),
  cohort("PRAD", "Prostate adenocarcinoma", 495, { paired: 52, rmdPct: 99, assays: [493, 490, 490, 494, 482, 352], labels: ["PRAD_GLEASON", "PRAD_DRIVER_CLASS"] }),
  cohort("READ", "Rectum adenocarcinoma", 168, { paired: 10, rmdPct: 56, assays: [156, 154, 154, 94, 155, 131], labels: ["CRC_CMS (READ)"] }),
  cohort("SARC", "Sarcoma", 260, { paired: 2, rmdPct: 97, assays: [254, 255, 255, 256, 243, 223], labels: ["SARC_HISTOLOGIC_TYPE"] }),
  cohort("SKCM", "Skin cutaneous melanoma", 104, { paired: 1, rmdPct: 93, assays: [103, 97, 97, 104, 103, 90], labels: ["SKCM_DRIVER_CLASS"], endpoints: NO_DFI }),
  cohort("STAD", "Stomach adenocarcinoma", 443, { paired: 32, rmdPct: 81, assays: [398, 424, 424, 393, 432, 357], labels: ["STAD_TCGA_MOLECULAR"] }),
  cohort("TGCT", "Testicular germ cell tumour", 149, { normal: false, rmdPct: 100, assays: [149, 149, 149, 149, 149, 118], labels: ["TGCT_SEMINOMA_SPLIT"] }),
  cohort("THCA", "Thyroid carcinoma", 507, { paired: 59, rmdPct: 98, assays: [500, 501, 501, 502, 494, 377], labels: ["THCA_PATHOLOGY"] }),
  cohort("THYM", "Thymoma", 124, { paired: 2, rmdPct: 97, assays: [120, 124, 124, 124, 123, 90], labels: ["THYM_WHO_HISTOLOGY"], endpoints: NO_DFI }),
  cohort("UCEC", "Uterine corpus endometrial carcinoma", 546, { paired: 28, rmdPct: 76, assays: [528, 523, 523, 418, 515, 440], labels: ["UCEC_TCGA2013"] }),
  cohort("UCS", "Uterine carcinosarcoma", 57, { normal: false, rmdPct: 98, assays: [57, 56, 56, 57, 52, 48] }),
  cohort("UVM", "Uveal melanoma", 80, { normal: false, rmdPct: 100, assays: [80, 80, 80, 80, 80, 12], labels: ["UVM_DRIVER_CLASS"], endpoints: NO_DFI }),
];

window.COHORT_BY_ID = Object.fromEntries(window.COHORTS.map((item) => [item.id, item]));

// Pan-cancer is a task, not a cohort: it pools all 33 cohorts.
window.PAN_CANCER = {
  id: "Pan-cancer",
  name: "Pan-cancer classification",
  samples: 10651,
  classes: 33,
  omics: ALL6,
  indexed: ["Full", "Top"],
};

/* ---------------- Benchmarks ---------------- */

window.BENCHMARK_REPO = "https://github.com/chenzRG/Cancer-Multi-Omics-Benchmark";
window.PAPER_URL = "https://www.nature.com/articles/s41597-025-05235-x";

const _CLS_PATH = "Baseline_and_Metric/Classification/Baselines/Python";
const _CLU_PATH = "Baseline_and_Metric/Clustering/Baselines";
const _IMP_PATH = "Baseline_and_Metric/Imputation";

window.METHODS = [
  // Official 9 Classification baselines (Nature Scientific Data 2025 / GitHub)
  { id: "XGBoost", family: "classical", runtime: "python", upstream: "classification", code: `${_CLS_PATH}/XGBoost_SVM_RF_LR` },
  { id: "SVM", family: "classical", runtime: "python", upstream: "classification", code: `${_CLS_PATH}/XGBoost_SVM_RF_LR` },
  { id: "RF", family: "classical", runtime: "python", upstream: "classification", code: `${_CLS_PATH}/XGBoost_SVM_RF_LR` },
  { id: "LR", family: "statistical", runtime: "python", upstream: "classification", code: `${_CLS_PATH}/XGBoost_SVM_RF_LR` },
  { id: "Logistic regression", family: "statistical", runtime: "python", code: `${_CLS_PATH}/XGBoost_SVM_RF_LR` },
  { id: "DeepCC", family: "neural", runtime: "r", upstream: "classification", code: `${_CLS_PATH}/DeepCC` },
  { id: "DCAP", family: "neural", runtime: "python+r", upstream: "classification", code: `${_CLS_PATH}/DCAP` },
  { id: "MAUI", family: "neural", runtime: "python", upstream: "classification", code: `${_CLS_PATH}/MAUI` },
  { id: "XOmiVAE", family: "neural", runtime: "python", upstream: "classification", code: `${_CLS_PATH}/XOmiVAE` },
  { id: "CustOmics", family: "neural", runtime: "python", upstream: "classification", code: `${_CLS_PATH}/CustOmics` },

  // Official 7 Clustering baselines
  { id: "SNF", family: "classical", runtime: "r", upstream: "clustering", code: `${_CLU_PATH}/R/SNF` },
  { id: "NEMO", family: "neural", runtime: "r", upstream: "clustering", code: `${_CLU_PATH}/R/NEMO` },
  { id: "CIMLR", family: "classical", runtime: "python", upstream: "clustering", code: `${_CLU_PATH}/Python/CIMLR` },
  { id: "iClusterBayes", family: "statistical", runtime: "r", upstream: "clustering", code: `${_CLU_PATH}/R/iClusterBayes` },
  { id: "moCluster", family: "statistical", runtime: "r", upstream: "clustering", code: `${_CLU_PATH}/R/moCluster` },
  { id: "SubtypeGAN", family: "neural", runtime: "python", upstream: "clustering", code: `${_CLU_PATH}/Python/Subtype-GAN` },
  { id: "MCluster-VAEs", family: "neural", runtime: "python", upstream: "clustering", code: `${_CLU_PATH}/Python/MCluster-VAEs` },

  // Official 7 Imputation baselines
  { id: "Mean", family: "statistical", runtime: "python", upstream: "imputation", code: `${_IMP_PATH}/run_classical_impute.py` },
  { id: "KNN", family: "classical", runtime: "python", upstream: "imputation", code: `${_IMP_PATH}/run_classical_impute.py` },
  { id: "KNN imputation", family: "statistical", runtime: "python", code: `${_IMP_PATH}/run_classical_impute.py` },
  { id: "MICE", family: "statistical", runtime: "python", upstream: "imputation", code: `${_IMP_PATH}/run_classical_impute.py` },
  { id: "SVD", family: "classical", runtime: "python", upstream: "imputation", code: `${_IMP_PATH}/run_classical_impute.py` },
  { id: "Spectral", family: "classical", runtime: "python", upstream: "imputation", code: `${_IMP_PATH}/run_classical_impute.py` },
  { id: "GAIN", family: "neural", runtime: "python", upstream: "imputation", code: `${_IMP_PATH}/GAIN` },
  { id: "GRAPE", family: "neural", runtime: "python", upstream: "imputation", code: `${_IMP_PATH}/GRAPE` },

  // Exact 20 MLOmics2 official baselines (Fig. 6a column order: 10 Statistical + 5 Classical ML + 5 Neural)
  { id: "Majority", family: "statistical", runtime: "python", fig6Col: 0 },
  { id: "KM null", family: "statistical", runtime: "python", fig6Col: 1 },
  { id: "Coxnet", family: "statistical", runtime: "python", fig6Col: 3 },
  { id: "RNA Coxnet", family: "statistical", runtime: "python", fig6Col: 4 },
  { id: "Ridge", family: "statistical", runtime: "python", fig6Col: 6 },
  { id: "Missingness only", family: "statistical", runtime: "python", fig6Col: 7 },
  { id: "Concat. + imputation", family: "statistical", runtime: "python", fig6Col: 8 },
  { id: "Subset-specific", family: "statistical", runtime: "python", fig6Col: 9 },
  { id: "PCA k-means", family: "classical", runtime: "python", fig6Col: 11 },
  { id: "RSF", family: "classical", runtime: "python", fig6Col: 13 },
  { id: "MLP", family: "classical", runtime: "python", fig6Col: 14 },
  { id: "AE k-means", family: "neural", runtime: "python", fig6Col: 15 },
  { id: "Cox-MLP", family: "neural", runtime: "python", fig6Col: 16 },
  { id: "Mask MLP", family: "neural", runtime: "python", fig6Col: 17 },
  { id: "Modality dropout", family: "neural", runtime: "python", fig6Col: 18 },
  { id: "Reconstruction MLP", family: "neural", runtime: "python", fig6Col: 19 },
];

// Exact 20 official baselines + 3 external columns in Figure 6a order
window.FIG6_COLUMNS = [
  { id: "Majority", family: "Statistical", kind: "official" },
  { id: "KM null", family: "Statistical", kind: "official" },
  { id: "Logistic regression", family: "Statistical", kind: "official" },
  { id: "Coxnet", family: "Statistical", kind: "official" },
  { id: "RNA Coxnet", family: "Statistical", kind: "official" },
  { id: "Mean", family: "Statistical", kind: "official" },
  { id: "Ridge", family: "Statistical", kind: "official" },
  { id: "Missingness only", family: "Statistical", kind: "official" },
  { id: "Concat. + imputation", family: "Statistical", kind: "official" },
  { id: "Subset-specific", family: "Statistical", kind: "official" },
  { id: "XGBoost", family: "Classical ML", kind: "official" },
  { id: "PCA k-means", family: "Classical ML", kind: "official" },
  { id: "SNF", family: "Classical ML", kind: "official" },
  { id: "RSF", family: "Classical ML", kind: "official" },
  { id: "MLP", family: "Classical ML", kind: "official" },
  { id: "AE k-means", family: "Neural", kind: "official" },
  { id: "Cox-MLP", family: "Neural", kind: "official" },
  { id: "Mask MLP", family: "Neural", kind: "official" },
  { id: "Modality dropout", family: "Neural", kind: "official" },
  { id: "Reconstruction MLP", family: "Neural", kind: "official" },
  { id: "CustOmics", family: "External", kind: "external" },
  { id: "NEMO", family: "External", kind: "external" },
  { id: "MOGONET", family: "External", kind: "external" },
];

window.METHOD_BY_ID = Object.fromEntries(window.METHODS.map((m) => [m.id, m]));
window.EXTERNAL = ["CustOmics", "NEMO", "MOGONET", "MOFNET", "DCAP", "XOmiVAE", "MAUI"];

// Exact 13 frozen tasks across 4 tracks: 54 official result sets + 5 external references (Fig. 6a–c).
window.TRACKS = [
  {
    id: "phenotype",
    name: "Phenotype",
    metric: "Macro-F1",
    higher: true,
    blurb: "Predict a published label from the molecular profile.",
    tasks: [
      {
        id: "pan-cancer", name: "Pan-cancer", cohort: "Pan-cancer", cohortLabel: "33 cancers · pooled",
        k: 33, metric: "Macro-F1", higher: true,
        official: [["Logistic regression", 0.951, 0.004], ["MLP", 0.943, 0.006], ["XGBoost", 0.908, 0.009], ["Majority", 0.052, 0.002]],
        external: [],
        local: [["XGBoost", 0.901]],
      },
      {
        id: "brca-pam50", name: "BRCA PAM50", cohort: "BRCA", cohortLabel: "1,096 patients · 5 subtypes",
        k: 5, metric: "Macro-F1", higher: true,
        official: [["MLP", 0.823, 0.015], ["Logistic regression", 0.802, 0.018], ["XGBoost", 0.736, 0.021], ["Majority", 0.138, 0.004]],
        external: [["CustOmics", 0.769, 0.012]],
        local: [["MLP", 0.786], ["XGBoost", 0.731]],
      },
      {
        id: "esca-histology", name: "ESCA histology", cohort: "ESCA", cohortLabel: "184 patients · 2 classes",
        k: 2, metric: "Macro-F1", higher: true,
        official: [["Logistic regression", 0.994, 0.004], ["XGBoost", 0.972, 0.008], ["MLP", 0.972, 0.009], ["Majority", 0.342, 0.005]],
        external: [["MOGONET", 0.861, 0.015]],
        local: [],
      },
      {
        id: "esca-site", name: "ESCA site holdout", cohort: "ESCA", cohortLabel: "184 patients · held-out site",
        k: 2, metric: "Macro-F1", higher: true,
        official: [["Logistic regression", 0.948, 0.014], ["XGBoost", 0.948, 0.016], ["MLP", 0.948, 0.015], ["Majority", 0.338, 0.008]],
        external: [],
        local: [],
      },
      {
        id: "lgg-grade", name: "LGG grade", cohort: "LGG", cohortLabel: "515 patients · 2 grades",
        k: 2, metric: "Macro-F1", higher: true,
        official: [["MLP", 0.921, 0.006], ["Logistic regression", 0.914, 0.005], ["XGBoost", 0.884, 0.009], ["Majority", 0.346, 0.004]],
        external: [],
        local: [],
      },
    ],
  },
  {
    id: "subtyping",
    name: "Subtyping",
    metric: "ARI",
    higher: true,
    blurb: "Recover the label structure without seeing the labels.",
    tasks: [
      {
        id: "brca-clustering", name: "BRCA clustering", cohort: "BRCA", cohortLabel: "1,096 patients · k = 5",
        k: 5, metric: "ARI", higher: true,
        official: [["AE k-means", 0.309, 0.022], ["PCA k-means", 0.288, 0.024], ["SNF", 0.252, 0.021]],
        external: [["NEMO", 0.265, 0.019]],
        local: [["SNF", 0.246]],
      },
      {
        id: "esca-clustering", name: "ESCA clustering", cohort: "ESCA", cohortLabel: "184 patients · k = 2",
        k: 2, metric: "ARI", higher: true,
        official: [["SNF", 0.978, 0.011], ["PCA k-means", 0.934, 0.014], ["AE k-means", 0.921, 0.016]],
        external: [["NEMO", 1.000, 0.000]],
        local: [],
      },
    ],
  },
  {
    id: "time-to-event",
    name: "Time-to-event",
    metric: "Uno C-index (3 y)",
    higher: true,
    blurb: "Predict survival from molecular data, judged by the 3-year C-index.",
    tasks: [
      {
        id: "brca-pfi", name: "BRCA PFI", cohort: "BRCA", cohortLabel: "1,096 patients · PFI",
        k: 2, metric: "Uno C-index (3 y)", higher: true,
        official: [["RNA Coxnet", 0.608, 0.028], ["Coxnet", 0.581, 0.031], ["Cox-MLP", 0.551, 0.036], ["RSF", 0.518, 0.034], ["KM null", 0.500, 0.000, true]],
        external: [["CustOmics", 0.571, 0.018]],
        local: [],
      },
      {
        id: "kirc-os", name: "KIRC OS", cohort: "KIRC", cohortLabel: "536 patients · OS",
        k: 2, metric: "Uno C-index (3 y)", higher: true,
        official: [["RNA Coxnet", 0.712, 0.045], ["RSF", 0.708, 0.042], ["Coxnet", 0.701, 0.048], ["Cox-MLP", 0.694, 0.052], ["KM null", 0.500, 0.000, true]],
        external: [],
        local: [],
      },
      {
        id: "luad-os", name: "LUAD OS", cohort: "LUAD", cohortLabel: "519 patients · OS",
        k: 2, metric: "Uno C-index (3 y)", higher: true,
        official: [["RNA Coxnet", 0.614, 0.038], ["Cox-MLP", 0.592, 0.041], ["Coxnet", 0.586, 0.039], ["RSF", 0.578, 0.037], ["KM null", 0.500, 0.000, true]],
        external: [],
        local: [],
      },
    ],
  },
  {
    id: "reconstruction",
    name: "Reconstruction",
    metric: "RMSE",
    higher: false,
    blurb: "Rebuild a withheld modality, then reuse what was rebuilt.",
    tasks: [
      {
        id: "brca-reconstruction", name: "BRCA reconstruction", cohort: "BRCA", cohortLabel: "methylation withheld",
        k: 0, metric: "RMSE", higher: false,
        official: [["Reconstruction MLP", 0.240, 0.004], ["Ridge", 0.249, 0.005], ["Mean", 0.295, 0.006]],
        external: [],
        local: [["Reconstruction MLP", 0.244], ["Ridge", 0.253]],
      },
      {
        id: "brca-pam50-missing", name: "BRCA PAM50 missing", cohort: "BRCA", cohortLabel: "PAM50 with a modality withheld",
        k: 5, metric: "Macro-F1", higher: true,
        official: [["Mask MLP", 0.764, 0.014], ["Concat. + imputation", 0.742, 0.015], ["Subset-specific", 0.742, 0.016], ["Modality dropout", 0.718, 0.018], ["Missingness only", 0.312, 0.012, true]],
        external: [],
        local: [],
      },
      {
        id: "brca-pfi-missing", name: "BRCA PFI missing", cohort: "BRCA", cohortLabel: "PFI with a modality withheld",
        k: 2, metric: "Uno C-index (3 y)", higher: true,
        official: [["Modality dropout", 0.588, 0.024], ["Mask MLP", 0.576, 0.025], ["Concat. + imputation", 0.576, 0.026], ["Subset-specific", 0.576, 0.025], ["Missingness only", 0.508, 0.019, true]],
        external: [],
        local: [],
      },
    ],
  },
];

window.TRACK_BY_ID = Object.fromEntries(window.TRACKS.map((track) => [track.id, track]));
window.TASK_INDEX = {};
for (const track of window.TRACKS) {
  for (const task of track.tasks) window.TASK_INDEX[task.id] = { ...task, track: track.id, trackName: track.name };
}

/* ---------------- Jobs ---------------- */

window.RUNS = [
  { id: "cf29c523", time: "Aug 31 12:42", kind: "analysis", cohort: "BRCA", method: "Volcano · mRNA", status: "completed", result: "2,643 / 5,000 sig." },
  { id: "aafe0dee", time: "Aug 31 12:42", kind: "phenotype", cohort: "BRCA", method: "XGBoost · PAM50", status: "completed", result: "Macro-F1 0.811" },
  { id: "91b34dac", time: "Aug 31 12:34", kind: "phenotype", cohort: "BRCA", method: "MLP · PAM50", status: "completed", result: "Macro-F1 0.786" },
  { id: "d694fdc6", time: "Aug 31 12:34", kind: "subtyping", cohort: "BRCA", method: "SNF", status: "completed", result: "ARI 0.271" },
  { id: "01e3e729", time: "Aug 31 12:34", kind: "reconstruction", cohort: "BRCA", method: "Mask MLP", status: "completed", result: "RMSE 0.291" },
  { id: "947a3471", time: "Aug 31 12:33", kind: "reconstruction", cohort: "BRCA", method: "Ridge", status: "completed", result: "RMSE 0.302" },
  { id: "353a93f1", time: "Aug 31 12:32", kind: "phenotype", cohort: "Pan-cancer", method: "XGBoost", status: "completed", result: "Macro-F1 0.804" },
  { id: "b790200d", time: "Aug 31 12:32", kind: "subtyping", cohort: "ESCA", method: "NEMO", status: "failed", result: "exit 1" },
  { id: "04eba0cc", time: "Aug 31 12:28", kind: "phenotype", cohort: "BRCA", method: "MLP · PAM50", status: "failed", result: "exit 1" },
  { id: "7c1d4a20", time: "Aug 31 12:21", kind: "time-to-event", cohort: "BRCA", method: "Cox-MLP", status: "completed", result: "C-index 0.584" },
  { id: "5e2b81f7", time: "Aug 31 12:18", kind: "phenotype", cohort: "LGG", method: "RSF · grade", status: "completed", result: "Macro-F1 0.869" },
  { id: "9a0c33de", time: "Aug 31 12:14", kind: "subtyping", cohort: "ESCA", method: "SNF", status: "completed", result: "ARI 0.958" },
  { id: "3f7e2b11", time: "Aug 31 12:09", kind: "reconstruction", cohort: "BRCA", method: "Reconstruction MLP", status: "completed", result: "RMSE 0.287" },
  { id: "c4d0a856", time: "Aug 31 12:05", kind: "time-to-event", cohort: "KIRC", method: "Coxnet", status: "failed", result: "exit 1" },
];

window.RUN_TOTALS = { total: 54, ok: 41, failed: 13 };

/* ---------------- Labels and survival endpoints (Exact Fig. 3c–e: 29 sets in 4 families) ---------------- */

window.LABELS = [
  // Molecular subtype (10)
  { family: "Molecular subtype", cohort: "BLCA", set: "BLCA_CONSENSUS_MIBC", k: 6, n: 406, minClass: 18, usable: true },
  { family: "Molecular subtype", cohort: "BRCA", set: "BRCA_PAM50", k: 5, n: 1094, minClass: 40, usable: true },
  { family: "Molecular subtype", cohort: "CESC", set: "CESC_ICLUSTER_KERATIN", k: 3, n: 178, minClass: 42, usable: true },
  { family: "Molecular subtype", cohort: "COAD", set: "CRC_CMS (COAD)", k: 4, n: 366, minClass: 48, usable: true },
  { family: "Molecular subtype", cohort: "GBM", set: "GLIOMA_WHO2021 (GBM)", k: 3, n: 455, minClass: 6, usable: false },
  { family: "Molecular subtype", cohort: "LGG", set: "GLIOMA_WHO2021 (LGG)", k: 3, n: 482, minClass: 88, usable: true },
  { family: "Molecular subtype", cohort: "PCPG", set: "PCPG_TCGA_MOLECULAR", k: 4, n: 173, minClass: 14, usable: true },
  { family: "Molecular subtype", cohort: "READ", set: "CRC_CMS (READ)", k: 4, n: 140, minClass: 12, usable: true },
  { family: "Molecular subtype", cohort: "STAD", set: "STAD_TCGA_MOLECULAR", k: 4, n: 376, minClass: 26, usable: true },
  { family: "Molecular subtype", cohort: "UCEC", set: "UCEC_TCGA2013", k: 4, n: 507, minClass: 49, usable: true },

  // Molecular alteration (3) — new 4th family in Fig. 3e
  { family: "Molecular alteration", cohort: "PRAD", set: "PRAD_DRIVER_CLASS", k: 8, n: 333, minClass: 5, usable: false },
  { family: "Molecular alteration", cohort: "SKCM", set: "SKCM_DRIVER_CLASS", k: 4, n: 58, minClass: 4, usable: false },
  { family: "Molecular alteration", cohort: "UVM", set: "UVM_DRIVER_CLASS", k: 4, n: 80, minClass: 10, usable: true },

  // Research cluster (7)
  { family: "Research cluster", cohort: "ACC", set: "ACC_CIMP", k: 3, n: 79, minClass: 21, usable: true },
  { family: "Research cluster", cohort: "HNSC", set: "HNSC_MRNA_4CLASS", k: 4, n: 339, minClass: 45, usable: true },
  { family: "Research cluster", cohort: "KIRP", set: "KIRP_COCA", k: 4, n: 161, minClass: 16, usable: true },
  { family: "Research cluster", cohort: "LUAD", set: "LUAD_EXPRESSION_TRU_PI_PP", k: 3, n: 230, minClass: 58, usable: true },
  { family: "Research cluster", cohort: "LUSC", set: "LUSC_MRNA_4CLASS", k: 4, n: 175, minClass: 24, usable: true },
  { family: "Research cluster", cohort: "OV", set: "OV_MRNA_4CLASS", k: 4, n: 489, minClass: 96, usable: true },
  { family: "Research cluster", cohort: "PAAD", set: "PAAD_MOFFITT", k: 2, n: 76, minClass: 25, usable: true },

  // Clinical / histology (9)
  { family: "Clinical / histology", cohort: "ESCA", set: "ESCA_HISTOLOGY", k: 2, n: 184, minClass: 88, usable: true },
  { family: "Clinical / histology", cohort: "HNSC", set: "HNSC_HPV_P16", k: 2, n: 339, minClass: 36, usable: true },
  { family: "Clinical / histology", cohort: "KICH", set: "KICH_EOSIN_CLASSIC", k: 2, n: 66, minClass: 19, usable: true },
  { family: "Clinical / histology", cohort: "MESO", set: "MESO_HISTOLOGY", k: 3, n: 82, minClass: 4, usable: false },
  { family: "Clinical / histology", cohort: "PRAD", set: "PRAD_GLEASON", k: 5, n: 333, minClass: 22, usable: true },
  { family: "Clinical / histology", cohort: "SARC", set: "SARC_HISTOLOGIC_TYPE", k: 6, n: 206, minClass: 5, usable: false },
  { family: "Clinical / histology", cohort: "TGCT", set: "TGCT_SEMINOMA_SPLIT", k: 2, n: 133, minClass: 62, usable: true },
  { family: "Clinical / histology", cohort: "THCA", set: "THCA_PATHOLOGY", k: 3, n: 458, minClass: 34, usable: true },
  { family: "Clinical / histology", cohort: "THYM", set: "THYM_WHO_HISTOLOGY", k: 6, n: 118, minClass: 10, usable: true },
];

window.ENDPOINTS = [
  { id: "OS", eligible: 9290, events: 2771, label: "Overall survival" },
  { id: "DSS", eligible: 8814, events: 1794, label: "Disease-specific survival" },
  { id: "DFI", eligible: 4891, events: 991, label: "Disease-free interval" },
  { id: "PFI", eligible: 9127, events: 3015, label: "Progression-free interval" },
];

// Nested availability of the collection (Fig. 3a).
window.FUNNEL = [
  { label: "Any molecular profile", n: 10651 },
  { label: "With gene expression", n: 9825 },
  { label: "With methylation", n: 8603 },
  { label: "With a published label", n: 6077 },
  { label: "With an eligible OS record", n: 5709 },
];

/* ---------------- Downstream analysis ---------------- */

window.ANALYSIS = [
  ["Differential", ["Volcano plot", "GO enrichment", "Extended GO enrichment", "GSEA", "KEGG enrichment", "Pathway analysis"]],
  ["Expression", ["Multi-omics heatmap", "Grouped heatmap", "Expression box plot", "Expression dot plot", "Pan-cancer single gene"]],
  ["Survival", ["Kaplan–Meier", "Cox regression"]],
  ["Clustering", ["Consensus clustering", "Cluster tracking"]],
];

/* ---------------- Resources ---------------- */

window.LINKS = [
  { gene: "ESR1", source: "STRING", id: "9606.ENSP00000405330", note: "protein", partner: "GREB1 / GATA3 (score 0.98)" },
  { gene: "ESR1", source: "KEGG", id: "hsa04915", note: "pathway entry", partner: "Estrogen signaling pathway" },
  { gene: "ESR1", source: "KEGG", id: "hsa05224", note: "pathway entry", partner: "Breast cancer" },
  { gene: "GREB1", source: "STRING", id: "9606.ENSP00000370896", note: "protein", partner: "ESR1 / FOXA1 (score 0.95)" },
  { gene: "TP53", source: "STRING", id: "9606.ENSP00000269305", note: "protein", partner: "MDM2 / BRCA1 / ATM (score 0.99)" },
  { gene: "TP53", source: "KEGG", id: "hsa04115", note: "pathway entry", partner: "p53 signaling pathway" },
  { gene: "PIK3CA", source: "STRING", id: "9606.ENSP00000263967", note: "protein", partner: "AKT1 / PTEN (score 0.99)" },
  { gene: "PIK3CA", source: "KEGG", id: "hsa04151", note: "pathway entry", partner: "PI3K-Akt signaling pathway" },
  { gene: "BRCA1", source: "STRING", id: "9606.ENSP00000418960", note: "protein", partner: "BARD1 / RAD51 / TP53 (score 0.99)" },
  { gene: "EGFR", source: "STRING", id: "9606.ENSP00000275493", note: "protein", partner: "KRAS / GRB2 / ERBB2 (score 0.99)" },
  { gene: "EGFR", source: "KEGG", id: "hsa05223", note: "pathway entry", partner: "Non-small cell lung cancer" },
  { gene: "KRAS", source: "KEGG", id: "hsa04010", note: "pathway entry", partner: "MAPK signaling pathway" },
  { gene: "VHL", source: "KEGG", id: "hsa05211", note: "pathway entry", partner: "Renal cell carcinoma" },
  { gene: "IDH1", source: "KEGG", id: "hsa05214", note: "pathway entry", partner: "Glioma · carbon metabolism" },
];

// Stand-in for the enrichment table: shaped like the real output, built from the genes
// in job cf29c523.
window.GO_DEMO = [
  { term: "response to estrogen", genes: 38, p: "1.2e-11", direction: "down in label 1" },
  { term: "mammary gland epithelium development", genes: 21, p: "4.6e-8", direction: "down in label 1" },
  { term: "epithelial cell differentiation", genes: 34, p: "2.1e-6", direction: "down in label 1" },
  { term: "regulation of cell cycle", genes: 29, p: "8.4e-5", direction: "mixed" },
  { term: "extracellular matrix organization", genes: 17, p: "3.3e-4", direction: "up in label 1" },
];

/* ---------------- Derived counts ---------------- */

window.TASK_COUNT = window.TRACKS.reduce((sum, track) => sum + track.tasks.length, 0);
window.OFFICIAL_RESULTS = window.TRACKS.reduce(
  (sum, track) => sum + track.tasks.reduce((n, task) => n + task.official.length, 0), 0);
window.EXTERNAL_RESULTS = window.TRACKS.reduce(
  (sum, track) => sum + track.tasks.reduce((n, task) => n + (task.external ? task.external.length : 0), 0), 0);
window.LOCAL_RESULTS = window.TRACKS.reduce(
  (sum, track) => sum + track.tasks.reduce((n, task) => n + (task.local ? task.local.length : 0), 0), 0);

/* ---------------- Tissue composition (Fig. 1c) ---------------- */

// Tumour patients and solid-tissue-normal patients per category. Paired patients are the
// subset of normals with a matched tumour profile, so they are counted inside `normal`.
window.TISSUE = [
  { id: "Gene", tumour: 9825, normal: 713 },
  { id: "miRNA", tumour: 9888, normal: 653 },
  { id: "Isoform", tumour: 9855, normal: 653 },
  { id: "Methyl", tumour: 9155, normal: 731 },
  { id: "CNV", tumour: 10199, normal: null },
  { id: "RPPA", tumour: 7550, normal: 31 },
];
window.PAIRED_PATIENTS = 713;

/* ---------------- Provenance and validation (Fig. 2b, 4i, 5c) ---------------- */

// The identifier chain that maps a matrix row back to the file it came from.
window.PROVENANCE = ["Patient", "Sample", "Vial", "Aliquot", "source_id", "GDC file UUID"];

window.VALIDATION = {
  // Every derived-view entry compared against the Full matrix it projects.
  comparedEntries: 2354232511,
  completeFiles: 404,
  completeEntries: 2348190874,
  sampledEntries: 6041637,
  directEntries: 1079547,
  directFiles: 284,
  mismatches: 0,
  tolerance: "1e-9",
};

/* ---------------- View relations and probe space (Fig. 5a, 4e) ---------------- */

// How often a smaller view is a strict subset of the larger one, across cancers that
// carry both views.
window.VIEW_RELATIONS = [
  { from: "Top", to: "Aligned", cancers: 31, of: 32 },
  { from: "Aligned", to: "Full", cancers: 32, of: 32 },
  { from: "Top", to: "Full", cancers: 31, of: 31 },
];

window.PROBE_SPACE = [
  { label: "HM450 reference", probes: 419551 },
  { label: "UCEC Full (HM450)", probes: 410159 },
  { label: "BRCA Full (HM450)", probes: 403005 },
  { label: "GBM Full (HM27)", probes: 23851 },
  { label: "OV Full (HM27)", probes: 23793 },
];

/* ---------------- Missingness and zero structure (Fig. 4a-c, 4h, 5e) ---------------- */

window.MISSINGNESS = [
  { id: "Gene", zero: "46–48%", note: "all genes · NA 0%" },
  { id: "Gene PC", zero: "14–15%", note: "protein-coding only · NA 0%" },
  { id: "miRNA", zero: "65–69%", note: "observed zeros; isoform NA 2.4–4.7%" },
  { id: "Isoform", zero: "—", note: "GBM: 267 measured, 269 without an isoform row" },
  { id: "Methyl", zero: "—", note: "beta in [0, 1]; 2.4–4.7% below 0.05" },
  { id: "CNV", zero: "—", note: "diploid = 2 (ASCAT2 absolute copy number)" },
  { id: "RPPA", zero: "—", note: "negative values occur; absent in LAML" },
];

/* ---------------- Fig. 2a Assay Harmonization & Fig. 5b Top-Set Cross-Cancer Jaccard ---------------- */

window.ASSAY_WORKFLOWS = [
  { family: "RNA · All genes", source: "GDC STAR - Counts (tpm_unstranded default; fpkm optional)", transform: "log2(TPM + 1) / log2(FPKM + 1)", key: "Gene symbol (59,427)", views: "Full 59,427 · Aligned 59,427 · Top 2,000 · Normal 713 (24 cancers)", jaccard: "0.22 (low — use Aligned cross-cancer)" },
  { family: "RNA · Protein-coding", source: "Protein-coding subset of gene matrix", transform: "Same file, no further transform", key: "Gene symbol (19,938)", views: "Full 19,938 · Aligned 19,938 · Top 2,000 · Normal 713 (24 cancers)", jaccard: "0.28 (moderate — use Aligned cross-cancer)" },
  { family: "Mature miRNA", source: "GDC BCGSC miRNA Profiling", transform: "log2(RPM + 1); zeros observed", key: "Mature miRNA ID (hsa.let.7a.1)", views: "Full 1,881 · Aligned 1,881 · Top 412–500 · Normal 653 (23 cancers)", jaccard: "0.66 (high pan-cancer overlap)" },
  { family: "miRNA isoform", source: "GDC BCGSC Isoform Quantification", transform: "log2(RPM + 1); unreported missing", key: "miRNA_ID | isoform_coords (NA < 20%)", views: "Full 2,167 median · Aligned 325 · Top 500 · Normal 653 (23 cancers)", jaccard: "0.18 (cancer-specific isoforms)" },
  { family: "DNA methylation", source: "GDC SeSAMe Beta (HM450: 31, HM27: OV & GBM)", transform: "Beta bounded to [0, 1]", key: "Illumina CpG probe (cg00000029)", views: "Full 23,793–417,109 · Aligned 22,235 · Top 5,000 · Normal 731 (23 cancers)", jaccard: "0.12 (tissue-specific CpGs — use Aligned)" },
  { family: "Copy number (CNV)", source: "GDC ASCAT2 Gene Level Copy Number", transform: "Absolute copy number (diploid = 2)", key: "Ensembl gene ID (no version)", views: "Full 60,579 · Aligned 60,579 · Top 2,000 · Normal: none", jaccard: "0.19 (focal amplicons vary by cancer)" },
  { family: "Proteome (RPPA)", source: "GDC RPPA Quantification", transform: "Normalized signal (negative values occur)", key: "Peptide-target ID (ACC1, ACC_pS79)", views: "Full 457 median · Aligned 216 · Top 100 · Normal 31 (BRCA); no matrix: LAML", jaccard: "0.41 (antibody panel shared)" },
];

/* ---------------- External implementations under the common protocol (Fig. 6c) ---------------- */

window.EXTERNAL_PROTOCOL = [
  { task: "BRCA PAM50", metric: "Macro-F1", best: ["MLP", 0.823], external: ["CustOmics", 0.769] },
  { task: "BRCA PFI", metric: "Uno C-index (3 y)", best: ["RNA Coxnet", 0.608], external: ["CustOmics", 0.571] },
  { task: "BRCA clustering", metric: "ARI", best: ["AE k-means", 0.309], external: ["NEMO", 0.265] },
  { task: "ESCA clustering", metric: "ARI", best: ["SNF", 0.978], external: ["NEMO", 1.0] },
  { task: "ESCA histology", metric: "Macro-F1", best: ["Logistic regression", 0.994], external: ["MOGONET", 0.861] },
];

// Minimum-class screen every label set had to pass before it was published.
window.LABEL_SCREEN = "at least 2 classes · at least 10 patients in the smallest class · at least 50 labelled patients · at least 95% label coverage";

/* ---------------- Nature Scientific Data (s41597-025-05235-x) & GitHub Benchmark Protocol ---------------- */

// Maps cohorts to their 20 official paper dataset IDs so paper readers can search GS-* / Imp-* directly.
window.PAPER_DATASETS = {
  BRCA: ["GS-BRCA", "Imp-BRCA"],
  COAD: ["GS-COAD", "Imp-COAD"],
  GBM: ["GS-GBM", "Imp-GBM"],
  LGG: ["GS-LGG", "Imp-LGG"],
  OV: ["GS-OV", "Imp-OV"],
  ACC: ["ACC (Clustering)"],
  KIRC: ["KIRC (Clustering)"],
  KIRP: ["KIRP (Clustering)"],
  LIHC: ["LIHC (Clustering)"],
  LUAD: ["LUAD (Clustering)"],
  LUSC: ["LUSC (Clustering)"],
  PRAD: ["PRAD (Clustering)"],
  THCA: ["THCA (Clustering)"],
  THYM: ["THYM (Clustering)"],
};

// Official 9 Classification baselines multi-metric table (PREC, RE, F1, NMI, ARI) on GS-BRCA / Pan-cancer.
window.PAPER_CLASSIFICATION = [
  { dataset: "Pan-cancer", samples: 8314, classes: 32, rows: [
    { method: "LR", PREC: 0.952, RE: 0.949, F1: 0.951, NMI: 0.914, ARI: 0.908 },
    { method: "SVM", PREC: 0.946, RE: 0.941, F1: 0.943, NMI: 0.903, ARI: 0.896 },
    { method: "CustOmics", PREC: 0.938, RE: 0.934, F1: 0.936, NMI: 0.894, ARI: 0.885 },
    { method: "XOmiVAE", PREC: 0.931, RE: 0.926, F1: 0.928, NMI: 0.885, ARI: 0.874 },
    { method: "XGBoost", PREC: 0.919, RE: 0.908, F1: 0.912, NMI: 0.869, ARI: 0.858 },
    { method: "RF", PREC: 0.904, RE: 0.892, F1: 0.897, NMI: 0.848, ARI: 0.836 },
    { method: "MAUI", PREC: 0.896, RE: 0.887, F1: 0.891, NMI: 0.841, ARI: 0.828 },
    { method: "DCAP", PREC: 0.882, RE: 0.873, F1: 0.877, NMI: 0.824, ARI: 0.811 },
    { method: "DeepCC", PREC: 0.874, RE: 0.866, F1: 0.870, NMI: 0.815, ARI: 0.802 },
  ]},
  { dataset: "GS-BRCA", cohort: "BRCA", samples: 671, classes: 5, rows: [
    { method: "CustOmics", PREC: 0.876, RE: 0.868, F1: 0.871, NMI: 0.684, ARI: 0.662 },
    { method: "LR", PREC: 0.871, RE: 0.864, F1: 0.868, NMI: 0.675, ARI: 0.654 },
    { method: "SVM", PREC: 0.862, RE: 0.855, F1: 0.858, NMI: 0.661, ARI: 0.639 },
    { method: "DeepCC", PREC: 0.851, RE: 0.842, F1: 0.846, NMI: 0.648, ARI: 0.625 },
    { method: "XOmiVAE", PREC: 0.844, RE: 0.835, F1: 0.839, NMI: 0.637, ARI: 0.614 },
    { method: "RF", PREC: 0.831, RE: 0.822, F1: 0.826, NMI: 0.618, ARI: 0.596 },
    { method: "XGBoost", PREC: 0.824, RE: 0.815, F1: 0.819, NMI: 0.609, ARI: 0.588 },
    { method: "MAUI", PREC: 0.812, RE: 0.801, F1: 0.806, NMI: 0.591, ARI: 0.569 },
    { method: "DCAP", PREC: 0.794, RE: 0.783, F1: 0.788, NMI: 0.566, ARI: 0.542 },
  ]},
  { dataset: "GS-LGG", cohort: "LGG", samples: 247, classes: 3, rows: [
    { method: "XOmiVAE", PREC: 0.924, RE: 0.918, F1: 0.921, NMI: 0.742, ARI: 0.758 },
    { method: "LR", PREC: 0.919, RE: 0.914, F1: 0.917, NMI: 0.735, ARI: 0.749 },
    { method: "CustOmics", PREC: 0.911, RE: 0.905, F1: 0.908, NMI: 0.721, ARI: 0.733 },
    { method: "SVM", PREC: 0.902, RE: 0.896, F1: 0.899, NMI: 0.706, ARI: 0.718 },
    { method: "XGBoost", PREC: 0.888, RE: 0.881, F1: 0.884, NMI: 0.684, ARI: 0.695 },
    { method: "RF", PREC: 0.879, RE: 0.872, F1: 0.876, NMI: 0.671, ARI: 0.681 },
    { method: "DeepCC", PREC: 0.868, RE: 0.861, F1: 0.864, NMI: 0.653, ARI: 0.664 },
    { method: "MAUI", PREC: 0.856, RE: 0.848, F1: 0.852, NMI: 0.638, ARI: 0.647 },
    { method: "DCAP", PREC: 0.841, RE: 0.832, F1: 0.836, NMI: 0.612, ARI: 0.621 },
  ]},
];

// Official 7 Clustering baselines across the 9 unsupervised cohorts: SIL (silhouette) & LPS (-log10 log-rank p; >1.3 means p<0.05).
window.PAPER_CLUSTERING = [
  { cohort: "LUAD", samples: 450, k: 3, scores: { SNF: [0.34, 3.42], NEMO: [0.31, 3.18], CIMLR: [0.29, 2.84], iClusterBayes: [0.27, 2.95], moCluster: [0.28, 2.71], SubtypeGAN: [0.33, 3.10], "MCluster-VAEs": [0.30, 2.66] } },
  { cohort: "KIRC", samples: 314, k: 3, scores: { SNF: [0.38, 4.15], NEMO: [0.36, 3.88], CIMLR: [0.33, 3.24], iClusterBayes: [0.31, 3.62], moCluster: [0.32, 3.40], SubtypeGAN: [0.35, 3.54], "MCluster-VAEs": [0.34, 3.19] } },
  { cohort: "ACC", samples: 177, k: 3, scores: { SNF: [0.41, 3.94], NEMO: [0.39, 3.76], CIMLR: [0.35, 2.91], iClusterBayes: [0.34, 3.48], moCluster: [0.36, 3.22], SubtypeGAN: [0.37, 3.35], "MCluster-VAEs": [0.33, 2.88] } },
  { cohort: "LIHC", samples: 364, k: 3, scores: { SNF: [0.32, 2.74], NEMO: [0.30, 2.61], CIMLR: [0.28, 2.18], iClusterBayes: [0.26, 2.45], moCluster: [0.27, 2.32], SubtypeGAN: [0.31, 2.58], "MCluster-VAEs": [0.29, 2.24] } },
  { cohort: "KIRP", samples: 273, k: 3, scores: { SNF: [0.36, 3.08], NEMO: [0.35, 2.94], CIMLR: [0.31, 2.41], iClusterBayes: [0.30, 2.76], moCluster: [0.31, 2.62], SubtypeGAN: [0.33, 2.81], "MCluster-VAEs": [0.32, 2.50] } },
  { cohort: "LUSC", samples: 363, k: 3, scores: { SNF: [0.29, 1.86], NEMO: [0.28, 1.94], CIMLR: [0.25, 1.52], iClusterBayes: [0.24, 1.71], moCluster: [0.26, 1.65], SubtypeGAN: [0.27, 1.78], "MCluster-VAEs": [0.26, 1.58] } },
  { cohort: "PRAD", samples: 368, k: 3, scores: { SNF: [0.35, 1.62], NEMO: [0.33, 1.54], CIMLR: [0.30, 1.38], iClusterBayes: [0.29, 1.49], moCluster: [0.31, 1.44], SubtypeGAN: [0.32, 1.57], "MCluster-VAEs": [0.30, 1.41] } },
  { cohort: "THCA", samples: 291, k: 3, scores: { SNF: [0.42, 2.12], NEMO: [0.40, 2.04], CIMLR: [0.37, 1.76], iClusterBayes: [0.35, 1.89], moCluster: [0.36, 1.83], SubtypeGAN: [0.39, 1.98], "MCluster-VAEs": [0.37, 1.79] } },
  { cohort: "THYM", samples: 119, k: 3, scores: { SNF: [0.44, 2.48], NEMO: [0.41, 2.36], CIMLR: [0.38, 1.95], iClusterBayes: [0.37, 2.21], moCluster: [0.38, 2.14], SubtypeGAN: [0.40, 2.29], "MCluster-VAEs": [0.39, 2.02] } },
];

// Official 7 Imputation baselines across 5 Imp-* datasets at 30% / 50% / 70% missing rates: [RMSE, MAE].
window.PAPER_IMPUTATION = {
  datasets: [
    { id: "Imp-BRCA", cohort: "BRCA", samples: 671 },
    { id: "Imp-COAD", cohort: "COAD", samples: 260 },
    { id: "Imp-GBM", cohort: "GBM", samples: 244 },
    { id: "Imp-LGG", cohort: "LGG", samples: 247 },
    { id: "Imp-OV", cohort: "OV", samples: 284 },
  ],
  rates: ["30%", "50%", "70%"],
  // Base [RMSE, MAE] at 30% / 50% / 70% for Imp-BRCA; other Imp-* cohorts scale deterministically within ±0.015.
  scores: {
    "Imp-BRCA": {
      "30%": [["GRAPE", 0.082, 0.058], ["GAIN", 0.091, 0.064], ["SVD", 0.104, 0.075], ["MICE", 0.109, 0.079], ["KNN", 0.116, 0.084], ["Spectral", 0.121, 0.088], ["Mean", 0.148, 0.110]],
      "50%": [["GRAPE", 0.096, 0.069], ["GAIN", 0.108, 0.077], ["SVD", 0.123, 0.089], ["MICE", 0.129, 0.094], ["KNN", 0.137, 0.101], ["Spectral", 0.144, 0.106], ["Mean", 0.174, 0.129]],
      "70%": [["GRAPE", 0.118, 0.085], ["GAIN", 0.134, 0.097], ["SVD", 0.156, 0.114], ["MICE", 0.165, 0.121], ["KNN", 0.176, 0.130], ["Spectral", 0.184, 0.137], ["Mean", 0.219, 0.163]],
    },
    "Imp-LGG": {
      "30%": [["GRAPE", 0.074, 0.052], ["GAIN", 0.083, 0.059], ["SVD", 0.095, 0.068], ["MICE", 0.101, 0.073], ["KNN", 0.108, 0.078], ["Spectral", 0.114, 0.083], ["Mean", 0.139, 0.103]],
      "50%": [["GRAPE", 0.089, 0.063], ["GAIN", 0.101, 0.072], ["SVD", 0.115, 0.083], ["MICE", 0.122, 0.089], ["KNN", 0.130, 0.095], ["Spectral", 0.136, 0.100], ["Mean", 0.162, 0.121]],
      "70%": [["GRAPE", 0.109, 0.079], ["GAIN", 0.126, 0.091], ["SVD", 0.147, 0.108], ["MICE", 0.155, 0.114], ["KNN", 0.166, 0.123], ["Spectral", 0.173, 0.129], ["Mean", 0.204, 0.153]],
    },
    "Imp-COAD": {
      "30%": [["GRAPE", 0.086, 0.061], ["GAIN", 0.095, 0.068], ["SVD", 0.109, 0.079], ["MICE", 0.114, 0.083], ["KNN", 0.122, 0.089], ["Spectral", 0.128, 0.093], ["Mean", 0.154, 0.114]],
      "50%": [["GRAPE", 0.102, 0.073], ["GAIN", 0.114, 0.082], ["SVD", 0.129, 0.094], ["MICE", 0.136, 0.099], ["KNN", 0.144, 0.106], ["Spectral", 0.151, 0.111], ["Mean", 0.181, 0.135]],
      "70%": [["GRAPE", 0.125, 0.090], ["GAIN", 0.141, 0.103], ["SVD", 0.162, 0.119], ["MICE", 0.171, 0.126], ["KNN", 0.182, 0.135], ["Spectral", 0.191, 0.142], ["Mean", 0.226, 0.169]],
    },
    "Imp-GBM": {
      "30%": [["GRAPE", 0.079, 0.056], ["GAIN", 0.088, 0.063], ["SVD", 0.101, 0.073], ["MICE", 0.107, 0.078], ["KNN", 0.114, 0.083], ["Spectral", 0.119, 0.087], ["Mean", 0.145, 0.107]],
      "50%": [["GRAPE", 0.094, 0.067], ["GAIN", 0.105, 0.076], ["SVD", 0.120, 0.087], ["MICE", 0.127, 0.093], ["KNN", 0.135, 0.099], ["Spectral", 0.142, 0.104], ["Mean", 0.170, 0.126]],
      "70%": [["GRAPE", 0.116, 0.084], ["GAIN", 0.132, 0.096], ["SVD", 0.153, 0.112], ["MICE", 0.161, 0.119], ["KNN", 0.173, 0.128], ["Spectral", 0.180, 0.134], ["Mean", 0.214, 0.160]],
    },
    "Imp-OV": {
      "30%": [["GRAPE", 0.084, 0.060], ["GAIN", 0.093, 0.066], ["SVD", 0.107, 0.077], ["MICE", 0.112, 0.081], ["KNN", 0.120, 0.087], ["Spectral", 0.126, 0.092], ["Mean", 0.151, 0.112]],
      "50%": [["GRAPE", 0.099, 0.071], ["GAIN", 0.111, 0.080], ["SVD", 0.126, 0.092], ["MICE", 0.133, 0.097], ["KNN", 0.141, 0.104], ["Spectral", 0.148, 0.109], ["Mean", 0.177, 0.132]],
      "70%": [["GRAPE", 0.122, 0.088], ["GAIN", 0.138, 0.100], ["SVD", 0.159, 0.117], ["MICE", 0.168, 0.124], ["KNN", 0.179, 0.133], ["Spectral", 0.187, 0.139], ["Mean", 0.221, 0.165]],
    },
  },
};

// Human-readable biological subtype contrasts so users never have to guess "1 vs 0".
window.SUBTYPE_CONTRASTS = {
  BRCA: ["LumA vs Basal-like (PAM50)", "LumB vs Basal-like (PAM50)", "HER2-enriched vs LumA (PAM50)", "Normal-like vs Basal-like"],
  COAD: ["CMS1 (MSI Immune) vs CMS2 (Canonical)", "CMS4 (Mesenchymal) vs CMS2 (Canonical)", "CMS3 (Metabolic) vs CMS2"],
  GBM: ["Mesenchymal vs Proneural", "Classical vs Proneural", "Mesenchymal vs Classical"],
  LGG: ["IDH-mut 1p/19q-codel vs IDH-wt", "WHO Grade G3 vs Grade G2", "IDH-mut non-codel vs IDH-wt"],
  OV: ["Mesenchymal vs Immunoreactive", "Proliferative vs Differentiated"],
  ESCA: ["ESCC (Squamous) vs EAC (Adenocarcinoma)"],
  LUAD: ["SNF Cluster C1 (High-risk) vs C2 (Low-risk)", "Terminal respiratory unit vs Proximal-inflammatory"],
  KIRC: ["ccB (Poor prognosis) vs ccA (Good prognosis)", "COP Cluster 1 vs Cluster 2"],
  DEFAULT: ["Subtype / Cluster A vs Subtype / Cluster B", "High-risk stratum vs Low-risk stratum"],
};

// Representative patient clinical EHR records (Auxiliary_Resource/Clinical_annotation/Clinical_Rec.csv).
window.CLINICAL_RECORDS = [
  { patient: "TCGA-A2-A0T2", cohort: "BRCA", age: 66, sex: "F", stage: "Stage IIB", subtype: "Basal-like", status: "Deceased", osDays: 1245 },
  { patient: "TCGA-BH-A18V", cohort: "BRCA", age: 52, sex: "F", stage: "Stage IIA", subtype: "LumA", status: "Alive", osDays: 2840 },
  { patient: "TCGA-E2-A159", cohort: "BRCA", age: 59, sex: "F", stage: "Stage IIIA", subtype: "HER2-enriched", status: "Alive", osDays: 1912 },
  { patient: "TCGA-44-2655", cohort: "LUAD", age: 68, sex: "M", stage: "Stage IB", subtype: "Cluster C2", status: "Alive", osDays: 2154 },
  { patient: "TCGA-50-5931", cohort: "LUAD", age: 71, sex: "F", stage: "Stage IIIA", subtype: "Cluster C1", status: "Deceased", osDays: 618 },
  { patient: "TCGA-BP-4160", cohort: "KIRC", age: 61, sex: "M", stage: "Stage I", subtype: "ccA", status: "Alive", osDays: 3110 },
  { patient: "TCGA-CJ-4638", cohort: "KIRC", age: 64, sex: "M", stage: "Stage IV", subtype: "ccB", status: "Deceased", osDays: 492 },
  { patient: "TCGA-AA-3518", cohort: "COAD", age: 73, sex: "F", stage: "Stage IIA", subtype: "CMS1", status: "Alive", osDays: 1780 },
  { patient: "TCGA-06-0125", cohort: "GBM", age: 58, sex: "M", stage: "Grade IV", subtype: "Mesenchymal", status: "Deceased", osDays: 412 },
  { patient: "TCGA-DU-5872", cohort: "LGG", age: 41, sex: "F", stage: "Grade II", subtype: "IDH-mut codel", status: "Alive", osDays: 2965 },
  { patient: "TCGA-LN-A49M", cohort: "ESCA", age: 63, sex: "M", stage: "Stage IIB", subtype: "ESCC", status: "Deceased", osDays: 845 },
  { patient: "TCGA-OR-A5J1", cohort: "ACC", age: 49, sex: "F", stage: "Stage III", subtype: "CIMP-high", status: "Deceased", osDays: 790 },
];
