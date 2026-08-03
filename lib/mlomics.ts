export type CohortTask = "classification" | "clustering";
export type DatasetVersion = "Top" | "Aligned" | "Original";
export type Modality = "mRNA" | "miRNA" | "CNV" | "Methy";

export type Cohort = {
  id: string;
  name: string;
  english: string;
  task: CohortTask;
  samples: number;
  classes?: number;
  events?: number;
};

export const COHORTS: Cohort[] = [
  { id: "BRCA", name: "乳腺浸润性癌", english: "Breast invasive carcinoma", task: "classification", samples: 671, classes: 5 },
  { id: "COAD", name: "结肠腺癌", english: "Colon adenocarcinoma", task: "classification", samples: 260, classes: 4 },
  { id: "GBM", name: "胶质母细胞瘤", english: "Glioblastoma multiforme", task: "classification", samples: 244, classes: 5 },
  { id: "LGG", name: "低级别胶质瘤", english: "Lower grade glioma", task: "classification", samples: 247, classes: 3 },
  { id: "OV", name: "卵巢浆液性癌", english: "Ovarian serous cystadenocarcinoma", task: "classification", samples: 284, classes: 4 },
  { id: "ACC", name: "肾上腺皮质癌", english: "Adrenocortical carcinoma", task: "clustering", samples: 177, events: 74 },
  { id: "KIRC", name: "肾透明细胞癌", english: "Kidney renal clear cell carcinoma", task: "clustering", samples: 314, events: 103 },
  { id: "KIRP", name: "肾乳头状细胞癌", english: "Kidney renal papillary cell carcinoma", task: "clustering", samples: 273, events: 105 },
  { id: "LIHC", name: "肝细胞癌", english: "Liver hepatocellular carcinoma", task: "clustering", samples: 364, events: 126 },
  { id: "LUAD", name: "肺腺癌", english: "Lung adenocarcinoma", task: "clustering", samples: 450, events: 161 },
  { id: "LUSC", name: "肺鳞状细胞癌", english: "Lung squamous cell carcinoma", task: "clustering", samples: 363, events: 161 },
  { id: "PRAD", name: "前列腺腺癌", english: "Prostate adenocarcinoma", task: "clustering", samples: 368, events: 5 },
  { id: "THCA", name: "甲状腺癌", english: "Thyroid carcinoma", task: "clustering", samples: 291, events: 15 },
  { id: "THYM", name: "胸腺瘤", english: "Thymoma", task: "clustering", samples: 119, events: 9 },
];

export const MODALITIES: { id: Modality; label: string; detail: string }[] = [
  { id: "mRNA", label: "mRNA", detail: "基因表达" },
  { id: "miRNA", label: "miRNA", detail: "微小 RNA" },
  { id: "CNV", label: "CNV", detail: "拷贝数" },
  { id: "Methy", label: "DNA 甲基化", detail: "甲基化" },
];

export const HF_DATASET_BASE = "https://huggingface.co/datasets/AIBIC/MLOmics/resolve/main";

export function matrixPath(cohort: Cohort, version: DatasetVersion, modality: Modality) {
  const family = cohort.task === "classification"
    ? `Classification_datasets/GS-${cohort.id}`
    : `Clustering_datasets/${cohort.id}`;
  const suffix = version === "Top" ? "_top" : version === "Aligned" ? "_aligned" : "";
  return `Main_Dataset/${family}/${version}/${cohort.id}_${modality}${suffix}.csv`;
}

export function annotationPath(cohort: Cohort, version: DatasetVersion) {
  const family = cohort.task === "classification"
    ? `Classification_datasets/GS-${cohort.id}`
    : `Clustering_datasets/${cohort.id}`;
  if (cohort.task === "classification") {
    return `Main_Dataset/${family}/${version}/${cohort.id}_label_num.csv`;
  }
  return `Main_Dataset/${family}/${version}/survival_${cohort.id}.csv`;
}

export function sourceUrl(path: string) {
  return `${HF_DATASET_BASE}/${path.split("/").map(encodeURIComponent).join("/")}?download=true`;
}
