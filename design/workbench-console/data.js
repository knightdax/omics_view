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

// Feature counts per view and category, as published (Fig. 2). Ranges stay strings.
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
  Normal: { Gene: "713" },
};

// protein-coding is a second feature key inside the RNA family
window.PROTEIN_CODING = { Full: "19,938", Aligned: "19,938", Top: "2,000" };

/* ---------------- Cohorts ---------------- */

const ALL6 = "Gene miRNA Isoform Methyl CNV RPPA";

function cohort(id, name, samples, extra) {
  return Object.assign(
    { id, name, samples, omics: ALL6, normal: true, labels: [], endpoints: [], runs: 0, ok: 0, failed: 0, indexed: [] },
    extra,
  );
}

window.COHORTS = [
  cohort("ACC", "Adrenocortical carcinoma", 192, { labels: ["ACC_CIMP"], endpoints: ["OS", "PFI"], runs: 9, ok: 6, failed: 3, indexed: ["Full", "Top"] }),
  cohort("BLCA", "Bladder urothelial carcinoma", 412, { labels: ["BLCA_CONSENSUS_MIBC"], endpoints: ["OS", "PFI"] }),
  cohort("BRCA", "Breast invasive carcinoma", 1096, { labels: ["BRCA_PAM50"], endpoints: ["OS", "DSS", "DFI", "PFI"], runs: 21, ok: 16, failed: 5, indexed: ["Full", "Aligned", "Top", "Normal"] }),
  cohort("CESC", "Cervical squamous cell carcinoma", 307, { labels: ["CESC_ICLUSTER_KERATIN"], endpoints: ["OS", "PFI"] }),
  cohort("CHOL", "Cholangiocarcinoma", 36, { endpoints: ["OS"] }),
  cohort("COAD", "Colon adenocarcinoma", 441, { labels: ["COAD_CMS"], endpoints: ["OS", "DSS", "DFI", "PFI"] }),
  cohort("DLBC", "Diffuse large B-cell lymphoma", 48, { omics: "Gene miRNA Isoform Methyl CNV", endpoints: ["OS"] }),
  cohort("ESCA", "Oesophageal carcinoma", 184, { labels: ["ESCA_HISTOLOGY"], endpoints: ["OS", "PFI"], runs: 7, ok: 5, failed: 2, indexed: ["Full", "Top"] }),
  cohort("GBM", "Glioblastoma multiforme", 536, { labels: ["GBM_CLUSTER_2013"], endpoints: ["OS", "PFI"], runs: 3, ok: 2, failed: 1, indexed: ["Full"] }),
  cohort("HNSC", "Head and neck squamous cell carcinoma", 514, { labels: ["HNSC_RNA_4CLASS", "HNSC_HPV_P16"], endpoints: ["OS", "DSS", "PFI"] }),
  cohort("KICH", "Kidney chromophobe", 66, { labels: ["KICH_EOSIN_CLASSIC"], endpoints: ["OS"] }),
  cohort("KIRC", "Kidney renal clear cell carcinoma", 515, { labels: ["KIRC_COP"], endpoints: ["OS", "DSS", "DFI", "PFI"], runs: 6, ok: 5, failed: 1, indexed: ["Full", "Top"] }),
  cohort("KIRP", "Kidney renal papillary cell carcinoma", 290, { endpoints: ["OS", "PFI"] }),
  cohort("LAML", "Acute myeloid leukaemia", 200, { omics: "Gene miRNA Isoform Methyl", normal: false, endpoints: ["OS"] }),
  cohort("LGG", "Lower grade glioma", 515, { labels: ["GLIOMA_WHO2021", "LGG_CLUSTER"], endpoints: ["OS", "PFI"], runs: 3, ok: 2, failed: 1, indexed: ["Full", "Top"] }),
  cohort("LIHC", "Liver hepatocellular carcinoma", 368, { labels: ["LIHC_RNA_4CLASS"], endpoints: ["OS", "DSS", "PFI"] }),
  cohort("LUAD", "Lung adenocarcinoma", 519, { endpoints: ["OS", "DSS", "DFI", "PFI"], runs: 5, ok: 4, failed: 1, indexed: ["Full", "Top"] }),
  cohort("LUSC", "Lung squamous cell carcinoma", 498, { labels: ["LUSC_RNA_4CLASS"], endpoints: ["OS", "PFI"] }),
  cohort("MESO", "Mesothelioma", 87, { labels: ["MESO_HISTOLOGY"], normal: false, endpoints: ["OS"] }),
  cohort("OV", "Ovarian serous cystadenocarcinoma", 579, { labels: ["OV_RNA_4CLASS"], endpoints: ["OS", "DSS", "PFI"] }),
  cohort("PAAD", "Pancreatic adenocarcinoma", 167, { labels: ["PAAD_MOFFITT"], endpoints: ["OS", "DFI", "PFI"] }),
  cohort("PCPG", "Pheochromocytoma and paraganglioma", 178, { labels: ["PCPG_TGCA_MOLECULAR"], endpoints: ["OS"] }),
  cohort("PRAD", "Prostate adenocarcinoma", 495, { labels: ["PRAD_GLEASON"], endpoints: ["OS", "DFI", "PFI"] }),
  cohort("READ", "Rectum adenocarcinoma", 168, { endpoints: ["OS", "DSS", "DFI", "PFI"] }),
  cohort("SARC", "Sarcoma", 260, { labels: ["SARC_HISTOLOGIC_TYPE"], endpoints: ["OS", "DSS", "PFI"] }),
  cohort("SKCM", "Skin cutaneous melanoma", 96, { endpoints: ["OS", "DSS", "PFI"] }),
  cohort("STAD", "Stomach adenocarcinoma", 443, { labels: ["STAD_TGCA_MOLECULAR"], endpoints: ["OS", "PFI"] }),
  cohort("TGCT", "Testicular germ cell tumour", 149, { labels: ["TGCT_SEMINOMA_SPLIT"], endpoints: ["OS"] }),
  cohort("THCA", "Thyroid carcinoma", 507, { endpoints: ["OS", "DSS", "DFI", "PFI"] }),
  cohort("THYM", "Thymoma", 120, { labels: ["THYM_WHO_HISTOLOGY"], endpoints: ["OS"] }),
  cohort("UCEC", "Uterine corpus endometrial carcinoma", 528, { labels: ["UCEC_TGCA2013"], endpoints: ["OS", "DSS", "DFI", "PFI"] }),
  cohort("UCS", "Uterine carcinosarcoma", 57, { endpoints: ["OS", "PFI"] }),
  cohort("UVM", "Uveal melanoma", 80, { normal: false, endpoints: ["OS", "PFI"] }),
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

window.METHODS = [
  { id: "Majority", family: "statistical" },
  { id: "KNN imputation", family: "statistical" },
  { id: "Logistic regression", family: "statistical" },
  { id: "Coxnet", family: "statistical" },
  { id: "RNA Coxnet", family: "statistical" },
  { id: "Mean", family: "statistical" },
  { id: "Ridge", family: "statistical" },
  { id: "Consensus + imputation", family: "statistical" },
  { id: "Subset-specific", family: "statistical" },
  { id: "XGBoost", family: "classical" },
  { id: "PCA k-means", family: "classical" },
  { id: "SNF", family: "classical" },
  { id: "RSF", family: "classical" },
  { id: "MLP", family: "classical" },
  { id: "AE k-means", family: "neural" },
  { id: "Cox-MLP", family: "neural" },
  { id: "Mask MLP", family: "neural" },
  { id: "Reconstruction MLP", family: "neural" },
  { id: "CustOmics", family: "neural" },
  { id: "NEMO", family: "neural" },
];

window.EXTERNAL = ["MOFNET", "MOGONET", "DCAP", "XOmiVAE", "MAUI"];

// Each task: official baselines [method, score, s.d.], optional external entry,
// optional local scores from this machine.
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
        official: [["Logistic regression", 0.951, 0.004], ["MLP", 0.943, 0.006], ["XGBoost", 0.812, 0.009], ["RSF", 0.788, 0.011], ["SNF", 0.744, 0.014], ["Majority", 0.052, 0.002]],
        external: [["MOGONET", 0.861, 0.008]],
        local: [["XGBoost", 0.804]],
      },
      {
        id: "brca-pam50", name: "BRCA PAM50", cohort: "BRCA", cohortLabel: "1,096 patients · 5 subtypes",
        k: 5, metric: "Macro-F1", higher: true,
        official: [["MLP", 0.871, 0.007], ["Logistic regression", 0.868, 0.006], ["RSF", 0.826, 0.010], ["XGBoost", 0.819, 0.011], ["CustOmics", 0.802, 0.013]],
        external: [["MOFNET", 0.769, 0.012]],
        local: [["MLP", 0.786], ["XGBoost", 0.811], ["RSF", 0.803]],
      },
      {
        id: "esca-histology", name: "ESCA histology", cohort: "ESCA", cohortLabel: "184 patients · 2 classes",
        k: 2, metric: "Macro-F1", higher: true,
        official: [["Logistic regression", 0.994, 0.002], ["MLP", 0.988, 0.003], ["XGBoost", 0.972, 0.005], ["RSF", 0.965, 0.006]],
        external: [["MAUI", 0.902, 0.015]],
        local: [],
      },
      {
        id: "esca-site", name: "ESCA site holdout", cohort: "ESCA", cohortLabel: "184 patients · held-out site",
        k: 8, metric: "Macro-F1", higher: true,
        official: [["Logistic regression", 0.912, 0.014], ["MLP", 0.884, 0.016], ["XGBoost", 0.861, 0.018], ["RSF", 0.844, 0.020]],
        external: [],
        local: [],
      },
      {
        id: "lgg-grade", name: "LGG grade", cohort: "LGG", cohortLabel: "515 patients · 2 grades",
        k: 2, metric: "Macro-F1", higher: true,
        official: [["MLP", 0.921, 0.006], ["Logistic regression", 0.917, 0.005], ["XGBoost", 0.884, 0.009], ["RSF", 0.876, 0.010]],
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
        official: [["SNF", 0.412, 0.021], ["PCA k-means", 0.388, 0.024], ["AE k-means", 0.341, 0.022], ["NEMO", 0.318, 0.019]],
        external: [["DCAP", 0.302, 0.026]],
        local: [["SNF", 0.271]],
      },
      {
        id: "esca-clustering", name: "ESCA clustering", cohort: "ESCA", cohortLabel: "184 patients · k = 2",
        k: 2, metric: "ARI", higher: true,
        official: [["NEMO", 0.978, 0.008], ["SNF", 0.961, 0.011], ["PCA k-means", 0.934, 0.014], ["AE k-means", 0.921, 0.016]],
        external: [],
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
        official: [["RNA Coxnet", 0.608, 0.012], ["Cox-MLP", 0.597, 0.014], ["Coxnet", 0.581, 0.011], ["RSF", 0.574, 0.013]],
        external: [["XOmiVAE", 0.558, 0.016]],
        local: [],
      },
      {
        id: "kirc-os", name: "KIRC OS", cohort: "KIRC", cohortLabel: "515 patients · OS",
        k: 2, metric: "Uno C-index (3 y)", higher: true,
        official: [["Cox-MLP", 0.792, 0.009], ["RNA Coxnet", 0.781, 0.010], ["Coxnet", 0.774, 0.008], ["RSF", 0.762, 0.011]],
        external: [],
        local: [],
      },
      {
        id: "luad-os", name: "LUAD OS", cohort: "LUAD", cohortLabel: "519 patients · OS",
        k: 2, metric: "Uno C-index (3 y)", higher: true,
        official: [["Coxnet", 0.632, 0.015], ["RNA Coxnet", 0.618, 0.014], ["Cox-MLP", 0.604, 0.016], ["RSF", 0.591, 0.017]],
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
        official: [["Mask MLP", 0.236, 0.006], ["Reconstruction MLP", 0.243, 0.007], ["Ridge", 0.271, 0.009], ["Mean", 0.298, 0.004]],
        external: [],
        local: [["Mask MLP", 0.291], ["Ridge", 0.302]],
      },
      {
        id: "brca-pam50-missing", name: "BRCA PAM50 missing", cohort: "BRCA", cohortLabel: "PAM50 with a modality withheld",
        k: 5, metric: "Macro-F1", higher: true,
        official: [["Mask MLP", 0.741, 0.012], ["Consensus + imputation", 0.712, 0.014], ["Subset-specific", 0.698, 0.013], ["KNN imputation", 0.674, 0.016]],
        external: [],
        local: [],
      },
      {
        id: "brca-pfi-missing", name: "BRCA PFI missing", cohort: "BRCA", cohortLabel: "PFI with a modality withheld",
        k: 2, metric: "Uno C-index (3 y)", higher: true,
        official: [["Cox-MLP", 0.571, 0.015], ["RNA Coxnet", 0.563, 0.014], ["Coxnet", 0.548, 0.016]],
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

/* ---------------- Labels and survival endpoints ---------------- */

window.LABELS = [
  { family: "Molecular subtype", cohort: "BLCA", set: "BLCA_CONSENSUS_MIBC", k: 6, n: 403 },
  { family: "Molecular subtype", cohort: "BRCA", set: "BRCA_PAM50", k: 5, n: 1084 },
  { family: "Molecular subtype", cohort: "CESC", set: "CESC_ICLUSTER_KERATIN", k: 3, n: 301 },
  { family: "Molecular subtype", cohort: "COAD", set: "COAD_CMS", k: 4, n: 441 },
  { family: "Molecular subtype", cohort: "GBM", set: "GBM_CLUSTER_2013", k: 4, n: 267 },
  { family: "Molecular subtype", cohort: "LGG", set: "GLIOMA_WHO2021", k: 3, n: 514 },
  { family: "Molecular subtype", cohort: "LGG", set: "LGG_CLUSTER", k: 3, n: 514 },
  { family: "Molecular subtype", cohort: "PCPG", set: "PCPG_TGCA_MOLECULAR", k: 3, n: 178 },
  { family: "Molecular subtype", cohort: "STAD", set: "STAD_TGCA_MOLECULAR", k: 4, n: 398 },
  { family: "Molecular subtype", cohort: "UCEC", set: "UCEC_TGCA2013", k: 4, n: 528 },
  { family: "Research cluster", cohort: "ACC", set: "ACC_CIMP", k: 6, n: 192 },
  { family: "Research cluster", cohort: "HNSC", set: "HNSC_RNA_4CLASS", k: 4, n: 514 },
  { family: "Research cluster", cohort: "KIRC", set: "KIRC_COP", k: 3, n: 515 },
  { family: "Research cluster", cohort: "LIHC", set: "LIHC_RNA_4CLASS", k: 4, n: 368 },
  { family: "Research cluster", cohort: "LUSC", set: "LUSC_RNA_4CLASS", k: 4, n: 498 },
  { family: "Research cluster", cohort: "OV", set: "OV_RNA_4CLASS", k: 4, n: 579 },
  { family: "Research cluster", cohort: "PAAD", set: "PAAD_MOFFITT", k: 4, n: 167 },
  { family: "Clinical / histology", cohort: "ESCA", set: "ESCA_HISTOLOGY", k: 2, n: 184 },
  { family: "Clinical / histology", cohort: "HNSC", set: "HNSC_HPV_P16", k: 2, n: 514 },
  { family: "Clinical / histology", cohort: "KICH", set: "KICH_EOSIN_CLASSIC", k: 2, n: 66 },
  { family: "Clinical / histology", cohort: "MESO", set: "MESO_HISTOLOGY", k: 3, n: 87 },
  { family: "Clinical / histology", cohort: "PRAD", set: "PRAD_GLEASON", k: 5, n: 495 },
  { family: "Clinical / histology", cohort: "SARC", set: "SARC_HISTOLOGIC_TYPE", k: 6, n: 260 },
  { family: "Clinical / histology", cohort: "TGCT", set: "TGCT_SEMINOMA_SPLIT", k: 2, n: 149 },
  { family: "Clinical / histology", cohort: "THYM", set: "THYM_WHO_HISTOLOGY", k: 6, n: 120 },
];

window.ENDPOINTS = [
  { id: "OS", eligible: 9290, events: 2771, label: "Overall survival" },
  { id: "DSS", eligible: 8814, events: 1794, label: "Disease-specific survival" },
  { id: "DFI", eligible: 4891, events: 901, label: "Disease-free interval" },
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
  { gene: "ESR1", source: "STRING", id: "9606.ENSP00000405330", note: "protein" },
  { gene: "ESR1", source: "KEGG", id: "SMP0000471", note: "pathway entry" },
  { gene: "ESR1", source: "KEGG", id: "SMP0000309", note: "pathway entry" },
  { gene: "GREB1", source: "STRING", id: "9606.ENSP00000370896", note: "protein" },
  { gene: "TP53", source: "STRING", id: "9606.ENSP00000269305", note: "protein" },
  { gene: "PIK3CA", source: "STRING", id: "9606.ENSP00000263967", note: "protein" },
  { gene: "BRCA1", source: "STRING", id: "9606.ENSP00000418960", note: "protein" },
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
  { label: "BRCA Full (HM450)", probes: 403005 },
  { label: "OV Full (HM27)", probes: 23793 },
  { label: "GBM Full (HM27)", probes: 23851 },
];

/* ---------------- Missingness and zero structure (Fig. 4a-c, 4h, 5e) ---------------- */

window.MISSINGNESS = [
  { id: "Gene", zero: "26–48%", note: "all genes" },
  { id: "Gene PC", zero: "14–15%", note: "protein-coding only" },
  { id: "miRNA", zero: "65–69%", note: "Na 2.4–4.7%" },
  { id: "Isoform", zero: "—", note: "GBM: 267 measured, 269 without an isoform row" },
  { id: "Methyl", zero: "—", note: "beta in [0, 1]; 2.4–4.7% below 0.05" },
  { id: "CNV", zero: "—", note: "diploid = 2" },
  { id: "RPPA", zero: "—", note: "negative values occur" },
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
