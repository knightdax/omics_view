"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

type Task = "classification" | "clustering" | "imputation";
type View =
  | "studies"
  | "study"
  | "query"
  | "results"
  | "benchmarks"
  | "download"
  | "analysis"
  | "resources"
  | "data"
  | "jobs";
type ResultTab = "heatmap" | "summary" | "distribution" | "correlation" | "samples" | "clinical" | "download";

type ClinicalCoverage = { records: number; fields: string[] };
type Dataset = {
  id: string;
  name: string;
  task: Task;
  versions: string[];
  omics: string[];
  published_samples: number | null;
  annotation: "labels" | "survival" | null;
  cancer: string;
  cancer_name: string | null;
  label_summary: string | null;
  clinical: ClinicalCoverage | null;
};
type LabelClass = {
  label: string;
  count: number;
  share: number;
  code: string | null;
  name: string | null;
};
type AnnotationSummary = {
  dataset: string;
  version: string;
  task: Task;
  type: "labels" | "survival" | null;
  available: boolean;
  reason?: string;
  sourceUrl?: string;
  total?: number;
  column?: string;
  classes?: LabelClass[];
  named?: boolean;
  fields?: string[];
  statusColumn?: string | null;
  timeColumn?: string | null;
  events?: number;
  censored?: number;
  followUp?: { min: number; median: number; max: number; unit: string } | null;
};
type Method = {
  id: string;
  runtime: string;
  family: string;
  code?: string;
  /** Column name in the published tables, when it differs from the id. */
  board?: string;
};
type MatrixStatus = {
  dataset: string;
  version: string;
  modality: string;
  sample_count: number;
  feature_count: number;
  imported_at: string;
  raw_path: string;
};
type Runtime = {
  benchmark_repository: boolean;
  benchmark_root: string;
  python: boolean;
  rscript: boolean;
  git: boolean;
  docker: boolean;
  dependencies: Record<string, boolean>;
};
type AnalysisTool = {
  id: string;
  name: string;
  source: string;
  task: Task | "pan-cancer";
  engine: "python" | "r";
};
type Catalog = {
  datasets: Dataset[];
  omics: string[];
  versions: string[];
  methods: Record<Task, Method[]>;
  metrics: Record<Task, string[]>;
  benchmarkRepo?: string;
  analysis_tools: AnalysisTool[];
  matrices: MatrixStatus[];
  runtime: Runtime;
};
type Job = {
  id: string;
  kind: string;
  task: string | null;
  dataset: string | null;
  method: string | null;
  status: string;
  progress: number;
  message: string;
  created_at: string;
  finished_at: string | null;
  log_path: string | null;
  result: { output_dir?: string; artifacts?: string[]; metrics?: Record<string, number> } | null;
};
type BenchmarkResult = {
  id: number;
  job_id: string | null;
  task: Task;
  dataset: string;
  method: string;
  metric: string;
  value: number | null;
  source: string;
  created_at: string;
};
type Artifact = {
  name: string;
  url: string;
  bytes: number;
};
type Readiness = {
  ready: boolean;
  issues: string[];
  missing_dependencies: string[];
  missing_files?: string[];
  required_modalities?: string[];
  engine?: string;
  missing_features?: string[];
  feature_versions?: Record<string, string[]>;
};
type QueryRow = {
  feature: string;
  values: Array<number | null>;
  stats: {
    valid: number;
    missing: number;
    min: number | null;
    max: number | null;
    mean: number | null;
  };
};
type QueryMatrix = {
  modality: string;
  sampleIds: string[];
  rows: QueryRow[];
  missing: string[];
  sourceUrl: string;
  importedAt: string;
};
type QueryResult = {
  dataset: string;
  version: string;
  matrices: QueryMatrix[];
  annotations: {
    type: string;
    records: Array<Record<string, string>>;
    sourceUrl: string;
  } | null;
};
type Leaderboard = { columns: string[]; rows: string[][] } | null;
type ClassificationSeries = {
  studies: string[];
  metrics: string[];
  methods: string[];
  values: Record<string, Record<string, Record<string, number>>>;
} | null;
type ImputationSeries = {
  studies: string[];
  rates: string[];
  metrics: string[];
  methods: string[];
  values: Record<string, Record<string, Record<string, Record<string, number>>>>;
} | null;
type LeaderboardPayload = {
  classification: Leaderboard;
  imputation: Leaderboard;
  classification_series?: ClassificationSeries;
  imputation_series?: ImputationSeries;
  message?: string;
  source?: string;
};
type FlatRow = QueryRow & { modality: string; sampleIds: string[]; sourceUrl: string };
type DownloadFile = {
  id: string;
  name: string;
  dataset: string;
  cancer: string;
  task: Task;
  version: string;
  modality: string;
  samples: number | null;
  features: number | null;
  bytes: number | null;
  format: "CSV";
  local: boolean;
  download_url: string;
};

const API_BASE = process.env.NEXT_PUBLIC_MLOMICS_API ?? "http://127.0.0.1:8000";
const modalityColors: Record<string, string> = {
  mRNA: "#1f78b4",
  miRNA: "#7b61a8",
  CNV: "#e39a31",
  Methy: "#2f9d83",
};
const taskLabels: Record<Task, string> = {
  classification: "分类研究",
  clustering: "聚类研究",
  imputation: "填补研究",
};
const navItems: Array<{ id: View; label: string }> = [
  { id: "studies", label: "Studies" },
  { id: "benchmarks", label: "Benchmark" },
  { id: "download", label: "Download" },
];
const tasks: Task[] = ["classification", "clustering", "imputation"];

type Route = { view: View; study?: string; task?: Task };
type NavTarget = Route & { replace?: boolean };

/** Maps a browser path onto the portal view it should render. */
function parseRoute(pathname: string): Route {
  const [head, second, third] = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  if (!head || head === "studies") {
    if (!second) return { view: "studies" };
    if (third === "explore") return { view: "query", study: second };
    if (third === "results") return { view: "results", study: second };
    return { view: "study", study: second };
  }
  if (head === "benchmark") {
    return {
      view: "benchmarks",
      task: tasks.includes(second as Task) ? (second as Task) : undefined,
      study: third,
    };
  }
  const direct: Record<string, View> = {
    download: "download",
    analysis: "analysis",
    resources: "resources",
    data: "data",
    runs: "jobs",
  };
  return { view: direct[head] ?? "studies" };
}

function routePath({ view, study, task }: Route): string {
  const studySegment = encodeURIComponent(study ?? "");
  switch (view) {
    case "study":
      return "/studies/" + studySegment;
    case "query":
      return "/studies/" + studySegment + "/explore";
    case "results":
      return "/studies/" + studySegment + "/results";
    case "benchmarks":
      return "/benchmark/" + (task ?? "classification") + (study ? "/" + studySegment : "");
    case "download":
      return "/download";
    case "analysis":
      return "/analysis";
    case "resources":
      return "/resources";
    case "data":
      return "/data";
    case "jobs":
      return "/runs";
    default:
      return "/studies";
  }
}

function cancerCode(dataset: Dataset) {
  if (dataset.id === "Pan-cancer") return "Pan-cancer";
  return dataset.id.replace(/^GS-/, "").replace(/^Imp-/, "");
}

/** Study picker that can be typed into, since study ids are what users recall. */
function StudyCombobox({
  label,
  studies,
  value,
  onChange,
}: {
  label: string;
  studies: Dataset[];
  value: string;
  onChange: (id: string) => void;
}) {
  // A null query means closed; "" means open with nothing typed yet.
  const [query, setQuery] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const open = query !== null;
  const selected = studies.find((item) => item.id === value);

  const matches = useMemo(() => {
    const needle = (query ?? "").trim().toLowerCase();
    if (!needle) return studies;
    return studies.filter((item) =>
      [item.id, item.name, item.cancer, item.cancer_name].some((field) =>
        field?.toLowerCase().includes(needle),
      ),
    );
  }, [query, studies]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setQuery(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  function pick(item: Dataset) {
    onChange(item.id);
    setQuery(null);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setQuery("");
        setHighlight(0);
        return;
      }
      setHighlight((current) => {
        const total = Math.max(matches.length, 1);
        return (current + (event.key === "ArrowDown" ? 1 : -1) + total) % total;
      });
    } else if (event.key === "Enter" && open && matches[highlight]) {
      event.preventDefault();
      pick(matches[highlight]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setQuery(null);
    }
  }

  return (
    <div className="combobox" ref={boxRef}>
      <label htmlFor={listId + "-input"}>{label}</label>
      <input
        id={listId + "-input"}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="搜索 study，如 GS-BRCA"
        value={open ? (query ?? "") : selected ? `${selected.id} · ${selected.name}` : ""}
        onChange={(event) => {
          setQuery(event.target.value);
          setHighlight(0);
        }}
        // Picking a study keeps focus, so reopening relies on the click too.
        onFocus={(event) => {
          setQuery("");
          setHighlight(0);
          event.target.select();
        }}
        onClick={(event) => {
          if (open) return;
          setQuery("");
          setHighlight(0);
          event.currentTarget.select();
        }}
        onKeyDown={onKeyDown}
      />
      {open && (
        <ul className="combobox-list" id={listId} role="listbox">
          {matches.length ? (
            matches.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={item.id === value}
                  className={index === highlight ? "highlight" : ""}
                  onMouseEnter={() => setHighlight(index)}
                  // Blur would close the list before a click could land.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(item)}
                >
                  <strong>{item.id}</strong>
                  <span>{item.name}</span>
                  <small>{item.cancer_name ?? item.cancer}</small>
                </button>
              </li>
            ))
          ) : (
            <li className="combobox-empty">没有匹配的 study</li>
          )}
        </ul>
      )}
    </div>
  );
}

/** A method's best published score, so its entry can summarise the paper's tables. */
function publishedHighlight(
  boards: LeaderboardPayload | null,
  task: Task,
  method: Method | undefined,
) {
  if (!method || task === "clustering") return null;
  const name = method.board ?? method.id;
  const entries: { label: string; value: number }[] = [];
  let metric = "";
  if (task === "classification") {
    const series = boards?.classification_series;
    if (!series) return null;
    metric = series.metrics[0];
    for (const study of series.studies) {
      const value = series.values[study]?.[metric]?.[name];
      if (value !== undefined) entries.push({ label: study, value });
    }
  } else {
    const series = boards?.imputation_series;
    if (!series) return null;
    metric = series.metrics[0];
    for (const study of series.studies) {
      for (const rate of series.rates) {
        const value = series.values[study]?.[rate]?.[metric]?.[name];
        if (value !== undefined) entries.push({ label: `${study} ${rate}`, value });
      }
    }
  }
  if (!entries.length) return null;
  const lowerIsBetter = task === "imputation";
  const best = entries.reduce((winner, item) =>
    (lowerIsBetter ? item.value < winner.value : item.value > winner.value) ? item : winner,
  );
  return { metric, best, count: entries.length };
}

function methodGroup(method: Method) {
  return method.family === "deep" || method.family === "graph" ? "deep" : "classical";
}

function apiUrl(path: string) {
  return API_BASE + path;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), init);
  const payload = (await response.json().catch(() => ({}))) as {
    detail?: string;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(payload.detail ?? payload.error ?? "API " + response.status);
  }
  return payload as T;
}

function formatDate(value?: string | null) {
  return value
    ? new Date(value).toLocaleString("zh-CN", { hour12: false })
    : "—";
}

function formatBytes(value: number) {
  if (value < 1024) return value + " B";
  if (value < 1024 * 1024) return (value / 1024).toFixed(1) + " KB";
  return (value / (1024 * 1024)).toFixed(1) + " MB";
}

function valueColor(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "#e8ebee";
  const clipped = Math.max(-2.5, Math.min(2.5, value));
  const amount = 25 + (Math.abs(clipped) / 2.5) * 70;
  return clipped >= 0
    ? "color-mix(in srgb, #d73027 " + amount + "%, white)"
    : "color-mix(in srgb, #2166ac " + amount + "%, white)";
}

function taskClass(task: Task) {
  return "task-" + task;
}

/** The label semantics the paper documents for this study's task. */
function labelSummary(dataset: Dataset) {
  if (dataset.label_summary) {
    return { text: dataset.label_summary, hint: "随矩阵发布的标签文件，标注类型见论文任务定义" };
  }
  return { text: "无监督", hint: "聚类任务没有预设亚型标签，用 SIL 与生存差异评估" };
}

/** Clinical evidence available for the cohort, counted from the published table. */
function clinicalSummary(dataset: Dataset) {
  const survival = dataset.annotation === "survival";
  const clinical = dataset.clinical;
  if (!clinical?.records) {
    return survival
      ? { available: true, text: "有", hint: "随队列发布生存记录" }
      : { available: false, text: "无", hint: "官方临床表未覆盖该癌种" };
  }
  return {
    available: true,
    text: "有",
    hint: `${clinical.records.toLocaleString()} 条临床记录：${clinical.fields.join(" · ")}`,
  };
}

function StatusDot({ ok }: { ok: boolean }) {
  return <span className={ok ? "status-dot ok" : "status-dot off"} />;
}

function Brand() {
  return (
    <span className="portal-brand">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span>
        <strong>MLOmics</strong>
        <small>CANCER MULTI-OMICS PORTAL</small>
      </span>
    </span>
  );
}

function EmptyState({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-symbol">∿</span>
      <strong>{title}</strong>
      <p>{detail}</p>
      {action}
    </div>
  );
}

function PageTitle({
  eyebrow,
  title,
  detail,
  actions,
}: {
  eyebrow: string;
  title: string;
  detail: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-title">
      <div>
        <span>{eyebrow}</span>
        <h1>{title}</h1>
        <p>{detail}</p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

function PortalHeader({
  view,
  navigate,
  catalog,
  jobs,
  online,
}: {
  view: View;
  navigate: (target: NavTarget) => void;
  catalog: Catalog | null;
  jobs: Job[];
  online: boolean;
}) {
  const activeJobs = jobs.filter((job) =>
    ["queued", "running"].includes(job.status),
  ).length;
  return (
    <>
      <header className="portal-header">
        <button className="brand-button" onClick={() => navigate({ view: "studies" })}>
          <Brand />
        </button>
        <nav aria-label="主导航">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={
                view === item.id ||
                (["study", "query", "results", "analysis", "resources"].includes(view) && item.id === "studies")
                  ? "active"
                  : ""
              }
              onClick={() => navigate({ view: item.id })}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="portal-utilities" aria-label="工作台">
          <button
            className={view === "data" ? "active" : ""}
            onClick={() => navigate({ view: "data" })}
            title="数据管理"
          >
            Data
          </button>
          <button
            className={view === "jobs" ? "active" : ""}
            onClick={() => navigate({ view: "jobs" })}
            title="任务结果"
          >
            Runs{activeJobs > 0 && <b>{activeJobs}</b>}
          </button>
          <a className="api-link" href={API_BASE + "/docs"} target="_blank" rel="noreferrer">API</a>
        </div>
      </header>
      <div className="service-strip">
        <div>
          <StatusDot ok={online} />
          <strong>{online ? "本地服务在线" : "Python 服务未连接"}</strong>
          <span>{online ? "SQLite 实时查询" : API_BASE}</span>
        </div>
        <div>
          <span>
            <b>{catalog?.matrices.length ?? 0}</b> 个矩阵已入库
          </span>
          <span>
            <b>{catalog?.datasets.length ?? 20}</b> 个论文研究
          </span>
          <span>
            <b>{catalog ? Object.values(catalog.methods).flat().length : 23}</b> 个方法
          </span>
        </div>
      </div>
    </>
  );
}

function StudyBrowser({
  catalog,
  selectedDataset,
  setSelectedDataset,
  navigate,
  onExample,
}: {
  catalog: Catalog | null;
  selectedDataset: string;
  setSelectedDataset: (dataset: string) => void;
  navigate: (target: NavTarget) => void;
  onExample: () => void;
}) {
  const openStudy = (dataset: string) => navigate({ view: "study", study: dataset });
  const openBenchmark = (dataset: Dataset) =>
    navigate({ view: "benchmarks", study: dataset.id, task: dataset.task });
  const [task, setTask] = useState<"all" | Task>("all");
  const [search, setSearch] = useState("");
  const [selectedCancers, setSelectedCancers] = useState<string[]>([]);
  const cancers = useMemo(() => {
    const values = new Set((catalog?.datasets ?? []).map(cancerCode));
    return Array.from(values).sort((a, b) => a.localeCompare(b));
  }, [catalog]);
  const datasets = useMemo(
    () =>
      (catalog?.datasets ?? []).filter(
        (dataset) =>
          (task === "all" || dataset.task === task) &&
          (!selectedCancers.length || selectedCancers.includes(cancerCode(dataset))) &&
          (dataset.id.toLowerCase().includes(search.toLowerCase()) ||
            dataset.name.toLowerCase().includes(search.toLowerCase()) ||
            cancerCode(dataset).toLowerCase().includes(search.toLowerCase())),
      ),
    [catalog, task, search, selectedCancers],
  );
  const selected =
    catalog?.datasets.find((dataset) => dataset.id === selectedDataset) ??
    catalog?.datasets[0];
  const selectedMatrices =
    catalog?.matrices.filter((matrix) => matrix.dataset === selected?.id) ?? [];
  const indexedSamples = Math.max(
    0,
    ...selectedMatrices.map((matrix) => matrix.sample_count),
  );
  const counts = {
    all: catalog?.datasets.length ?? 0,
    classification:
      catalog?.datasets.filter((item) => item.task === "classification").length ?? 0,
    clustering:
      catalog?.datasets.filter((item) => item.task === "clustering").length ?? 0,
    imputation:
      catalog?.datasets.filter((item) => item.task === "imputation").length ?? 0,
  };
  const maxSamples = Math.max(
    1,
    ...(catalog?.datasets ?? []).map((item) => item.published_samples ?? 0),
  );
  const maxTaskCount = Math.max(1, counts.classification, counts.clustering, counts.imputation);
  const largestCohorts = useMemo(
    () =>
      [...(catalog?.datasets ?? [])]
        .sort((a, b) => (b.published_samples ?? 0) - (a.published_samples ?? 0))
        .slice(0, 4),
    [catalog],
  );
  const toggleCancer = (cancer: string) => {
    setSelectedCancers((current) =>
      current.includes(cancer)
        ? current.filter((item) => item !== cancer)
        : [...current, cancer],
    );
  };

  return (
    <div className="portal-page">
      <section className="study-heading">
        <div>
          <span className="section-kicker">MLOMICS BENCHMARK PORTAL · STUDIES</span>
          <h1>Browse cohorts by cancer type</h1>
          <p>
            以癌种为入口查看论文定义的 20 个 benchmark studies，比较可用组学、特征尺度、标签和队列规模，再进入探索、实验或下载。
          </p>
        </div>
        <div className="study-total">
          <strong>{catalog?.datasets.length ?? 20}</strong>
          <span>studies</span>
          <small>
            {catalog?.datasets.reduce(
              (sum, item) => sum + (item.published_samples ?? 0),
              0,
            ).toLocaleString() ?? "—"}{" "}
            published samples
          </small>
        </div>
      </section>

      <section className="collection-overview" aria-label="MLOmics collection overview">
        <div className="overview-copy">
          <span>COLLECTION STRUCTURE</span>
          <strong>同一套 Study，连接生物探索与深度学习评测</strong>
          <p>生物用户从癌种进入；DL 用户可带着所选 study 直接跳到 Benchmark。</p>
        </div>
        <div className="task-distribution">
          {(["classification", "clustering", "imputation"] as Task[]).map((item) => (
            <button key={item} onClick={() => setTask(item)} title={`只看 ${item} 研究`}>
              <span>{item}</span>
              <i><b style={{ width: ((counts[item] / maxTaskCount) * 100) + "%" }} /></i>
              <strong>{counts[item]}</strong>
            </button>
          ))}
        </div>
        <div className="cohort-scale">
          {largestCohorts.map((item) => {
            const samples = item.published_samples ?? 0;
            return (
              <button key={item.id} onClick={() => openStudy(item.id)} title={`打开 ${item.id} 概览`}>
                <span>{item.id}</span>
                <i><b style={{ width: Math.max(6, (samples / maxSamples) * 100) + "%" }} /></i>
                <strong>{samples.toLocaleString()}</strong>
              </button>
            );
          })}
        </div>
      </section>

      <div className="study-layout">
        <aside className="study-filters">
          <h2>任务</h2>
          {(
            [
              ["all", "全部研究"],
              ["classification", "Classification"],
              ["clustering", "Clustering"],
              ["imputation", "Imputation"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className={task === id ? "active" : ""}
              onClick={() => setTask(id)}
            >
              <span>{label}</span>
              <b>{counts[id]}</b>
            </button>
          ))}
          <div className="cancer-filter-heading">
            <h2>癌种 / 队列</h2>
            {selectedCancers.length > 0 && (
              <button onClick={() => setSelectedCancers([])}>清除</button>
            )}
          </div>
          <div className="cancer-filter-list">
            {cancers.map((cancer) => (
              <label key={cancer} className={selectedCancers.includes(cancer) ? "selected" : ""}>
                <input
                  type="checkbox"
                  checked={selectedCancers.includes(cancer)}
                  onChange={() => toggleCancer(cancer)}
                />
                <span>{cancer}</span>
                <b>{catalog?.datasets.filter((item) => cancerCode(item) === cancer).length ?? 0}</b>
              </label>
            ))}
          </div>
          <div className="filter-note">
            <strong>数据来源</strong>
            <span>AIBIC / MLOmics</span>
            <small>同一 Study 可从 Studies 探索，也可在 Benchmark 中复现实验。</small>
          </div>
        </aside>

        <main className="study-list-panel">
          <div className="study-search">
            <label>
              <span>⌕</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="搜索 study、癌种或队列名称…"
                aria-label="搜索研究"
              />
            </label>
            <span>{datasets.length} 项匹配</span>
          </div>
          <div className="study-table-head">
            <span>研究</span>
            <span>癌种</span>
            <span>任务</span>
            <span>样本</span>
            <span>组学 / 尺度</span>
            <span>标签简述</span>
            <span>临床</span>
            <span>操作</span>
          </div>
          <div className="study-rows" role="list">
            {datasets.map((dataset) => {
              const matrices =
                catalog?.matrices.filter(
                  (matrix) => matrix.dataset === dataset.id,
                ) ?? [];
              const isSelected = dataset.id === selectedDataset;
              const label = labelSummary(dataset);
              const clinical = clinicalSummary(dataset);
              return (
                <div
                  key={dataset.id}
                  role="listitem"
                  className={isSelected ? "study-row selected" : "study-row"}
                >
                  <button
                    className="study-name"
                    onClick={() => setSelectedDataset(dataset.id)}
                    aria-pressed={isSelected}
                  >
                    <i className={isSelected ? "radio checked" : "radio"} />
                    <span>
                      <strong>{dataset.id}</strong>
                      <small>{dataset.name}</small>
                    </span>
                  </button>
                  <span className="cancer-code">
                    <strong>{cancerCode(dataset)}</strong>
                    {dataset.cancer_name && <small>{dataset.cancer_name}</small>}
                  </span>
                  <span>
                    <b className={"task-badge " + taskClass(dataset.task)}>
                      {dataset.task}
                    </b>
                  </span>
                  <span className="sample-count">
                    {(dataset.published_samples ?? 0).toLocaleString()}
                  </span>
                  <span className="study-coverage">
                    <strong>
                      {dataset.omics.map((modality) => (
                        <i key={modality} style={{ background: modalityColors[modality] }} title={modality} />
                      ))}
                      {dataset.omics.join(" · ")}
                    </strong>
                    <small>{dataset.versions.join(" / ")}</small>
                    <b className={matrices.length ? "indexed" : ""}>
                      {matrices.length ? matrices.length + " local" : "download"}
                    </b>
                  </span>
                  <span className="study-label" title={label.hint}>
                    {label.text}
                  </span>
                  <span
                    className={clinical.available ? "study-clinical" : "study-clinical none"}
                    title={clinical.hint}
                  >
                    {clinical.text}
                  </span>
                  <span className="study-row-actions">
                    <button className="primary" onClick={() => openStudy(dataset.id)}>
                      Overview
                    </button>
                    <button onClick={() => openBenchmark(dataset)}>Benchmark</button>
                  </span>
                </div>
              );
            })}
          </div>
        </main>

        <aside className="study-inspector">
          <span className="inspector-label">SELECTED STUDY</span>
          <div className={"study-task-mark " + taskClass(selected?.task ?? "classification")}>
            {selected?.task === "classification"
              ? "C"
              : selected?.task === "clustering"
                ? "U"
                : "I"}
          </div>
          <h2>{selected?.id}</h2>
          <p>{selected?.name}</p>
          <dl>
            <div>
              <dt>癌种</dt>
              <dd>{selected ? cancerCode(selected) : "—"}</dd>
            </div>
            <div>
              <dt>论文样本</dt>
              <dd>{selected?.published_samples?.toLocaleString() ?? "—"}</dd>
            </div>
            <div>
              <dt>已索引样本</dt>
              <dd>{indexedSamples || "—"}</dd>
            </div>
            <div>
              <dt>数据版本</dt>
              <dd>{selected?.versions.join(" / ")}</dd>
            </div>
            <div>
              <dt>标签简述</dt>
              <dd>{selected ? labelSummary(selected).text : "—"}</dd>
            </div>
            <div>
              <dt>临床</dt>
              <dd>
                {selected?.clinical?.records
                  ? `${selected.clinical.records.toLocaleString()} 条 · ${selected.clinical.fields.join(" / ")}`
                  : selected?.annotation === "survival"
                    ? "生存记录"
                    : "官方临床表未覆盖"}
              </dd>
            </div>
          </dl>
          <div className="omics-status">
            {catalog?.omics.map((modality) => (
              <span
                key={modality}
                className={
                  selectedMatrices.some(
                    (matrix) => matrix.modality === modality,
                  )
                    ? "available"
                    : ""
                }
              >
                <i style={{ background: modalityColors[modality] }} />
                {modality}
              </span>
            ))}
          </div>
          <button className="primary wide" onClick={() => selected && openStudy(selected.id)}>
            Study overview
          </button>
          <div className="inspector-links">
            <button onClick={() => navigate({ view: "query", study: selected?.id })}>Explore</button>
            <button onClick={() => selected && openBenchmark(selected)}>Run benchmark</button>
            <button onClick={() => navigate({ view: "download" })}>Download</button>
          </div>
          {!selectedMatrices.length && (
            <div className="inspector-warning">
              该研究尚未入库。可以先查看元数据，但运行特征查询前需要在数据管理中导入矩阵。
            </div>
          )}
        </aside>
      </div>

      <div className="study-actionbar">
        <div>
          <span>当前选择</span>
          <strong>{selected?.id}</strong>
          <small>{selected?.name}</small>
        </div>
        <div>
          <button className="secondary" onClick={() => selected && openStudy(selected.id)}>
            View cohort
          </button>
          <span>或</span>
          <button className="primary" onClick={() => selected && openBenchmark(selected)}>
            Run benchmark →
          </button>
        </div>
      </div>

      <section className="examples-strip">
        <div>
          <span className="section-kicker">QUICK START</span>
          <h2>示例查询</h2>
        </div>
        <button onClick={onExample}>
          <strong>Explore PIK3CA in GS-BRCA</strong>
          <span>从 study 进入轻量多组学探索</span>
          <b>→</b>
        </button>
        <button onClick={() => navigate({ view: "download" })}>
          <strong>Build a download cart</strong>
          <span>按 Study · Scale · Omics 选择文件</span>
          <b>→</b>
        </button>
      </section>
    </div>
  );
}

function StudyOverview({
  catalog,
  selectedDataset,
  navigate,
}: {
  catalog: Catalog | null;
  selectedDataset: string;
  navigate: (target: NavTarget) => void;
}) {
  const study = catalog?.datasets.find((item) => item.id === selectedDataset);
  const matrices =
    catalog?.matrices.filter((item) => item.dataset === selectedDataset) ?? [];
  const methods = study ? catalog?.methods[study.task] ?? [] : [];
  const [annotationState, setAnnotationState] = useState<{
    study: string;
    data: AnnotationSummary | null;
    error: string;
  } | null>(null);
  const studyId = study?.id;
  const annotationVersion = study?.versions.includes("Top") ? "Top" : study?.versions[0];

  useEffect(() => {
    if (!studyId || !annotationVersion) return;
    let cancelled = false;
    void api<AnnotationSummary>(
      "/api/studies/" + encodeURIComponent(studyId) + "/annotations?version=" + encodeURIComponent(annotationVersion),
    )
      .then((data) => !cancelled && setAnnotationState({ study: studyId, data, error: "" }))
      .catch((error) =>
        !cancelled &&
        setAnnotationState({
          study: studyId,
          data: null,
          error: error instanceof Error ? error.message : "无法读取标注",
        }),
      );
    return () => {
      cancelled = true;
    };
  }, [studyId, annotationVersion]);

  // Ignore a payload that belongs to a study the user has already navigated away from.
  const current = annotationState?.study === studyId ? annotationState : null;
  const annotation = current?.data ?? null;
  const annotationError = current?.error ?? "";

  return (
    <div className="portal-page">
      <div className="breadcrumb">
        <button onClick={() => navigate({ view: "studies" })}>Studies</button>
        <span>/</span>
        <strong>{study?.id}</strong>
      </div>
      <section className="study-overview-hero">
        <div className={"study-task-mark large " + taskClass(study?.task ?? "classification")}>
          {study?.task === "classification"
            ? "C"
            : study?.task === "clustering"
              ? "U"
              : "I"}
        </div>
        <div>
          <span>{taskLabels[study?.task ?? "classification"]}</span>
          <h1>{study?.id}</h1>
          <p>{study?.name}</p>
        </div>
        <div className="overview-actions">
          <button className="secondary" onClick={() => navigate({ view: "download" })}>
            Download data
          </button>
          <button
            className="primary"
            onClick={() => study && navigate({ view: "benchmarks", study: study.id, task: study.task })}
          >
            Run benchmark →
          </button>
        </div>
      </section>
      <div className="overview-stats">
        <article>
          <span>论文样本</span>
          <strong>{study?.published_samples?.toLocaleString() ?? "—"}</strong>
          <small>论文数据说明中的队列规模</small>
        </article>
        <article>
          <span>已入库矩阵</span>
          <strong>{matrices.length}</strong>
          <small>当前可直接数据库检索</small>
        </article>
        <article>
          <span>癌种</span>
          <strong>{study ? cancerCode(study) : "—"}</strong>
          <small>按癌种连接相关 benchmark studies</small>
        </article>
        <article>
          <span>组学类型</span>
          <strong>{study?.omics.length ?? 0}</strong>
          <small>mRNA · miRNA · CNV · Methy</small>
        </article>
      </div>
      <section className="content-card">
        <div className="card-heading">
          <div>
            <span>DATA AVAILABILITY · OMICS × SCALE</span>
            <h2>数据可用性矩阵</h2>
          </div>
          <p>数字为已入库矩阵的 samples × features；未入库项目仍可在 Download 获取。</p>
        </div>
        <div className="availability-matrix table-scroll">
          <table>
            <thead>
              <tr><th>Scale \ Omics</th>{study?.omics.map((item) => <th key={item}><i style={{ background: modalityColors[item] }} />{item}</th>)}</tr>
            </thead>
            <tbody>
              {study?.versions.map((matrixVersion) => (
                <tr key={matrixVersion}>
                  <th>{matrixVersion}</th>
                  {study.omics.map((modality) => {
                    const matrix = matrices.find((item) => item.version === matrixVersion && item.modality === modality);
                    return (
                      <td key={modality} className={matrix ? "ready" : "available"}>
                        <strong>{matrix ? `${matrix.sample_count.toLocaleString()} × ${matrix.feature_count.toLocaleString()}` : "Available"}</strong>
                        <small>{matrix ? "Indexed locally" : "Download CSV"}</small>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="study-evidence-grid">
        <section className="content-card evidence-card label-card">
          <span className="section-kicker">LABELS</span>
          <h2>
            {annotation?.type === "labels"
              ? `${annotation.classes?.length ?? 0} 个类别 · ${annotation.total?.toLocaleString()} 个样本`
              : study?.task === "clustering"
                ? "无预设亚型标签"
                : "按缺失率生成的评测掩码"}
          </h2>
          {annotation?.type === "labels" && annotation.classes?.length ? (
            <>
              <ul className="class-distribution">
                {annotation.classes.map((item) => (
                  <li key={item.label} title={item.name ?? undefined}>
                    <span>
                      {/* Only subtype studies reach this card without resolved names. */}
                      <strong>{item.code ?? `Subtype ${item.label}`}</strong>
                      {item.name && <small>{item.name}</small>}
                    </span>
                    <i>
                      <b
                        style={{
                          width:
                            Math.max(
                              2,
                              (item.count /
                                Math.max(...(annotation.classes ?? []).map((entry) => entry.count))) * 100,
                            ) + "%",
                        }}
                      />
                    </i>
                    <strong>{item.count.toLocaleString()}</strong>
                    <small>{(item.share * 100).toFixed(1)}%</small>
                  </li>
                ))}
              </ul>
              <p className="chart-caption">
                {annotation.named
                  ? `各癌种样本量，由官方标签文件 ${annotation.column} 列与 Auxiliary_Resource 临床表按样本号关联还原（${annotation.total?.toLocaleString()} 个样本全部匹配）。`
                  : `各亚型样本量，读自官方标签文件 ${annotation.column} 列（${annotation.version} 版本）。论文按 ${study?.cancer} 的分子分型划分，但未发布类别编号到分型名称（如 PAM50）的对照表，因此这里保留原始编号。`}
              </p>
            </>
          ) : (
            <p>
              {annotationError ||
                annotation?.reason ||
                (annotation?.type === "survival"
                  ? "该任务不提供预设亚型标签，聚类结果用 SIL 与生存差异评估。"
                  : "正在读取标签文件…")}
            </p>
          )}
          <button className="text-button" onClick={() => navigate({ view: "query", study: study?.id })}>
            {annotation?.type === "labels" ? "Explore labels and samples →" : "Explore samples →"}
          </button>
        </section>
        <section className="content-card evidence-card">
          <span className="section-kicker">CLINICAL INFORMATION</span>
          <h2>
            {annotation?.type === "survival"
              ? `${annotation.total?.toLocaleString()} 条生存记录`
              : study?.clinical?.records
                ? `${study.clinical.records.toLocaleString()} 条临床记录`
                : "官方临床表未覆盖该癌种"}
          </h2>
          {annotation?.type === "survival" ? (
            <>
              <dl className="clinical-stats">
                <div>
                  <dt>事件</dt>
                  <dd>{annotation.events?.toLocaleString() ?? "—"}</dd>
                </div>
                <div>
                  <dt>删失</dt>
                  <dd>{annotation.censored?.toLocaleString() ?? "—"}</dd>
                </div>
                <div>
                  <dt>随访中位数</dt>
                  <dd>{annotation.followUp ? annotation.followUp.median.toLocaleString() : "—"}</dd>
                </div>
                <div>
                  <dt>随访范围</dt>
                  <dd>
                    {annotation.followUp
                      ? `${annotation.followUp.min.toLocaleString()} – ${annotation.followUp.max.toLocaleString()}`
                      : "—"}
                  </dd>
                </div>
              </dl>
              <p className="chart-caption">
                字段：{annotation.fields?.join(" · ") || "—"}。数值单位以官方 survival 文件为准。
              </p>
            </>
          ) : study?.clinical?.records ? (
            <>
              <div className="clinical-fields">
                {study.clinical.fields.map((field) => (
                  <b key={field}>{field}</b>
                ))}
              </div>
              <p className="chart-caption">
                来自官方 Auxiliary_Resource 的 {study.cancer} 临床注释记录。逐样本字段可在知识库中按样本号检索。
              </p>
            </>
          ) : (
            <p>
              官方临床注释表按癌种发布，当前队列（{study?.cancer}）没有对应记录；界面不会为缺失字段生成推测值。
            </p>
          )}
          <button className="text-button" onClick={() => navigate({ view: "resources" })}>
            View clinical resources →
          </button>
        </section>
        <section className="content-card evidence-card quick-explore-card">
          <span className="section-kicker">LIGHT EXPLORATION</span>
          <h2>在当前癌症队列上做快速生物分析</h2>
          <p>从特征热图、火山图、单基因 Kaplan–Meier 和富集分析开始，不必先配置完整 benchmark。</p>
          <div className="explore-actions">
            <button className="primary" onClick={() => navigate({ view: "analysis" })}>
              Open analysis tools
            </button>
            <button onClick={() => navigate({ view: "query", study: study?.id })}>Feature explorer</button>
          </div>
        </section>
      </div>
      <div className="two-column">
        <section className="content-card">
          <div className="card-heading">
            <div>
              <span>BENCHMARK METHODS · {catalog?.metrics[study?.task ?? "classification"].join(" · ")}</span>
              <h2>{methods.length} 个适用方法</h2>
            </div>
          </div>
          <div className="compact-methods">
            {methods.map((method) => (
              <span key={method.id}>
                <strong>{method.id}</strong>
                <small>{method.family} · {method.runtime}</small>
              </span>
            ))}
          </div>
          <button
            className="text-button"
            onClick={() => study && navigate({ view: "benchmarks", study: study.id, task: study.task })}
          >
            Compare methods for this study →
          </button>
        </section>
        <section className="content-card study-source-card">
          <div className="card-heading">
            <div>
              <span>PROVENANCE</span>
              <h2>来源与运行方式</h2>
            </div>
          </div>
          <p>
            数据文件来自论文作者发布的 AIBIC/MLOmics 数据集；官方算法来自
            Cancer-Multi-Omics-Benchmark。查询读取本地 SQLite，模型训练读取保留的原始矩阵。
          </p>
          <a
            href="https://github.com/chenzRG/Cancer-Multi-Omics-Benchmark"
            target="_blank"
            rel="noreferrer"
          >
            查看官方仓库 ↗
          </a>
        </section>
      </div>
    </div>
  );
}

function FeatureSelector({
  dataset,
  version,
  modality,
  features,
  setFeatures,
}: {
  dataset: string;
  version: string;
  modality: string;
  features: string[];
  setFeatures: (features: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  useEffect(() => {
    if (!draft.trim()) {
      return;
    }
    const timer = window.setTimeout(() => {
      void api<{ features: string[] }>(
        "/api/features/search?dataset=" +
          encodeURIComponent(dataset) +
          "&version=" +
          encodeURIComponent(version) +
          "&modality=" +
          encodeURIComponent(modality) +
          "&q=" +
          encodeURIComponent(draft),
      )
        .then((payload) => setSuggestions(payload.features))
        .catch(() => setSuggestions([]));
    }, 160);
    return () => window.clearTimeout(timer);
  }, [dataset, version, modality, draft]);

  const add = (feature: string) => {
    const clean = feature.trim();
    if (clean && !features.includes(clean) && features.length < 20) {
      setFeatures([...features, clean]);
    }
    setDraft("");
    setSuggestions([]);
  };

  return (
    <div className="feature-selector">
      <div className="feature-input">
        {features.map((feature) => (
          <button
            key={feature}
            onClick={() =>
              setFeatures(features.filter((item) => item !== feature))
            }
          >
            {feature}<span>×</span>
          </button>
        ))}
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add(draft);
            }
          }}
          placeholder={features.length ? "继续添加…" : "输入基因或特征名…"}
          aria-label="查询特征"
        />
      </div>
      {draft && suggestions.length > 0 && (
        <div className="suggestion-list">
          {suggestions.map((suggestion) => (
            <button key={suggestion} onClick={() => add(suggestion)}>
              <strong>{suggestion}</strong>
              <span>数据库索引命中</span>
            </button>
          ))}
        </div>
      )}
      <small>支持最多 20 个特征；输入后按 Enter。建议先从当前组学索引选择。</small>
    </div>
  );
}

function QueryBuilder({
  catalog,
  selectedDataset,
  setSelectedDataset,
  version,
  setVersion,
  modalities,
  setModalities,
  features,
  setFeatures,
  navigate,
  setResult,
}: {
  catalog: Catalog | null;
  selectedDataset: string;
  setSelectedDataset: (dataset: string) => void;
  version: string;
  setVersion: (version: string) => void;
  modalities: string[];
  setModalities: (modalities: string[]) => void;
  features: string[];
  setFeatures: (features: string[]) => void;
  navigate: (target: NavTarget) => void;
  setResult: (result: QueryResult) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const study = catalog?.datasets.find((item) => item.id === selectedDataset);
  const effectiveVersion = study?.versions.includes(version)
    ? version
    : study?.versions[0] ?? version;
  const matrixFor = (modality: string) =>
    catalog?.matrices.find(
      (matrix) =>
        matrix.dataset === selectedDataset &&
        matrix.version === effectiveVersion &&
        matrix.modality === modality,
    );
  const ready = modalities.length > 0 && modalities.every(matrixFor);
  const primaryModality = modalities[0] ?? "mRNA";

  const run = async () => {
    setLoading(true);
    setMessage("");
    try {
      const payload = await api<QueryResult>("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataset: selectedDataset,
          version: effectiveVersion,
          modalities,
          features,
        }),
      });
      setResult(payload);
      navigate({ view: "results", study: selectedDataset });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "查询失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="portal-page query-page">
      <div className="breadcrumb">
        <button onClick={() => navigate({ view: "studies" })}>研究数据</button>
        <span>/</span>
        <strong>配置查询</strong>
      </div>
      <PageTitle
        eyebrow="MULTI-OMICS QUERY"
        title="配置多组学特征查询"
        detail="按照研究、数据版本、组学矩阵和特征四步完成查询；结果直接读取本地 SQLite。"
      />

      <div className="query-layout">
        <main className="query-form-card">
          <section className="query-step">
            <span className="step-number">1</span>
            <div className="step-body">
              <div className="step-heading">
                <div>
                  <h2>选择研究和版本</h2>
                  <p>对应 cBioPortal 的 Study 与 Sample Set。</p>
                </div>
                <b>REQUIRED</b>
              </div>
              <div className="field-grid">
                <label>
                  <span>研究数据集</span>
                  <select
                    value={selectedDataset}
                    onChange={(event) => setSelectedDataset(event.target.value)}
                  >
                    {catalog?.datasets.map((dataset) => (
                      <option key={dataset.id} value={dataset.id}>
                        {dataset.id} · {dataset.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>特征版本</span>
                  <select
                    value={effectiveVersion}
                    onChange={(event) => setVersion(event.target.value)}
                  >
                    {(catalog?.versions ?? []).map((item) => (
                      <option key={item} value={item} disabled={!study?.versions.includes(item)}>
                        {item}
                        {study?.versions.includes(item) ? "" : "（该 study 未发布）"}
                      </option>
                    ))}
                  </select>
                  {study && study.versions.length < (catalog?.versions.length ?? 3) && (
                    <small className="field-hint">
                      官方只为 {study.id} 发布了 {study.versions.join(" / ")} 尺度。
                    </small>
                  )}
                </label>
              </div>
              <div className="selected-study-line">
                <b className={"task-badge " + taskClass(study?.task ?? "classification")}>
                  {taskLabels[study?.task ?? "classification"]}
                </b>
                <strong>{selectedDataset}</strong>
                <span>{study?.published_samples?.toLocaleString()} published samples</span>
              </div>
            </div>
          </section>

          <section className="query-step">
            <span className="step-number">2</span>
            <div className="step-body">
              <div className="step-heading">
                <div>
                  <h2>选择组学数据类型</h2>
                  <p>可组合查询多个已入库矩阵。</p>
                </div>
                <b>1–4 TYPES</b>
              </div>
              <div className="omics-picker">
                {catalog?.omics.map((modality) => {
                  const matrix = matrixFor(modality);
                  const checked = modalities.includes(modality);
                  return (
                    <label
                      key={modality}
                      className={
                        checked
                          ? matrix
                            ? "checked ready"
                            : "checked missing"
                          : matrix
                            ? "ready"
                            : "missing"
                      }
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setModalities(
                            checked
                              ? modalities.filter((item) => item !== modality)
                              : [...modalities, modality],
                          )
                        }
                      />
                      <i style={{ background: modalityColors[modality] }} />
                      <span>
                        <strong>{modality}</strong>
                        <small>
                          {matrix
                            ? matrix.feature_count.toLocaleString() +
                              " features · indexed"
                            : "尚未写入数据库"}
                        </small>
                      </span>
                      <b>{matrix ? "可查询" : "需入库"}</b>
                    </label>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="query-step">
            <span className="step-number">3</span>
            <div className="step-body">
              <div className="step-heading">
                <div>
                  <h2>输入基因或组学特征</h2>
                  <p>使用本地索引自动补全，不请求远程 CSV。</p>
                </div>
                <b>MAX 20</b>
              </div>
              <FeatureSelector
                dataset={selectedDataset}
                version={effectiveVersion}
                modality={primaryModality}
                features={features}
                setFeatures={setFeatures}
              />
            </div>
          </section>

          <section className="query-submit">
            <div>
              <strong>查询摘要</strong>
              <span>
                {selectedDataset} / {effectiveVersion} ·{" "}
                {modalities.join(" + ") || "未选择组学"} · {features.length} 个特征
              </span>
            </div>
            <button
              className="primary large-button"
              disabled={!ready || !features.length || loading}
              onClick={run}
            >
              {loading ? "正在查询数据库…" : "运行查询 →"}
            </button>
          </section>
          {message && <div className="query-error">{message}</div>}
          {!ready && modalities.length > 0 && (
            <div className="query-warning">
              <span>!</span>
              <div>
                <strong>选中的矩阵尚未全部入库</strong>
                <p>查询不会回退到远程 CSV。请先将缺少的数据写入本地数据库。</p>
              </div>
              <button onClick={() => navigate({ view: "data" })}>前往数据管理</button>
            </div>
          )}
        </main>

        <aside className="query-sidebar">
          <section>
            <span className="section-kicker">CURRENT STUDY</span>
            <h2>{selectedDataset}</h2>
            <p>{study?.name}</p>
            <dl>
              <div>
                <dt>任务</dt>
                <dd>{taskLabels[study?.task ?? "classification"]}</dd>
              </div>
              <div>
                <dt>版本</dt>
                <dd>{effectiveVersion}</dd>
              </div>
              <div>
                <dt>已入库</dt>
                <dd>
                  {catalog?.matrices.filter(
                    (matrix) => matrix.dataset === selectedDataset,
                  ).length ?? 0}{" "}
                  matrices
                </dd>
              </div>
            </dl>
          </section>
          <section className="query-help">
            <h3>查询如何工作？</h3>
            <ol>
              <li><b>1</b><span>首次从论文数据源下载矩阵</span></li>
              <li><b>2</b><span>特征按矩阵写入 SQLite 索引</span></li>
              <li><b>3</b><span>查询返回真实样本值与注释</span></li>
            </ol>
          </section>
          <section className="quick-example">
            <span>已验证示例</span>
            <strong>GS-BRCA / mRNA / PIK3CA</strong>
            <small>671 个 TCGA 样本</small>
          </section>
        </aside>
      </div>
    </div>
  );
}

function flattenRows(result: QueryResult): FlatRow[] {
  return result.matrices.flatMap((matrix) =>
    matrix.rows.map((row) => ({
      ...row,
      modality: matrix.modality,
      sampleIds: matrix.sampleIds,
      sourceUrl: matrix.sourceUrl,
    })),
  );
}

function histogram(values: Array<number | null>, binCount = 12) {
  const valid = values.filter(
    (value): value is number => value !== null && Number.isFinite(value),
  );
  if (!valid.length) return [];
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const width = max === min ? 1 : (max - min) / binCount;
  const bins = Array.from({ length: binCount }, (_, index) => ({
    from: min + width * index,
    to: min + width * (index + 1),
    count: 0,
  }));
  valid.forEach((value) => {
    const index = Math.min(binCount - 1, Math.floor((value - min) / width));
    bins[index].count += 1;
  });
  return bins;
}

function correlation(a: Array<number | null>, b: Array<number | null>) {
  const pairs = a
    .map((value, index) => [value, b[index]] as const)
    .filter(
      (pair): pair is readonly [number, number] =>
        pair[0] !== null &&
        pair[1] !== null &&
        Number.isFinite(pair[0]) &&
        Number.isFinite(pair[1]),
    );
  if (pairs.length < 2) return { value: null, pairs: [] as Array<readonly [number, number]> };
  const meanA = pairs.reduce((sum, pair) => sum + pair[0], 0) / pairs.length;
  const meanB = pairs.reduce((sum, pair) => sum + pair[1], 0) / pairs.length;
  const numerator = pairs.reduce(
    (sum, pair) => sum + (pair[0] - meanA) * (pair[1] - meanB),
    0,
  );
  const denominator = Math.sqrt(
    pairs.reduce((sum, pair) => sum + Math.pow(pair[0] - meanA, 2), 0) *
      pairs.reduce((sum, pair) => sum + Math.pow(pair[1] - meanB, 2), 0),
  );
  return {
    value: denominator ? numerator / denominator : null,
    pairs,
  };
}

function downloadResult(result: QueryResult) {
  const rows = flattenRows(result);
  const sampleIds = result.matrices[0]?.sampleIds ?? [];
  const escape = (value: string | number | null) => {
    const text = value === null ? "" : String(value);
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const csv = [
    ["sample_id", ...rows.map((row) => row.modality + ":" + row.feature)]
      .map(escape)
      .join(","),
    ...sampleIds.map((sample, index) =>
      [sample, ...rows.map((row) => row.values[index] ?? null)]
        .map(escape)
        .join(","),
    ),
  ].join("\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = result.dataset + "-" + result.version + "-query.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

function ResultWorkspace({
  result,
  navigate,
}: {
  result: QueryResult;
  navigate: (target: NavTarget) => void;
}) {
  const [tab, setTab] = useState<ResultTab>("heatmap");
  const [sort, setSort] = useState<"original" | "sample" | "value">("original");
  const rows = flattenRows(result);
  const baseSamples = result.matrices[0]?.sampleIds ?? [];
  const indices = baseSamples.map((_, index) => index);
  if (sort === "sample") {
    indices.sort((a, b) => baseSamples[a].localeCompare(baseSamples[b]));
  }
  if (sort === "value" && rows[0]) {
    indices.sort(
      (a, b) => (rows[0].values[b] ?? -Infinity) - (rows[0].values[a] ?? -Infinity),
    );
  }
  const visibleIndices = indices.slice(0, 96);
  const missing = result.matrices.flatMap((matrix) => matrix.missing);
  const highDeviation = rows.reduce(
    (count, row) =>
      count +
      row.values.filter(
        (value) => value !== null && Number.isFinite(value) && Math.abs(value) >= 1,
      ).length,
    0,
  );
  const totalValues = rows.reduce((count, row) => count + row.values.length, 0);
  const pairCorrelation =
    rows.length >= 2 ? correlation(rows[0].values, rows[1].values) : null;

  const resultTabs: Array<{ id: ResultTab; label: string }> = [
    { id: "heatmap", label: "多组学热图" },
    { id: "summary", label: "特征概览" },
    { id: "distribution", label: "分布" },
    { id: "correlation", label: "相关性" },
    { id: "samples", label: "样本数据" },
    { id: "clinical", label: "临床 / 标签" },
    { id: "download", label: "下载" },
  ];

  return (
    <div className="results-page">
      <section className="result-query-header">
        <button className="modify-query" onClick={() => navigate({ view: "query" })}>
          修改查询
        </button>
        <div>
          <h1>
            {result.dataset}
            <span>{result.version}</span>
          </h1>
          <p>
            {baseSamples.length.toLocaleString()} samples ·{" "}
            {rows.map((row) => row.feature).join(", ")}
          </p>
        </div>
        <div className="result-callout">
          <strong>{rows.length}</strong>
          <span>命中特征</span>
          <small>
            {totalValues
              ? Math.round((highDeviation / totalValues) * 100)
              : 0}
            % values |z| ≥ 1
          </small>
        </div>
      </section>
      <nav className="result-tabs" aria-label="查询结果">
        {resultTabs.map((item) => (
          <button
            key={item.id}
            className={tab === item.id ? "active" : ""}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <main className="result-content">
        {tab === "heatmap" && (
          <>
            <div className="result-toolbar">
              <label>
                <span>样本排序</span>
                <select
                  value={sort}
                  onChange={(event) =>
                    setSort(event.target.value as "original" | "sample" | "value")
                  }
                >
                  <option value="original">原始顺序</option>
                  <option value="sample">样本 ID</option>
                  <option value="value">按第一个特征</option>
                </select>
              </label>
              <span>显示前 {visibleIndices.length} / {baseSamples.length} 个样本</span>
              <button onClick={() => downloadResult(result)}>下载 CSV</button>
            </div>
            <section className="oncoprint-card">
              <div className="oncoprint-head">
                <span>FEATURE</span>
                <div
                  className="sample-ticks"
                  style={{ "--columns": visibleIndices.length } as CSSProperties}
                >
                  {visibleIndices.map((index) => (
                    <i key={baseSamples[index]} title={baseSamples[index]} />
                  ))}
                </div>
              </div>
              {rows.map((row) => {
                const rowDeviation = row.values.filter(
                  (value) => value !== null && Math.abs(value) >= 1,
                ).length;
                return (
                  <div className="oncoprint-row" key={row.modality + row.feature}>
                    <div className="feature-label">
                      <i style={{ background: modalityColors[row.modality] }} />
                      <span>
                        <strong>{row.feature}</strong>
                        <small>{row.modality}</small>
                      </span>
                      <b>
                        {Math.round((rowDeviation / Math.max(1, row.values.length)) * 100)}%
                      </b>
                    </div>
                    <div
                      className="oncoprint-cells"
                      style={{ "--columns": visibleIndices.length } as CSSProperties}
                    >
                      {visibleIndices.map((index) => (
                        <span
                          key={baseSamples[index] + row.feature}
                          style={{ background: valueColor(row.values[index]) }}
                          title={
                            baseSamples[index] +
                            " · " +
                            row.feature +
                            ": " +
                            (row.values[index] ?? "NA")
                          }
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
              <div className="heatmap-legend">
                <strong>标准化值</strong>
                <span><i className="low" />低表达 / 负值</span>
                <span><i className="neutral" />接近 0</span>
                <span><i className="high" />高表达 / 正值</span>
                <small>颜色直接根据数据库返回数值生成。</small>
              </div>
            </section>
          </>
        )}

        {tab === "summary" && (
          <section className="result-panel">
            <div className="panel-heading">
              <div>
                <span>QUERY SUMMARY</span>
                <h2>真实特征统计</h2>
              </div>
              <p>统计值在数据首次入库时计算并保存在 SQLite。</p>
            </div>
            <div className="feature-summary-grid">
              {rows.map((row) => (
                <article key={row.modality + row.feature}>
                  <div>
                    <i style={{ background: modalityColors[row.modality] }} />
                    <span>{row.modality}</span>
                  </div>
                  <h3>{row.feature}</h3>
                  <dl>
                    <div><dt>Mean</dt><dd>{row.stats.mean?.toFixed(4) ?? "NA"}</dd></div>
                    <div><dt>Min</dt><dd>{row.stats.min?.toFixed(4) ?? "NA"}</dd></div>
                    <div><dt>Max</dt><dd>{row.stats.max?.toFixed(4) ?? "NA"}</dd></div>
                    <div><dt>Missing</dt><dd>{row.stats.missing}</dd></div>
                  </dl>
                </article>
              ))}
            </div>
            {missing.length > 0 && (
              <div className="missing-features">
                未命中特征：{missing.join(", ")}
              </div>
            )}
          </section>
        )}

        {tab === "distribution" && (
          <section className="result-panel">
            <div className="panel-heading">
              <div>
                <span>VALUE DISTRIBUTION</span>
                <h2>样本分布</h2>
              </div>
            </div>
            <div className="histogram-grid">
              {rows.map((row) => {
                const bins = histogram(row.values);
                const maxCount = Math.max(1, ...bins.map((bin) => bin.count));
                return (
                  <article key={row.modality + row.feature}>
                    <div className="chart-title">
                      <span><i style={{ background: modalityColors[row.modality] }} />{row.modality}</span>
                      <strong>{row.feature}</strong>
                    </div>
                    <div className="histogram">
                      {bins.map((bin, index) => (
                        <span
                          key={index}
                          style={{ height: (bin.count / maxCount) * 100 + "%" }}
                          title={
                            bin.from.toFixed(2) +
                            " – " +
                            bin.to.toFixed(2) +
                            ": " +
                            bin.count
                          }
                        />
                      ))}
                    </div>
                    <div className="chart-axis">
                      <span>{row.stats.min?.toFixed(2)}</span>
                      <span>{row.stats.max?.toFixed(2)}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {tab === "correlation" && (
          <section className="result-panel">
            <div className="panel-heading">
              <div>
                <span>CO-EXPRESSION</span>
                <h2>前两个特征的相关性</h2>
              </div>
            </div>
            {rows.length >= 2 && pairCorrelation ? (
              <div className="correlation-layout">
                <div className="correlation-summary">
                  <span>Pearson r</span>
                  <strong>
                    {pairCorrelation.value === null
                      ? "NA"
                      : pairCorrelation.value.toFixed(4)}
                  </strong>
                  <p>
                    {rows[0].feature} × {rows[1].feature}
                  </p>
                  <small>{pairCorrelation.pairs.length} 对有效样本</small>
                </div>
                <div className="scatter-wrap">
                  <div className="scatter-plot">
                    {(() => {
                      const points = pairCorrelation.pairs.slice(0, 220);
                      const xs = points.map((point) => point[0]);
                      const ys = points.map((point) => point[1]);
                      const minX = Math.min(...xs);
                      const maxX = Math.max(...xs);
                      const minY = Math.min(...ys);
                      const maxY = Math.max(...ys);
                      return points.map((point, index) => (
                        <i
                          key={index}
                          style={{
                            left:
                              ((point[0] - minX) / Math.max(0.0001, maxX - minX)) *
                                94 +
                              3 +
                              "%",
                            bottom:
                              ((point[1] - minY) / Math.max(0.0001, maxY - minY)) *
                                88 +
                              5 +
                              "%",
                          }}
                          title={point[0] + ", " + point[1]}
                        />
                      ));
                    })()}
                  </div>
                  <span className="x-label">{rows[0].feature}</span>
                  <span className="y-label">{rows[1].feature}</span>
                </div>
              </div>
            ) : (
              <EmptyState
                title="至少需要两个命中特征"
                detail="返回修改查询，添加第二个特征后即可计算样本级相关性。"
                action={<button className="primary" onClick={() => navigate({ view: "query" })}>修改查询</button>}
              />
            )}
          </section>
        )}

        {tab === "samples" && (
          <section className="result-panel table-panel">
            <div className="panel-heading">
              <div>
                <span>SAMPLE MATRIX</span>
                <h2>样本数值</h2>
              </div>
              <p>预览前 100 个样本；下载包含全部样本。</p>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Sample ID</th>
                    {rows.map((row) => (
                      <th key={row.modality + row.feature}>
                        <span style={{ color: modalityColors[row.modality] }}>{row.modality}</span>
                        {row.feature}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {baseSamples.slice(0, 100).map((sample, index) => (
                    <tr key={sample}>
                      <td><strong>{sample}</strong></td>
                      {rows.map((row) => (
                        <td key={row.modality + row.feature}>
                          {row.values[index] === null ? "NA" : row.values[index]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "clinical" && (
          <section className="result-panel table-panel">
            <div className="panel-heading">
              <div>
                <span>ANNOTATIONS</span>
                <h2>{result.annotations?.type === "labels" ? "分型标签" : "临床 / 生存注释"}</h2>
              </div>
              {result.annotations && (
                <a href={result.annotations.sourceUrl} target="_blank" rel="noreferrer">
                  官方源文件 ↗
                </a>
              )}
            </div>
            {result.annotations?.records.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {Object.keys(result.annotations.records[0]).map((column) => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.annotations.records.slice(0, 100).map((record, index) => (
                      <tr key={index}>
                        {Object.keys(result.annotations!.records[0]).map((column) => (
                          <td key={column}>{record[column]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="当前查询没有配套注释"
                detail="填补数据集通常不包含标签；分类数据使用分型标签，聚类数据使用生存记录。"
              />
            )}
          </section>
        )}

        {tab === "download" && (
          <section className="result-panel">
            <div className="panel-heading">
              <div>
                <span>EXPORT & PROVENANCE</span>
                <h2>下载与数据来源</h2>
              </div>
            </div>
            <div className="download-grid">
              <article>
                <span className="download-icon">CSV</span>
                <div>
                  <strong>当前查询矩阵</strong>
                  <p>包含全部样本及所有命中特征的真实数据库数值。</p>
                </div>
                <button className="primary" onClick={() => downloadResult(result)}>
                  下载
                </button>
              </article>
              {result.matrices.map((matrix) => (
                <article key={matrix.modality}>
                  <span className="download-icon source">{matrix.modality}</span>
                  <div>
                    <strong>{matrix.modality} 官方源矩阵</strong>
                    <p>用于核对本地数据库与作者发布文件。</p>
                  </div>
                  <a href={matrix.sourceUrl} target="_blank" rel="noreferrer">
                    打开源文件 ↗
                  </a>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function BenchmarkCenter({
  catalog,
  jobs,
  results,
  task,
  selectedDataset,
  navigate,
  refreshJobs,
  refreshResults,
}: {
  catalog: Catalog | null;
  jobs: Job[];
  results: BenchmarkResult[];
  task: Task;
  selectedDataset: string;
  navigate: (target: NavTarget) => void;
  refreshJobs: () => Promise<void>;
  refreshResults: () => Promise<void>;
}) {
  const taskDatasets = catalog?.datasets.filter((item) => item.task === task) ?? [];
  const selected =
    taskDatasets.find((item) => item.id === selectedDataset) ?? taskDatasets[0];
  const setSelectedDataset = (dataset: string) =>
    navigate({ view: "benchmarks", study: dataset, task, replace: true });
  const openData = () => navigate({ view: "data" });
  const openStudy = () => navigate({ view: "study", study: selected?.id });
  const [version, setVersion] = useState("Top");
  const [method, setMethod] = useState("");
  const [methodType, setMethodType] = useState<"all" | "classical" | "deep">("all");
  const [modality, setModality] = useState("mRNA");
  const [missingRate, setMissingRate] = useState(0.3);
  const [k, setK] = useState(3);
  const [message, setMessage] = useState("");
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [officialBoards, setOfficialBoards] = useState<LeaderboardPayload | null>(null);
  const [boardStudy, setBoardStudy] = useState("");
  const [boardMetric, setBoardMetric] = useState("");
  const [boardRate, setBoardRate] = useState("");
  const [bootstrapping, setBootstrapping] = useState("");
  const effectiveDataset = selected?.id ?? selectedDataset;
  const effectiveVersion = selected?.versions.includes(version)
    ? version
    : selected?.versions[0] ?? version;
  const visibleMethods = (catalog?.methods[task] ?? []).filter(
    (item) => methodType === "all" || methodGroup(item) === methodType,
  );
  const effectiveMethod =
    visibleMethods.some((item) => item.id === method)
      ? method
      : visibleMethods[0]?.id ?? "";
  const selectedMethod = catalog?.methods[task].find((item) => item.id === effectiveMethod);
  const methodHighlight = publishedHighlight(officialBoards, task, selectedMethod);

  const loadBoards = useCallback(() => {
    void api<LeaderboardPayload>("/api/leaderboards")
      .then(setOfficialBoards)
      .catch(() => setOfficialBoards(null));
  }, []);

  useEffect(loadBoards, [loadBoards]);

  const bootstrapOfficialRepo = async () => {
    setBootstrapping("正在初始化官方仓库…");
    try {
      await api("/api/system/bootstrap", { method: "POST" });
      setBootstrapping("官方仓库已就绪。");
      loadBoards();
    } catch (error) {
      setBootstrapping(error instanceof Error ? error.message : "初始化失败");
    }
  };

  useEffect(() => {
    if (!effectiveDataset || !effectiveMethod) return;
    const query = new URLSearchParams({
      task,
      dataset: effectiveDataset,
      version: effectiveVersion,
      method: effectiveMethod,
      modality,
    });
    void api<Readiness>("/api/benchmarks/readiness?" + query)
      .then(setReadiness)
      .catch((error) =>
        setReadiness({
          ready: false,
          issues: [error instanceof Error ? error.message : "无法检查运行环境"],
          missing_dependencies: [],
        }),
      );
  }, [task, effectiveDataset, effectiveVersion, effectiveMethod, modality]);

  const switchTask = (next: Task) => {
    const first = catalog?.datasets.find((item) => item.task === next);
    setMethod("");
    setMethodType("all");
    navigate({ view: "benchmarks", task: next, study: first?.id });
  };

  const run = async () => {
    if (!readiness?.ready) {
      setMessage("请先补齐数据和运行依赖。");
      return;
    }
    setMessage("正在创建任务…");
    try {
      await api("/api/benchmarks/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task,
          dataset: effectiveDataset,
          version: effectiveVersion,
          method: effectiveMethod,
          modality,
          missing_rate: missingRate,
          k,
        }),
      });
      setMessage("任务已提交。运行状态和官方脚本日志会保存在任务结果中。");
      await refreshJobs();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "任务创建失败");
    }
  };
  const taskResults = results.filter((item) => item.task === task);
  const benchmarkJobs = jobs.filter((job) => job.kind === "benchmark");
  const maxResult = Math.max(
    0.0001,
    ...taskResults.map((item) => Math.abs(item.value ?? 0)),
  );

  return (
    <div className="portal-page">
      <PageTitle
        eyebrow="MLOMICS BENCHMARK PORTAL · TASKS & METHODS"
        title="Reproduce baselines under shared scales and metrics"
        detail="按 Classification、Clustering、Imputation 找到适用 study、官方方法和评价指标，再进入可复现的实验配置。"
      />
      <div className="task-switcher">
        {(["classification", "clustering", "imputation"] as Task[]).map((item) => (
          <button
            key={item}
            className={task === item ? "active " + taskClass(item) : ""}
            onClick={() => switchTask(item)}
          >
            <span>
              {item === "classification" ? "C" : item === "clustering" ? "U" : "I"}
            </span>
            <strong>{taskLabels[item]}</strong>
            <small>
              {catalog?.datasets.filter((dataset) => dataset.task === item).length ?? 0} studies · {catalog?.methods[item].length ?? 0} methods ·{" "}
              {catalog?.metrics[item].join(" / ")}
            </small>
          </button>
        ))}
      </div>
      <div className="benchmark-layout">
        <section className="content-card experiment-card">
          <div className="card-heading">
            <div><span>EXPERIMENT SETUP</span><h2>实验配置</h2></div>
          </div>
          <div className="form-grid">
            <StudyCombobox
              label="研究数据"
              studies={taskDatasets}
              value={effectiveDataset}
              onChange={setSelectedDataset}
            />
            <label>
              <span>数据版本</span>
              {/* Every scale stays listed so a study publishing only one reads as a
                  property of the data rather than a broken control. */}
              <select value={effectiveVersion} onChange={(event) => setVersion(event.target.value)}>
                {(catalog?.versions ?? []).map((item) => (
                  <option key={item} value={item} disabled={!selected?.versions.includes(item)}>
                    {item}
                    {selected?.versions.includes(item) ? "" : "（该 study 未发布）"}
                  </option>
                ))}
              </select>
              {selected && selected.versions.length < (catalog?.versions.length ?? 3) && (
                <small className="field-hint">
                  官方只为 {selected.id} 发布了 {selected.versions.join(" / ")} 尺度。
                </small>
              )}
            </label>
            {task === "clustering" && (
              <label>
                <span>聚类数 K</span>
                <input type="number" min="2" max="20" value={k} onChange={(event) => setK(Number(event.target.value))} />
              </label>
            )}
            {task === "imputation" && (
              <>
                <label>
                  <span>组学类型</span>
                  <select value={modality} onChange={(event) => setModality(event.target.value)}>
                    {catalog?.omics.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label>
                  <span>模拟缺失率</span>
                  <select value={missingRate} onChange={(event) => setMissingRate(Number(event.target.value))}>
                    <option value="0.3">30%</option>
                    <option value="0.5">50%</option>
                    <option value="0.7">70%</option>
                  </select>
                </label>
              </>
            )}
          </div>
          <div className="run-recap">
            <span title={selected?.cancer_name ?? undefined}>
              <small>STUDY · CANCER</small>
              <strong>{effectiveDataset} · {selected ? cancerCode(selected) : "—"}</strong>
            </span>
            <span><small>METHOD</small><strong>{effectiveMethod}</strong></span>
            <span><small>METRICS</small><strong>{catalog?.metrics[task].join(" · ")}</strong></span>
          </div>
          <div className={readiness?.ready ? "readiness ready" : "readiness blocked"}>
            <span><StatusDot ok={Boolean(readiness?.ready)} /></span>
            <div>
              <strong>{readiness?.ready ? "运行条件已就绪" : readiness ? "运行条件尚未满足" : "正在检查运行条件…"}</strong>
              {readiness?.issues.map((issue) => <small key={issue}>{issue}</small>)}
            </div>
            {readiness && !readiness.ready && readiness.missing_files?.length ? (
              <button className="secondary" onClick={openData}>前往数据管理</button>
            ) : null}
          </div>
          <button className="primary wide large-button" onClick={run} disabled={!effectiveMethod || !readiness?.ready}>
            启动官方基准任务
          </button>
          <button className="text-button wide" onClick={openStudy}>View cohort in Studies →</button>
          {message && <div className="inline-message">{message}</div>}
        </section>
        <section className="content-card methods-card">
          <div className="card-heading">
            <div><span>OFFICIAL METHODS</span><h2>选择方法</h2></div>
            <b>{catalog?.methods[task].length ?? 0}</b>
          </div>
          <div className="method-type-filter" aria-label="方法类型">
            {(["all", "classical", "deep"] as const).map((item) => (
              <button key={item} className={methodType === item ? "active" : ""} onClick={() => setMethodType(item)}>
                {item === "all" ? "All methods" : item === "classical" ? "Classical" : "Deep"}
              </button>
            ))}
          </div>
          <div className="methods-table">
            {visibleMethods.map((item) => (
              <button
                key={item.id}
                className={effectiveMethod === item.id ? "selected" : ""}
                onClick={() => setMethod(item.id)}
              >
                <i className="radio-dot" />
                <span><strong>{item.id}</strong><small>{item.family}</small></span>
                <b>{item.runtime.toUpperCase()}</b>
              </button>
            ))}
          </div>
          {selectedMethod && (
            <div className="method-summary">
              <div><span>Method</span><strong>{selectedMethod.id}</strong></div>
              <div><span>Type / runtime</span><strong>{methodGroup(selectedMethod)} · {selectedMethod.runtime}</strong></div>
              <div><span>适用 study</span><strong>全部 {taskDatasets.length} 个 {task} study</strong></div>
              <div><span>Metrics</span><strong>{catalog?.metrics[task].join(", ")}</strong></div>
              <div className="method-code">
                <span>官方结果</span>
                {methodHighlight ? (
                  <button
                    type="button"
                    className="link-button"
                    onClick={() =>
                      document
                        .getElementById("official-results")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                  >
                    {methodHighlight.metric} {methodHighlight.best.value.toFixed(3)}（
                    {methodHighlight.best.label} 最好，共 {methodHighlight.count} 项）· Results ↓
                  </button>
                ) : (
                  <strong className="muted">
                    {task === "clustering" ? "论文未发布聚类排行榜" : "论文未发布该方法结果"}
                  </strong>
                )}
              </div>
              {selectedMethod.code && catalog?.benchmarkRepo && (
                <div className="method-code">
                  <span>Code</span>
                  <a
                    href={`${catalog.benchmarkRepo}/tree/main/${selectedMethod.code}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {selectedMethod.code.split("/").pop()} ↗
                  </a>
                </div>
              )}
            </div>
          )}
          <p className="dependency-note">
            方法直接调用官方脚本。缺少 Python、R 或 CUDA 依赖时会保留真实错误日志，不生成替代结果。
          </p>
        </section>
      </div>
      <OfficialResults
        task={task}
        boards={officialBoards}
        selectedStudy={selected?.id}
        study={boardStudy}
        setStudy={setBoardStudy}
        metric={boardMetric}
        setMetric={setBoardMetric}
        rate={boardRate}
        setRate={setBoardRate}
        onBootstrap={bootstrapOfficialRepo}
        bootstrapMessage={bootstrapping}
      />
      {benchmarkJobs.length > 0 && (
        <section className="content-card recent-task-card">
          <div className="card-heading">
            <div><span>RECENT RUNS</span><h2>最近基准任务</h2></div>
            <b>{benchmarkJobs.length}</b>
          </div>
          <div className="compact-job-list">
            {benchmarkJobs.slice(0, 6).map((job) => (
              <div key={job.id}>
                <span className={"job-status " + job.status}>{job.status}</span>
                <strong>{job.method}</strong>
                <span>{job.dataset}</span>
                <div className="progress-bar"><i style={{ width: job.progress * 100 + "%" }} /></div>
                <small>{formatDate(job.created_at)}</small>
              </div>
            ))}
          </div>
        </section>
      )}
      {taskResults.length > 0 && (
        <section className="content-card local-results-card">
          <div className="card-heading">
            <div><span>LOCAL BENCHMARK RESULTS</span><h2>本地实验指标</h2></div>
            <button className="secondary" onClick={refreshResults}>刷新结果</button>
          </div>
          <div className="metric-result-list">
            {taskResults.slice(0, 40).map((item) => (
              <div key={item.id}>
                <span><strong>{item.method}</strong><small>{item.dataset}</small></span>
                <b>{item.metric}</b>
                <div><i style={{ width: Math.abs(item.value ?? 0) / maxResult * 100 + "%" }} /></div>
                <strong>{item.value === null ? "—" : item.value.toFixed(4)}</strong>
                <small>{formatDate(item.created_at)}</small>
              </div>
            ))}
          </div>
        </section>
      )}
      {!benchmarkJobs.length && !taskResults.length && (
        <p className="section-footnote">
          本地还没有跑过 {task} 任务。启动实验后，运行进度和真实指标会追加显示在这里。
        </p>
      )}
    </div>
  );
}

function OfficialResults({
  task,
  boards,
  selectedStudy,
  study,
  setStudy,
  metric,
  setMetric,
  rate,
  setRate,
  onBootstrap,
  bootstrapMessage,
}: {
  task: Task;
  boards: LeaderboardPayload | null;
  selectedStudy?: string;
  study: string;
  setStudy: (value: string) => void;
  metric: string;
  setMetric: (value: string) => void;
  rate: string;
  setRate: (value: string) => void;
  onBootstrap: () => void;
  bootstrapMessage: string;
}) {
  const series =
    task === "classification"
      ? boards?.classification_series
      : task === "imputation"
        ? boards?.imputation_series
        : null;

  if (task === "clustering") {
    return (
      <section className="content-card official-results-card" id="official-results">
        <div className="card-heading">
          <div><span>OFFICIAL RESULTS</span><h2>论文基线结果</h2></div>
          <b>SIL · LPS</b>
        </div>
        <p className="section-footnote">
          论文的聚类基线以每个队列的 SIL 与生存 log-rank 单独解释，没有发布跨队列的统一排行榜。
          运行所选方法后，本地指标会显示在下方；也可以从 View cohort 回到该队列查看生存信息。
        </p>
      </section>
    );
  }

  if (!series) {
    return (
      <section className="content-card official-results-card" id="official-results">
        <div className="card-heading">
          <div><span>OFFICIAL RESULTS</span><h2>论文基线结果</h2></div>
        </div>
        <EmptyState
          title="官方结果尚未载入"
          detail={
            boards?.message ??
            "论文发布的基线结果保存在官方 benchmark 仓库中。初始化后即可直接对比各方法表现。"
          }
          action={<button className="primary" onClick={onBootstrap}>初始化官方仓库</button>}
        />
        {bootstrapMessage && <div className="inline-message">{bootstrapMessage}</div>}
      </section>
    );
  }

  const studies = series.studies;
  const activeStudy =
    studies.find((item) => item === study) ??
    studies.find((item) => item === selectedStudy) ??
    studies.find((item) => selectedStudy?.includes(item)) ??
    studies[0];
  const metrics = series.metrics;
  const activeMetric = metrics.includes(metric) ? metric : metrics[0];
  const rates = task === "imputation" ? (series as NonNullable<ImputationSeries>).rates : [];
  const activeRate = rates.includes(rate) ? rate : rates[0];

  const scoresFor = (item: string) =>
    task === "classification"
      ? (series as NonNullable<ClassificationSeries>).values[item]?.[activeMetric] ?? {}
      : (series as NonNullable<ImputationSeries>).values[item]?.[activeRate]?.[activeMetric] ?? {};
  const scores = scoresFor(activeStudy);
  const entries = Object.entries(scores);
  // Lower is better for imputation error metrics, higher is better for classification.
  const lowerIsBetter = task === "imputation";
  const rank = (a: number, b: number) => (lowerIsBetter ? a - b : b - a);
  const ranked = [...entries].sort((a, b) => rank(a[1], b[1]));
  const best = ranked[0];
  const maxValue = Math.max(...entries.map(([, value]) => value), 0.0001);

  // Same metric across every study, so a method can be judged beyond the selected one.
  const matrix = studies.map((item) => ({ study: item, scores: scoresFor(item) }));
  const methodRows = series.methods
    .filter((method) => matrix.some((column) => method in column.scores))
    .sort((a, b) => {
      const order = ranked.findIndex.bind(ranked);
      const indexA = order(([method]) => method === a);
      const indexB = order(([method]) => method === b);
      return (indexA < 0 ? Infinity : indexA) - (indexB < 0 ? Infinity : indexB);
    });
  const bestPerStudy = new Map(
    matrix.map(({ study: item, scores: column }) => {
      const values = Object.values(column);
      return [item, values.length ? values.sort(rank)[0] : undefined];
    }),
  );

  return (
    <section className="content-card official-results-card" id="official-results">
      <div className="card-heading">
        <div>
          <span>OFFICIAL RESULTS</span>
          <h2>论文基线结果</h2>
        </div>
        <b>{metrics.join(" · ")}</b>
      </div>
      <div className="board-controls">
        <label>
          <span>Study</span>
          <select value={activeStudy} onChange={(event) => setStudy(event.target.value)}>
            {studies.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        {task === "imputation" && (
          <label>
            <span>缺失率</span>
            <select value={activeRate} onChange={(event) => setRate(event.target.value)}>
              {rates.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        )}
        <div className="metric-switch" aria-label="指标">
          {metrics.map((item) => (
            <button
              key={item}
              className={item === activeMetric ? "active" : ""}
              onClick={() => setMetric(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      {entries.length ? (
        <>
          <ul className="method-score-chart">
            {ranked.map(([method, value]) => (
              <li key={method} className={method === best?.[0] ? "best" : ""}>
                <span>{method}</span>
                <i><b style={{ width: Math.max(2, (value / maxValue) * 100) + "%" }} /></i>
                <strong>{value.toFixed(3)}</strong>
              </li>
            ))}
          </ul>
          <p className="chart-caption">
            {activeStudy}
            {task === "imputation" ? ` · ${activeRate} 缺失` : ""} 上各方法的 {activeMetric}
            （{lowerIsBetter ? "越低越好" : "越高越好"}，最优为 {best?.[0]} {best?.[1].toFixed(3)}）。
            来源：{boards?.source ?? "官方 benchmark 仓库"}。
          </p>
          <div className="matrix-heading">
            <h3>各方法 × study 的 {activeMetric}</h3>
            <span>每列最优已加粗</span>
          </div>
          <div className="score-matrix-scroll">
            <table className="score-matrix">
              <thead>
                <tr>
                  <th scope="col">方法</th>
                  {matrix.map(({ study: item }) => (
                    <th key={item} scope="col" className={item === activeStudy ? "active" : ""}>
                      {item}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {methodRows.map((method) => (
                  <tr key={method}>
                    <th scope="row">{method}</th>
                    {matrix.map(({ study: item, scores: column }) => {
                      const value = column[method];
                      return (
                        <td
                          key={item}
                          className={[
                            item === activeStudy ? "active" : "",
                            value !== undefined && value === bestPerStudy.get(item) ? "best" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          {value === undefined ? "—" : value.toFixed(3)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>

      ) : (
        <p className="section-footnote">该组合在论文排行榜中没有对应数值。</p>
      )}
    </section>
  );
}

function AnalysisCenter({
  catalog,
  refreshJobs,
  openData,
}: {
  catalog: Catalog | null;
  refreshJobs: () => Promise<void>;
  openData: () => void;
}) {
  const [tool, setTool] = useState("heatmap");
  const [dataset, setDataset] = useState("GS-BRCA");
  const [version, setVersion] = useState("Original");
  const [modality, setModality] = useState("mRNA");
  const [genesText, setGenesText] = useState("TP53");
  const [pValue, setPValue] = useState(0.05);
  const [message, setMessage] = useState("");
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const selected = catalog?.analysis_tools.find((item) => item.id === tool);
  const availableDatasets =
    catalog?.datasets.filter((item) =>
      selected?.task === "pan-cancer"
        ? item.id === "Pan-cancer"
        : item.task === selected?.task && item.id !== "Pan-cancer",
    ) ?? [];
  const effectiveDataset = availableDatasets.some((item) => item.id === dataset)
    ? dataset
    : availableDatasets[0]?.id ?? dataset;
  const selectedDataset = catalog?.datasets.find((item) => item.id === effectiveDataset);
  const effectiveVersion = selectedDataset?.versions.includes(version)
    ? version
    : selectedDataset?.versions[0] ?? version;

  useEffect(() => {
    if (!selected || !effectiveDataset) return;
    const query = new URLSearchParams({
      tool_id: selected.id,
      dataset: effectiveDataset,
      version: effectiveVersion,
      modality,
      genes: genesText
        .split(/[\s,，]+/)
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 50)
        .join(","),
    });
    void api<Readiness>("/api/analysis/readiness?" + query)
      .then(setReadiness)
      .catch((error) =>
        setReadiness({
          ready: false,
          issues: [error instanceof Error ? error.message : "无法检查分析环境"],
          missing_dependencies: [],
        }),
      );
  }, [selected, effectiveDataset, effectiveVersion, modality, genesText]);

  const run = async () => {
    if (!readiness?.ready) {
      setMessage("请先补齐所选矩阵和分析运行依赖。");
      return;
    }
    try {
      await api("/api/analysis/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: tool,
          dataset: effectiveDataset,
          version: effectiveVersion,
          modality,
          genes: genesText
            .split(/[\s,，]+/)
            .map((item) => item.trim())
            .filter(Boolean)
            .slice(0, 50),
          p_value_cutoff: pValue,
        }),
      });
      setMessage("分析任务已提交；日志与生成产物会保存在任务结果中。");
      await refreshJobs();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "分析启动失败");
    }
  };
  return (
    <div className="portal-page">
      <PageTitle
        eyebrow="BIOLOGICAL INTERPRETATION"
        title="下游生物学分析"
        detail="调用原仓库提供的可视化、差异、生存、富集、GSEA、Cox 和泛癌分析工具。"
      />
      <div className="analysis-layout">
        <section className="content-card analysis-catalog">
          <div className="card-heading">
            <div><span>ANALYSIS CATALOG</span><h2>选择分析</h2></div>
            <b>{catalog?.analysis_tools.length ?? 0}</b>
          </div>
          <div className="analysis-grid">
            {catalog?.analysis_tools.map((item, index) => (
              <button
                key={item.id}
                className={tool === item.id ? "selected" : ""}
                onClick={() => setTool(item.id)}
              >
                <i>{String(index + 1).padStart(2, "0")}</i>
                <span><strong>{item.name}</strong><small>{item.source}</small></span>
                <b>→</b>
              </button>
            ))}
          </div>
        </section>
        <aside className="content-card analysis-run-card">
          <span className="section-kicker">SELECTED ANALYSIS</span>
          <h2>{selected?.name}</h2>
          <p>执行来源：{selected?.source} · {selected?.engine.toUpperCase()} 适配器</p>
          <div className="analysis-form-grid">
            <label>
              <span>研究数据</span>
              <select value={effectiveDataset} onChange={(event) => setDataset(event.target.value)}>
                {availableDatasets.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.name}</option>)}
              </select>
            </label>
            <label>
              <span>数据版本</span>
              <select value={effectiveVersion} onChange={(event) => setVersion(event.target.value)}>
                {selectedDataset?.versions.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>
              <span>组学类型</span>
              <select value={modality} onChange={(event) => setModality(event.target.value)}>
                {catalog?.omics.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>
              <span>P 值阈值 <small>自动筛选 DEG 时使用</small></span>
              <input type="number" min="0.0001" max="1" step="0.01" value={pValue} onChange={(event) => setPValue(Number(event.target.value))} />
            </label>
          </div>
          <label>
            <span>关注基因 <small>须存在于当前矩阵；留空则自动选择 Top 50 DEG</small></span>
            <textarea
              value={genesText}
              onChange={(event) => setGenesText(event.target.value)}
              placeholder="TP53, PIK3CA, BRCA1"
            />
          </label>
          <div className={readiness?.ready ? "readiness ready" : "readiness blocked"}>
            <span><StatusDot ok={Boolean(readiness?.ready)} /></span>
            <div>
              <strong>{readiness?.ready ? "分析条件已就绪" : readiness ? "分析条件尚未满足" : "正在检查分析条件…"}</strong>
              {readiness?.issues.map((issue) => <small key={issue}>{issue}</small>)}
            </div>
            {readiness && !readiness.ready ? <button className="secondary" onClick={openData}>数据管理</button> : null}
          </div>
          <button className="primary wide" disabled={!readiness?.ready} onClick={run}>创建分析任务</button>
          {message && <div className="inline-message">{message}</div>}
          <div className="resource-chips">
            <strong>配套资源</strong>
            <span>Clinical_Rec.csv</span>
            <span>STRING_mapping.csv</span>
            <span>KEGG_mapping.csv</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ResourcesCenter() {
  const [tab, setTab] = useState<"knowledge" | "leaderboard">("knowledge");
  const [source, setSource] = useState("STRING");
  const [query, setQuery] = useState("TP53");
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [message, setMessage] = useState("");
  const [leaderboards, setLeaderboards] = useState<{
    classification: Leaderboard;
    imputation: Leaderboard;
    message?: string;
  } | null>(null);
  const [board, setBoard] = useState<"classification" | "imputation">("classification");

  useEffect(() => {
    void api<{
      classification: Leaderboard;
      imputation: Leaderboard;
      message?: string;
    }>("/api/leaderboards")
      .then(setLeaderboards)
      .catch(() => setLeaderboards(null));
  }, []);

  const search = async () => {
    try {
      const payload = await api<{ rows: Array<Record<string, string>> }>(
        "/api/knowledge/search?source=" +
          source +
          "&q=" +
          encodeURIComponent(query),
      );
      setRows(payload.rows);
      setMessage(payload.rows.length ? "" : "没有匹配记录");
    } catch (error) {
      setRows([]);
      setMessage(error instanceof Error ? error.message : "查询失败");
    }
  };
  const columns = rows[0] ? Object.keys(rows[0]) : [];
  const table = leaderboards?.[board];

  return (
    <div className="portal-page">
      <PageTitle
        eyebrow="REFERENCE RESOURCES"
        title="知识库与论文结果"
        detail="检索官方辅助资源，或查看仓库 README 中发布的真实基准结果。"
      />
      <div className="subtabs">
        <button className={tab === "knowledge" ? "active" : ""} onClick={() => setTab("knowledge")}>知识库</button>
        <button className={tab === "leaderboard" ? "active" : ""} onClick={() => setTab("leaderboard")}>论文排行榜</button>
      </div>
      {tab === "knowledge" ? (
        <>
          <section className="resource-search-card">
            <div className="source-switch">
              {["STRING", "KEGG", "clinical"].map((item) => (
                <button key={item} className={source === item ? "active" : ""} onClick={() => setSource(item)}>
                  {item === "clinical" ? "临床注释" : item}
                </button>
              ))}
            </div>
            <label>
              <span>⌕</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void search()} placeholder="输入基因、映射 ID 或样本…" />
              <button className="primary" onClick={search}>搜索资源</button>
            </label>
          </section>
          <section className="content-card resource-results">
            <div className="card-heading">
              <div><span>OFFICIAL AUXILIARY RESOURCE</span><h2>{source} 查询结果</h2></div>
              <b>{rows.length} records</b>
            </div>
            {message && <div className="inline-message">{message}</div>}
            {rows.length ? (
              <div className="table-scroll">
                <table>
                  <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={index}>{columns.map((column) => <td key={column}>{row[column]}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="搜索官方资源" detail="STRING、KEGG 和临床注释记录会显示在这里。" />
            )}
          </section>
        </>
      ) : (
        <>
          <div className="board-switch">
            <button className={board === "classification" ? "active" : ""} onClick={() => setBoard("classification")}>分类结果</button>
            <button className={board === "imputation" ? "active" : ""} onClick={() => setBoard("imputation")}>填补结果</button>
          </div>
          <section className="content-card leaderboard-card">
            {table ? (
              <div className="table-scroll">
                <table>
                  <thead><tr>{table.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
                  <tbody>
                    {table.rows.map((row, index) => (
                      <tr key={index}>{row.map((value, cell) => <td key={cell}>{cell === 0 ? <strong>{value}</strong> : value}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="排行榜尚未就绪" detail={leaderboards?.message ?? "请先初始化官方仓库。"} />
            )}
          </section>
        </>
      )}
    </div>
  );
}

function DownloadCenter({ catalog }: { catalog: Catalog | null }) {
  const [files, setFiles] = useState<DownloadFile[]>([]);
  const [task, setTask] = useState<"all" | Task>("all");
  const [selectedStudy, setStudy] = useState("all");
  const [scale, setScale] = useState("Top");
  const [omics, setOmics] = useState<string[]>(["mRNA", "miRNA", "CNV", "Methy"]);
  const [cancers, setCancers] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(true);

  useEffect(() => {
    void api<{ files: DownloadFile[] }>("/api/data/files")
      .then((payload) => setFiles(payload.files))
      .catch((error) => setMessage(error instanceof Error ? error.message : "无法读取下载目录"));
  }, []);

  const cancerOptions = useMemo(
    () => Array.from(new Set(files.map((file) => file.cancer))).sort((a, b) => a.localeCompare(b)),
    [files],
  );
  // Study choices follow the Task and Cancer filters above them.
  const studyOptions = useMemo(
    () =>
      (catalog?.datasets ?? []).filter(
        (item) =>
          (task === "all" || item.task === task) &&
          (!cancers.length || cancers.includes(item.cancer)),
      ),
    [catalog, task, cancers],
  );
  // Narrowing the filters above can strand a study selection; fall back rather
  // than filter the table by a study the picker no longer offers.
  const study = studyOptions.some((item) => item.id === selectedStudy) ? selectedStudy : "all";
  const visible = useMemo(
    () => files.filter((file) =>
      (task === "all" || file.task === task) &&
      (study === "all" || file.dataset === study) &&
      file.version === scale &&
      omics.includes(file.modality) &&
      (!cancers.length || cancers.includes(file.cancer)) &&
      (file.name.toLowerCase().includes(search.toLowerCase()) || file.dataset.toLowerCase().includes(search.toLowerCase())),
    ),
    [files, task, study, scale, omics, cancers, search],
  );
  // Scales the currently selected study actually publishes, used to explain empty results.
  const studyScales = useMemo(
    () =>
      study === "all"
        ? []
        : Array.from(new Set(files.filter((file) => file.dataset === study).map((file) => file.version))),
    [files, study],
  );
  const cartFiles = cart.map((id) => files.find((file) => file.id === id)).filter(Boolean) as DownloadFile[];
  const knownBytes = cartFiles.reduce((sum, file) => sum + (file.bytes ?? 0), 0);
  const unsizedCount = cartFiles.filter((file) => file.bytes == null).length;
  const toggleCart = (id: string) => setCart((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const toggleCancer = (cancer: string) => setCancers((current) => current.includes(cancer) ? current.filter((item) => item !== cancer) : [...current, cancer]);
  const toggleOmics = (modality: string) => setOmics((current) => current.includes(modality) ? current.filter((item) => item !== modality) : [...current, modality]);
  const allVisibleSelected = visible.length > 0 && visible.every((file) => cart.includes(file.id));
  const toggleVisible = () => {
    const visibleIds = visible.map((file) => file.id);
    setCart((current) => allVisibleSelected
      ? current.filter((id) => !visibleIds.includes(id))
      : Array.from(new Set([...current, ...visibleIds])));
  };
  const downloadCart = () => {
    if (!cartFiles.length) return;
    cartFiles.forEach((file, index) => {
      window.setTimeout(() => {
        const link = document.createElement("a");
        link.href = apiUrl(file.download_url);
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }, index * 180);
    });
    setMessage(`已开始下载 ${cartFiles.length} 个 CSV；首次下载会由本地服务缓存源文件。`);
  };

  return (
    <div className="portal-page download-page">
      <PageTitle
        eyebrow="MLOMICS BENCHMARK PORTAL · DOWNLOAD"
        title="Select data and download from this portal"
        detail="按 Cancer、Task、Study、Scale 和 Omics 选择真实矩阵；默认使用 Top 特征并包含四种组学。"
      />
      <div className={filtersOpen ? "download-workspace" : "download-workspace filters-collapsed"}>
        <div className="download-rail">
        <aside className="content-card download-filters">
          <div className="card-heading">
            <div><span>FILTER DATA</span><h2>筛选栏</h2></div>
            <button className="panel-toggle" onClick={() => setFiltersOpen((open) => !open)}>
              {filtersOpen ? "收起" : "展开"}
            </button>
          </div>
          {filtersOpen && (<>
          <label><span>Task</span><select value={task} onChange={(event) => setTask(event.target.value as "all" | Task)}><option value="all">All tasks</option><option value="classification">Classification</option><option value="clustering">Clustering</option><option value="imputation">Imputation</option></select></label>
          <label><span>Study</span><select value={study} onChange={(event) => setStudy(event.target.value)}><option value="all">All matching studies</option>{studyOptions.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.name}</option>)}</select></label>
          <label><span>Scale</span><select value={scale} onChange={(event) => setScale(event.target.value)}>{["Top", "Aligned", "Original"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <fieldset><legend>Omics</legend>{catalog?.omics.map((modality) => <label key={modality} className={omics.includes(modality) ? "checked" : ""}><input type="checkbox" checked={omics.includes(modality)} onChange={() => toggleOmics(modality)} /><i style={{ background: modalityColors[modality] }} /><span>{modality}</span></label>)}</fieldset>
          <fieldset className="download-cancer-filter"><legend>Cancer（可多选）</legend>{cancerOptions.map((cancer) => <label key={cancer} className={cancers.includes(cancer) ? "checked" : ""}><input type="checkbox" checked={cancers.includes(cancer)} onChange={() => toggleCancer(cancer)} /><span>{cancer}</span></label>)}</fieldset>
          {(cancers.length > 0 || study !== "all" || task !== "all") && <button className="text-button" onClick={() => { setCancers([]); setStudy("all"); setTask("all"); }}>清除队列筛选</button>}
          </>)}
          <div className="filter-recap">
            <b>{visible.length}</b> files · Scale {scale} · {omics.length} omics
          </div>
        </aside>

        <aside className="content-card download-cart">
          <div className="card-heading"><div><span>DOWNLOAD CART</span><h2>待下载</h2></div><b>{cartFiles.length}</b></div>
          <div className="cart-summary">
            <strong>{cartFiles.length} files</strong>
            <span>
              {formatBytes(knownBytes)}
              {unsizedCount > 0 && ` · ${unsizedCount} 个大小未知`}
            </span>
          </div>
          {cartFiles.length > 0 && (
            <div className="cart-items">
              {cartFiles.map((file) => (
                <div key={file.id}>
                  <span>
                    <strong>{file.name}</strong>
                    <small>
                      {file.dataset} · {file.version} · {file.modality} ·{" "}
                      {file.bytes ? formatBytes(file.bytes) : "大小未知"}
                    </small>
                  </span>
                  <button onClick={() => toggleCart(file.id)}>Remove</button>
                </div>
              ))}
            </div>
          )}
          {!cartFiles.length && <p className="cart-hint">在右侧文件表中勾选一个或多个矩阵。</p>}
          <button className="primary wide large-button" disabled={!cartFiles.length} onClick={downloadCart}>下载选中的 CSV</button>
          {cartFiles.length > 0 && <button className="text-button wide" onClick={() => setCart([])}>清空 Cart</button>}
          {message && <div className="inline-message">{message}</div>}
        </aside>
        </div>

        <main className="content-card download-catalog">
          <div className="download-search"><label><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索文件或 Study…" /></label><span>{visible.length} matching files</span></div>
          <div className="table-scroll">
            <table>
              <thead><tr><th><input type="checkbox" checked={allVisibleSelected} onChange={toggleVisible} aria-label="选择全部可见文件" /></th><th>Name</th><th>Study</th><th>Cancer</th><th>Task</th><th>Scale</th><th>Omics</th><th>Samples</th><th>Features</th><th>Size</th><th>Format</th></tr></thead>
              <tbody>{visible.map((file) => <tr key={file.id} className={cart.includes(file.id) ? "selected" : ""}><td><input type="checkbox" checked={cart.includes(file.id)} onChange={() => toggleCart(file.id)} aria-label={`选择 ${file.name}`} /></td><td><strong>{file.name}</strong><small>{file.local ? "Cached locally" : "Published source"}</small></td><td>{file.dataset}</td><td>{file.cancer}</td><td><span className={"task-badge " + taskClass(file.task)}>{file.task}</span></td><td>{file.version}</td><td><span className="modality-cell"><i style={{ background: modalityColors[file.modality] }} />{file.modality}</span></td><td>{file.samples?.toLocaleString() ?? "—"}</td><td>{file.features?.toLocaleString() ?? "—"}</td><td>{file.bytes ? formatBytes(file.bytes) : "On demand"}</td><td>{file.format}</td></tr>)}</tbody>
            </table>
          </div>
          {!visible.length && (
            <EmptyState
              title="没有匹配文件"
              detail={
                studyScales.length && !studyScales.includes(scale)
                  ? `${study} 只发布了 ${studyScales.join(" / ")} 版本，当前筛选的是 ${scale}。`
                  : `当前筛选（Scale ${scale}${omics.length < 4 ? " · " + omics.join(" / ") : ""}）下没有文件，放宽 Cancer、Task 或 Study 再试。`
              }
              action={
                studyScales.length && !studyScales.includes(scale) ? (
                  <button className="primary" onClick={() => setScale(studyScales[0])}>
                    切换到 {studyScales[0]}
                  </button>
                ) : undefined
              }
            />
          )}
        </main>
      </div>
    </div>
  );
}

function DataManager({
  catalog,
  selectedDataset,
  setSelectedDataset,
  refreshCatalog,
}: {
  catalog: Catalog | null;
  selectedDataset: string;
  setSelectedDataset: (dataset: string) => void;
  refreshCatalog: () => Promise<void>;
}) {
  const study = catalog?.datasets.find((item) => item.id === selectedDataset);
  const [version, setVersion] = useState("Top");
  const [modalities, setModalities] = useState(["mRNA"]);
  const [message, setMessage] = useState("");
  const effectiveVersion = study?.versions.includes(version)
    ? version
    : study?.versions[0] ?? version;
  const studyMatrixTotal = (study?.versions.length ?? 0) * (catalog?.omics.length ?? 0);
  const studyMatrixImported =
    catalog?.matrices.filter((matrix) => matrix.dataset === selectedDataset).length ?? 0;
  const studyMatrixMissing = Math.max(0, studyMatrixTotal - studyMatrixImported);
  const dependencyStates = Object.values(catalog?.runtime.dependencies ?? {});
  const readyDependencyCount = dependencyStates.filter(Boolean).length;
  const startImport = async () => {
    setMessage("正在创建数据入库任务…");
    try {
      await api("/api/data/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataset: selectedDataset,
          version: effectiveVersion,
          modalities,
        }),
      });
      setMessage("任务已启动。下载完成后会自动解析、压缩并建立 SQLite 索引。");
      window.setTimeout(() => void refreshCatalog(), 1000);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "入库失败");
    }
  };
  const bootstrap = async () => {
    try {
      await api("/api/system/bootstrap", { method: "POST" });
      setMessage("官方仓库初始化任务已启动。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "初始化失败");
    }
  };
  const startBatchImport = async () => {
    setMessage("正在创建研究级批量入库任务…");
    try {
      await api("/api/data/ingest/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          datasets: [selectedDataset],
          modalities: catalog?.omics ?? [],
          versions: study?.versions ?? [],
          skip_existing: true,
        }),
      });
      setMessage(`批量任务已启动：将补齐 ${studyMatrixMissing} 个缺失矩阵，已入库内容会自动跳过。`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "批量入库失败");
    }
  };

  return (
    <div className="portal-page">
      <PageTitle
        eyebrow="LOCAL DATA ADMINISTRATION"
        title="数据管理"
        detail="论文 CSV 只在首次入库时下载；查询使用本机 SQLite，官方模型继续读取保留的原始矩阵。"
      />
      <div className="data-admin-layout">
        <section className="content-card import-card">
          <div className="card-heading">
            <div><span>IMPORT MATRIX</span><h2>下载并写入数据库</h2></div>
          </div>
          <label>
            <span>研究数据</span>
            <select value={selectedDataset} onChange={(event) => setSelectedDataset(event.target.value)}>
              {catalog?.datasets.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.name}</option>)}
            </select>
          </label>
          <label>
            <span>特征版本</span>
            <select value={effectiveVersion} onChange={(event) => setVersion(event.target.value)}>
              {study?.versions.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <fieldset>
            <legend>组学矩阵</legend>
            {catalog?.omics.map((modality) => {
              const checked = modalities.includes(modality);
              const existing = catalog.matrices.find(
                (matrix) =>
                  matrix.dataset === selectedDataset &&
                  matrix.version === effectiveVersion &&
                  matrix.modality === modality,
              );
              return (
                <label key={modality} className={checked ? "checked" : ""}>
                  <input type="checkbox" checked={checked} onChange={() => setModalities(checked ? modalities.filter((item) => item !== modality) : [...modalities, modality])} />
                  <i style={{ background: modalityColors[modality] }} />
                  <span><strong>{modality}</strong><small>{existing ? "已入库 · 重新执行将刷新数据" : "尚未入库"}</small></span>
                  {existing && <b>READY</b>}
                </label>
              );
            })}
          </fieldset>
          <button className="primary wide large-button" disabled={!modalities.length} onClick={startImport}>入库当前选择</button>
          <button className="secondary wide batch-import-button" disabled={!studyMatrixMissing} onClick={startBatchImport}>
            {studyMatrixMissing
              ? `补齐该研究全部矩阵（还缺 ${studyMatrixMissing}）`
              : "该研究全部矩阵已入库"}
          </button>
          <p className="batch-import-note">
            覆盖该研究的全部可用版本与 4 种组学；任务按顺序下载，失败项不会中断其他矩阵。
          </p>
          {message && <div className="inline-message">{message}</div>}
        </section>
        <aside className="data-admin-side">
          <section className="content-card runtime-card">
            <div className="card-heading"><div><span>RUNTIME</span><h2>本地服务</h2></div></div>
            {[
              ["Python API", true],
              ["SQLite", true],
              ["官方仓库", catalog?.runtime.benchmark_repository ?? false],
              ["Python runner", catalog?.runtime.python ?? false],
              ["Rscript", catalog?.runtime.rscript ?? false],
              ["Docker", catalog?.runtime.docker ?? false],
            ].map(([label, ok]) => (
              <div key={String(label)}><StatusDot ok={Boolean(ok)} /><span>{label}</span><b>{ok ? "就绪" : "未就绪"}</b></div>
            ))}
            <div>
              <StatusDot ok={dependencyStates.length > 0 && readyDependencyCount === dependencyStates.length} />
              <span>模型与分析依赖</span>
              <b>{readyDependencyCount} / {dependencyStates.length}</b>
            </div>
            <button className="secondary wide" onClick={bootstrap}>
              {catalog?.runtime.benchmark_repository ? "更新官方仓库" : "初始化官方仓库"}
            </button>
          </section>
          <section className="content-card storage-explain">
            <span className="section-kicker">STORAGE FLOW</span>
            <ol>
              <li><b>1</b><span><strong>Download once</strong><small>AIBIC/MLOmics → data/raw</small></span></li>
              <li><b>2</b><span><strong>Index locally</strong><small>压缩数值 → SQLite</small></span></li>
              <li><b>3</b><span><strong>Query instantly</strong><small>前缀索引与精确特征检索</small></span></li>
            </ol>
          </section>
        </aside>
      </div>
      <section className="content-card registry-card">
        <div className="card-heading">
          <div><span>LOCAL MATRIX REGISTRY</span><h2>已入库矩阵</h2></div>
          <b>{catalog?.matrices.length ?? 0} matrices</b>
        </div>
        {catalog?.matrices.length ? (
          <div className="table-scroll">
            <table>
              <thead><tr><th>研究</th><th>版本</th><th>组学</th><th>样本</th><th>特征</th><th>入库时间</th><th>状态</th></tr></thead>
              <tbody>
                {catalog.matrices.map((matrix) => (
                  <tr key={matrix.dataset + matrix.version + matrix.modality}>
                    <td><strong>{matrix.dataset}</strong></td>
                    <td>{matrix.version}</td>
                    <td><span className="modality-cell"><i style={{ background: modalityColors[matrix.modality] }} />{matrix.modality}</span></td>
                    <td>{matrix.sample_count.toLocaleString()}</td>
                    <td>{matrix.feature_count.toLocaleString()}</td>
                    <td>{formatDate(matrix.imported_at)}</td>
                    <td><span className="ready-pill"><StatusDot ok /> indexed</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="数据库中还没有矩阵" detail="从上方选择研究和组学，开始首次入库。" />
        )}
      </section>
    </div>
  );
}

function JobsCenter({
  jobs,
  refreshJobs,
}: {
  jobs: Job[];
  refreshJobs: () => Promise<void>;
}) {
  const [artifactJob, setArtifactJob] = useState<Job | null>(null);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [selectedArtifact, setSelectedArtifact] = useState<Artifact | null>(null);
  const [artifactLoading, setArtifactLoading] = useState(false);
  const [artifactError, setArtifactError] = useState("");

  const closeArtifacts = useCallback(() => {
    setArtifactJob(null);
    setArtifacts([]);
    setSelectedArtifact(null);
    setArtifactError("");
  }, []);

  useEffect(() => {
    if (!artifactJob) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeArtifacts();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [artifactJob, closeArtifacts]);

  const openArtifacts = async (job: Job) => {
    setArtifactJob(job);
    setArtifactLoading(true);
    setArtifactError("");
    setArtifacts([]);
    setSelectedArtifact(null);
    try {
      const payload = await api<{ artifacts: Artifact[] }>("/api/jobs/" + job.id + "/artifacts");
      const ordered = [...payload.artifacts].sort((left, right) => {
        const leftPdf = left.name.toLowerCase().endsWith(".pdf") ? 0 : 1;
        const rightPdf = right.name.toLowerCase().endsWith(".pdf") ? 0 : 1;
        return leftPdf - rightPdf || left.name.localeCompare(right.name);
      });
      setArtifacts(ordered);
      setSelectedArtifact(ordered[0] ?? null);
    } catch (error) {
      setArtifactError(error instanceof Error ? error.message : "产物加载失败");
    } finally {
      setArtifactLoading(false);
    }
  };

  const selectedUrl = selectedArtifact ? apiUrl(selectedArtifact.url) : "";
  const selectedName = selectedArtifact?.name.toLowerCase() ?? "";
  const canPreview = selectedName.endsWith(".pdf") || selectedName.endsWith(".png") || selectedName.endsWith(".jpg") || selectedName.endsWith(".jpeg") || selectedName.endsWith(".svg");

  return (
    <div className="portal-page">
      <PageTitle
        eyebrow="REPRODUCIBLE JOB HISTORY"
        title="任务与结果"
        detail="数据入库、基准模型和生物分析的参数、进度、状态、日志与产物。"
        actions={<button className="secondary" onClick={refreshJobs}>刷新</button>}
      />
      <section className="content-card jobs-card">
        {jobs.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>状态</th><th>任务</th><th>研究</th><th>方法</th><th>进度</th><th>消息</th><th>创建时间</th><th>日志</th><th>产物</th></tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td><span className={"job-status " + job.status}>{job.status}</span></td>
                    <td>{job.kind}</td>
                    <td>{job.dataset ?? "—"}</td>
                    <td><strong>{job.method ?? "—"}</strong></td>
                    <td><div className="progress-cell"><i style={{ width: job.progress * 100 + "%" }} /></div><small>{Math.round(job.progress * 100)}%</small></td>
                    <td className="job-message">{job.message}</td>
                    <td>{formatDate(job.created_at)}</td>
                    <td>{job.log_path ? <a href={apiUrl("/api/jobs/" + job.id + "/log")} target="_blank" rel="noreferrer">日志 ↗</a> : "—"}</td>
                    <td>{job.result?.output_dir ? <button className="artifact-trigger" onClick={() => void openArtifacts(job)}>查看产物</button> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="还没有后台任务" detail="数据入库、模型运行和分析都会记录在这里。" />
        )}
      </section>
      {artifactJob && (
        <div className="artifact-modal-backdrop" role="presentation" onMouseDown={closeArtifacts}>
          <section className="artifact-modal" role="dialog" aria-modal="true" aria-labelledby="artifact-modal-title" onMouseDown={(event) => event.stopPropagation()}>
            <header className="artifact-modal-header">
              <div>
                <span>ANALYSIS OUTPUT</span>
                <h2 id="artifact-modal-title">{artifactJob.dataset ?? "任务"} · {artifactJob.method ?? artifactJob.kind}</h2>
                <small>任务 {artifactJob.id.slice(0, 12)} · {artifacts.length} 个文件</small>
              </div>
              <button className="artifact-close" aria-label="关闭产物窗口" onClick={closeArtifacts}>×</button>
            </header>
            {artifactLoading ? (
              <div className="artifact-modal-state"><span className="artifact-spinner" />正在读取产物…</div>
            ) : artifactError ? (
              <div className="artifact-modal-state error">{artifactError}</div>
            ) : artifacts.length ? (
              <div className="artifact-browser">
                <aside className="artifact-list">
                  <div className="artifact-list-title"><strong>生成文件</strong><small>{formatBytes(artifacts.reduce((total, item) => total + item.bytes, 0))}</small></div>
                  {artifacts.map((artifact) => (
                    <button key={artifact.name} className={selectedArtifact?.name === artifact.name ? "selected" : ""} onClick={() => setSelectedArtifact(artifact)}>
                      <span className={"artifact-kind " + artifact.name.split(".").pop()?.toLowerCase()}>{artifact.name.split(".").pop()?.toUpperCase() ?? "FILE"}</span>
                      <span><strong>{artifact.name}</strong><small>{formatBytes(artifact.bytes)}</small></span>
                    </button>
                  ))}
                </aside>
                <main className="artifact-preview">
                  {selectedArtifact && (
                    <div className="artifact-preview-toolbar">
                      <span><strong>{selectedArtifact.name}</strong><small>{formatBytes(selectedArtifact.bytes)}</small></span>
                      <div>
                        <a className="secondary" href={selectedUrl} target="_blank" rel="noreferrer">新窗口打开</a>
                        <a className="primary" href={selectedUrl + "?download=true"}>下载</a>
                      </div>
                    </div>
                  )}
                  {selectedArtifact && canPreview ? (
                    selectedName.endsWith(".pdf") ? (
                      <iframe title={selectedArtifact.name} src={selectedUrl + "#view=FitH"} />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={selectedUrl} alt={selectedArtifact.name} />
                    )
                  ) : selectedArtifact ? (
                    <div className="artifact-no-preview"><span>{selectedArtifact.name.split(".").pop()?.toUpperCase()}</span><strong>此文件不支持站内预览</strong><p>可以在新窗口查看，或下载到本地用于复现分析。</p></div>
                  ) : null}
                </main>
              </div>
            ) : (
              <div className="artifact-modal-state">该任务没有生成文件。</div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function PortalFooter({ online }: { online: boolean }) {
  return (
    <footer className="portal-footer">
      <Brand />
      <p>
        数据：AIBIC/MLOmics · 方法：Cancer-Multi-Omics-Benchmark ·{" "}
        <span><StatusDot ok={online} /> Local-only</span>
      </p>
      <a href={API_BASE + "/docs"} target="_blank" rel="noreferrer">API Documentation ↗</a>
    </footer>
  );
}

export default function Home() {
  const [view, setView] = useState<View>("studies");
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [benchmarkResults, setBenchmarkResults] = useState<BenchmarkResult[]>([]);
  const [online, setOnline] = useState(false);
  const [selectedDataset, setSelectedDataset] = useState("GS-BRCA");
  const [benchmarkDataset, setBenchmarkDataset] = useState("GS-BRCA");
  const [benchmarkTask, setBenchmarkTask] = useState<Task>("classification");
  const [version, setVersion] = useState("Top");
  const [modalities, setModalities] = useState(["mRNA"]);
  const [features, setFeatures] = useState(["PIK3CA"]);
  const [result, setResult] = useState<QueryResult | null>(null);

  const refreshCatalog = useCallback(async () => {
    try {
      setCatalog(await api<Catalog>("/api/catalog"));
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, []);
  const refreshJobs = useCallback(async () => {
    try {
      const payload = await api<{ jobs: Job[] }>("/api/jobs");
      setJobs(payload.jobs);
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, []);
  const refreshResults = useCallback(async () => {
    try {
      const payload = await api<{ results: BenchmarkResult[] }>("/api/results");
      setBenchmarkResults(payload.results);
    } catch {
      setBenchmarkResults([]);
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => {
      void refreshCatalog();
      void refreshJobs();
      void refreshResults();
    }, 0);
    const timer = window.setInterval(() => {
      void refreshCatalog();
      void refreshJobs();
      void refreshResults();
    }, 5000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [refreshCatalog, refreshJobs, refreshResults]);

  const applyRoute = useCallback((route: Route) => {
    setView(route.view);
    if (route.view === "benchmarks") {
      if (route.task) setBenchmarkTask(route.task);
      if (route.study) setBenchmarkDataset(route.study);
    } else if (route.study) {
      setSelectedDataset(route.study);
    }
  }, []);

  useEffect(() => {
    const sync = () => applyRoute(parseRoute(window.location.pathname));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [applyRoute]);

  const navigate = useCallback(
    (target: NavTarget) => {
      applyRoute(target);
      const path = routePath({
        view: target.view,
        study:
          target.view === "benchmarks"
            ? target.study ?? benchmarkDataset
            : target.study ?? selectedDataset,
        task: target.task ?? benchmarkTask,
      });
      if (window.location.pathname !== path) {
        window.history[target.replace ? "replaceState" : "pushState"]({}, "", path);
      }
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    },
    [applyRoute, benchmarkDataset, benchmarkTask, selectedDataset],
  );

  // Keeps bare /benchmark and / in sync with the view actually rendered.
  useEffect(() => {
    const path = routePath({ view, study: view === "benchmarks" ? benchmarkDataset : selectedDataset, task: benchmarkTask });
    if (view === "benchmarks" && window.location.pathname.split("/").filter(Boolean).length < 2) {
      window.history.replaceState({}, "", path);
    }
    if (view === "studies" && window.location.pathname === "/") {
      window.history.replaceState({}, "", "/studies");
    }
  }, [view, benchmarkDataset, benchmarkTask, selectedDataset]);

  const quickExample = () => {
    setVersion("Top");
    setModalities(["mRNA"]);
    setFeatures(["PIK3CA"]);
    navigate({ view: "query", study: "GS-BRCA" });
  };

  return (
    <div className="portal-shell">
      <PortalHeader
        view={view}
        navigate={navigate}
        catalog={catalog}
        jobs={jobs}
        online={online}
      />
      {view === "studies" && (
        <StudyBrowser
          catalog={catalog}
          selectedDataset={selectedDataset}
          setSelectedDataset={setSelectedDataset}
          navigate={navigate}
          onExample={quickExample}
        />
      )}
      {view === "study" && (
        <StudyOverview
          catalog={catalog}
          selectedDataset={selectedDataset}
          navigate={navigate}
        />
      )}
      {view === "query" && (
        <QueryBuilder
          catalog={catalog}
          selectedDataset={selectedDataset}
          setSelectedDataset={setSelectedDataset}
          version={version}
          setVersion={setVersion}
          modalities={modalities}
          setModalities={setModalities}
          features={features}
          setFeatures={setFeatures}
          navigate={navigate}
          setResult={setResult}
        />
      )}
      {view === "results" &&
        (result ? (
          <ResultWorkspace result={result} navigate={navigate} />
        ) : (
          <div className="portal-page">
            <EmptyState
              title="当前还没有查询结果"
              detail="先选择研究、组学和特征，运行数据库查询。"
              action={<button className="primary" onClick={() => navigate({ view: "query" })}>配置查询</button>}
            />
          </div>
        ))}
      {view === "benchmarks" && (
        <BenchmarkCenter
          catalog={catalog}
          jobs={jobs}
          results={benchmarkResults}
          task={benchmarkTask}
          selectedDataset={benchmarkDataset}
          navigate={navigate}
          refreshJobs={refreshJobs}
          refreshResults={refreshResults}
        />
      )}
      {view === "download" && <DownloadCenter catalog={catalog} />}
      {view === "analysis" && (
        <AnalysisCenter catalog={catalog} refreshJobs={refreshJobs} openData={() => navigate({ view: "data" })} />
      )}
      {view === "resources" && <ResourcesCenter />}
      {view === "data" && (
        <DataManager
          catalog={catalog}
          selectedDataset={selectedDataset}
          setSelectedDataset={setSelectedDataset}
          refreshCatalog={refreshCatalog}
        />
      )}
      {view === "jobs" && (
        <JobsCenter jobs={jobs} refreshJobs={refreshJobs} />
      )}
      <PortalFooter online={online} />
    </div>
  );
}
