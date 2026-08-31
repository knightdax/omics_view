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
import { AgentCenter } from "../agent-center";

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
  | "jobs"
  | "agent";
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
  classification: "Classification",
  clustering: "Clustering",
  imputation: "Imputation",
};
const navItems: Array<{ id: View; label: string }> = [
  { id: "studies", label: "Studies" },
  { id: "benchmarks", label: "Benchmark" },
  { id: "download", label: "Download" },
  { id: "agent", label: "Agent" },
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
    agent: "agent",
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
    case "agent":
      return "/agent";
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
        placeholder="Search studies, e.g. GS-BRCA"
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
            <li className="combobox-empty">No matching studies</li>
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
    ? new Date(value).toLocaleString("en-US", { hour12: false })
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
    return { text: dataset.label_summary, hint: "Label file published with the matrices; annotation type follows the task definition" };
  }
  return { text: "Unsupervised", hint: "Clustering studies have no predefined subtype labels; evaluated with SIL and survival separation" };
}

/** Clinical evidence available for the cohort, counted from the published table. */
function clinicalSummary(dataset: Dataset) {
  const survival = dataset.annotation === "survival";
  const clinical = dataset.clinical;
  if (!clinical?.records) {
    return survival
      ? { available: true, text: "Yes", hint: "Survival records published with the cohort" }
      : { available: false, text: "No", hint: "The official clinical table does not cover this cancer type" };
  }
  return {
    available: true,
    text: "Yes",
    hint: `${clinical.records.toLocaleString()} clinical records: ${clinical.fields.join(" · ")}`,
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
        <nav aria-label="Main navigation">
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
        <div className="portal-utilities" aria-label="Workbench">
          <button
            className={view === "data" ? "active" : ""}
            onClick={() => navigate({ view: "data" })}
            title="Data management"
          >
            Data
          </button>
          <button
            className={view === "jobs" ? "active" : ""}
            onClick={() => navigate({ view: "jobs" })}
            title="Job results"
          >
            Runs{activeJobs > 0 && <b>{activeJobs}</b>}
          </button>
          <a className="api-link" href={API_BASE + "/docs"} target="_blank" rel="noreferrer">API</a>
        </div>
      </header>
      <div className="service-strip">
        <div>
          <StatusDot ok={online} />
          <strong>{online ? "Local service online" : "Python service offline"}</strong>
          <span>{online ? "Live SQLite queries" : API_BASE}</span>
        </div>
        <div>
          <span>
            <b>{catalog?.matrices.length ?? 0}</b> matrices indexed
          </span>
          <span>
            <b>{catalog?.datasets.length ?? 20}</b> published studies
          </span>
          <span>
            <b>{catalog ? Object.values(catalog.methods).flat().length : 23}</b> methods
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
        </div>
        <div className="task-distribution">
          {(["classification", "clustering", "imputation"] as Task[]).map((item) => (
            <button key={item} onClick={() => setTask(item)} title={`Show only ${item} studies`}>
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
              <button key={item.id} onClick={() => openStudy(item.id)} title={`Open ${item.id} overview`}>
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
          <h2>Task</h2>
          {(
            [
              ["all", "All studies"],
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
            <h2>Cancer / cohort</h2>
            {selectedCancers.length > 0 && (
              <button onClick={() => setSelectedCancers([])}>Clear</button>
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
            <strong>Data source</strong>
            <span>AIBIC / MLOmics</span>
          </div>
        </aside>

        <main className="study-list-panel">
          <div className="study-search">
            <label>
              <span>⌕</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search studies, cancer types or cohorts…"
                aria-label="Search studies"
              />
            </label>
            <span>{datasets.length} matches</span>
          </div>
          <div className="study-table-head">
            <span>Study</span>
            <span>Cancer</span>
            <span>Task</span>
            <span>Samples</span>
            <span>Omics / scale</span>
            <span>Labels</span>
            <span>Clinical</span>
            <span>Actions</span>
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
              <dt>Cancer</dt>
              <dd>{selected ? cancerCode(selected) : "—"}</dd>
            </div>
            <div>
              <dt>Published samples</dt>
              <dd>{selected?.published_samples?.toLocaleString() ?? "—"}</dd>
            </div>
            <div>
              <dt>Indexed samples</dt>
              <dd>{indexedSamples || "—"}</dd>
            </div>
            <div>
              <dt>Data scales</dt>
              <dd>{selected?.versions.join(" / ")}</dd>
            </div>
            <div>
              <dt>Labels</dt>
              <dd>{selected ? labelSummary(selected).text : "—"}</dd>
            </div>
            <div>
              <dt>Clinical</dt>
              <dd>
                {selected?.clinical?.records
                  ? `${selected.clinical.records.toLocaleString()} records · ${selected.clinical.fields.join(" / ")}`
                  : selected?.annotation === "survival"
                    ? "Survival records"
                    : "Not covered by the official clinical table"}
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
              This study has no indexed matrices yet. Metadata is available, but matrices must be imported in Data before feature queries can run.
            </div>
          )}
        </aside>
      </div>

      <div className="study-actionbar">
        <div>
          <span>Selected</span>
          <strong>{selected?.id}</strong>
          <small>{selected?.name}</small>
        </div>
        <div>
          <button className="secondary" onClick={() => selected && openStudy(selected.id)}>
            View cohort
          </button>
          <span>or</span>
          <button className="primary" onClick={() => selected && openBenchmark(selected)}>
            Run benchmark →
          </button>
        </div>
      </div>

      <section className="examples-strip">
        <div>
          <span className="section-kicker">QUICK START</span>
          <h2>Example queries</h2>
        </div>
        <button onClick={onExample}>
          <strong>Explore PIK3CA in GS-BRCA</strong>
          <span>Lightweight multi-omics exploration</span>
          <b>→</b>
        </button>
        <button onClick={() => navigate({ view: "download" })}>
          <strong>Build a download cart</strong>
          <span>Select files by study, scale and omics</span>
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
          error: error instanceof Error ? error.message : "Could not load annotations",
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
          <span>Published samples</span>
          <strong>{study?.published_samples?.toLocaleString() ?? "—"}</strong>
          <small>Cohort size reported in the data description</small>
        </article>
        <article>
          <span>Indexed matrices</span>
          <strong>{matrices.length}</strong>
          <small>Queryable from the local database</small>
        </article>
        <article>
          <span>Cancer</span>
          <strong>{study ? cancerCode(study) : "—"}</strong>
          <small>Links related benchmark studies</small>
        </article>
        <article>
          <span>Omics types</span>
          <strong>{study?.omics.length ?? 0}</strong>
          <small>mRNA · miRNA · CNV · Methy</small>
        </article>
      </div>
      <section className="content-card">
        <div className="card-heading">
          <div>
            <span>DATA AVAILABILITY · OMICS × SCALE</span>
            <h2>Availability matrix</h2>
          </div>
          <p>Cells show samples × features for indexed matrices; the rest stay available in Download.</p>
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
              ? `${annotation.classes?.length ?? 0} classes · ${annotation.total?.toLocaleString()} samples`
              : study?.task === "clustering"
                ? "No predefined subtype labels"
                : "Evaluation masks generated by missing rate"}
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
                  ? `Samples per cancer type, recovered by joining the official label column ${annotation.column} with the Auxiliary_Resource clinical table on sample id (all ${annotation.total?.toLocaleString()} samples matched).`
                  : `Samples per subtype, read from the official label column ${annotation.column} (${annotation.version} scale). The paper splits ${study?.cancer} by molecular subtype but publishes no mapping from class index to subtype name such as PAM50, so the original indices are kept.`}
              </p>
            </>
          ) : (
            <p>
              {annotationError ||
                annotation?.reason ||
                (annotation?.type === "survival"
                  ? "This task has no predefined subtype labels; clustering is evaluated with SIL and survival separation."
                  : "Loading label file…")}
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
              ? `${annotation.total?.toLocaleString()} survival records`
              : study?.clinical?.records
                ? `${study.clinical.records.toLocaleString()} clinical records`
                : "The official clinical table does not cover this cancer type"}
          </h2>
          {annotation?.type === "survival" ? (
            <>
              <dl className="clinical-stats">
                <div>
                  <dt>Events</dt>
                  <dd>{annotation.events?.toLocaleString() ?? "—"}</dd>
                </div>
                <div>
                  <dt>Censored</dt>
                  <dd>{annotation.censored?.toLocaleString() ?? "—"}</dd>
                </div>
                <div>
                  <dt>Median follow-up</dt>
                  <dd>{annotation.followUp ? annotation.followUp.median.toLocaleString() : "—"}</dd>
                </div>
                <div>
                  <dt>Follow-up range</dt>
                  <dd>
                    {annotation.followUp
                      ? `${annotation.followUp.min.toLocaleString()} – ${annotation.followUp.max.toLocaleString()}`
                      : "—"}
                  </dd>
                </div>
              </dl>
              <p className="chart-caption">
                Fields: {annotation.fields?.join(" · ") || "—"}. Units follow the official survival file.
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
                Clinical annotations for {study.cancer} from the official Auxiliary_Resource. Per-sample fields are searchable by sample id in the knowledge base.
              </p>
            </>
          ) : (
            <p>
              Official clinical annotations are published per cancer type and none cover {study?.cancer}. Missing fields are never estimated.
            </p>
          )}
          <button className="text-button" onClick={() => navigate({ view: "resources" })}>
            View clinical resources →
          </button>
        </section>
        <section className="content-card evidence-card quick-explore-card">
          <span className="section-kicker">LIGHT EXPLORATION</span>
          <h2>Quick biological analysis on this cohort</h2>
          <p>Feature heatmaps, volcano plots, single-gene Kaplan–Meier and enrichment analysis.</p>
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
              <h2>{methods.length} applicable methods</h2>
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
              <h2>Provenance and execution</h2>
            </div>
          </div>
          <p>
            Data files come from the AIBIC/MLOmics release; the official algorithms come from
            Cancer-Multi-Omics-Benchmark. Queries read the local SQLite database, while model training reads the retained raw matrices.
          </p>
          <a
            href="https://github.com/chenzRG/Cancer-Multi-Omics-Benchmark"
            target="_blank"
            rel="noreferrer"
          >
            View official repository ↗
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
          placeholder={features.length ? "Add another…" : "Enter a gene or feature name…"}
          aria-label="Query features"
        />
      </div>
      {draft && suggestions.length > 0 && (
        <div className="suggestion-list">
          {suggestions.map((suggestion) => (
            <button key={suggestion} onClick={() => add(suggestion)}>
              <strong>{suggestion}</strong>
              <span>Indexed in database</span>
            </button>
          ))}
        </div>
      )}
      <small>Up to 20 features; press Enter to add. Prefer names from the current omics index.</small>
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
      setMessage(error instanceof Error ? error.message : "Query failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="portal-page query-page">
      <div className="breadcrumb">
        <button onClick={() => navigate({ view: "studies" })}>Studies</button>
        <span>/</span>
        <strong>Configure query</strong>
      </div>
      <PageTitle
        eyebrow="MULTI-OMICS QUERY"
        title="Configure a multi-omics feature query"
        detail="Pick a study, scale, omics matrices and features; results are read from the local SQLite database."
      />

      <div className="query-layout">
        <main className="query-form-card">
          <section className="query-step">
            <span className="step-number">1</span>
            <div className="step-body">
              <div className="step-heading">
                <div>
                  <h2>Select study and scale</h2>
                  <p>Equivalent to Study and Sample Set in cBioPortal.</p>
                </div>
                <b>REQUIRED</b>
              </div>
              <div className="field-grid">
                <label>
                  <span>Study</span>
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
                  <span>Feature scale</span>
                  <select
                    value={effectiveVersion}
                    onChange={(event) => setVersion(event.target.value)}
                  >
                    {(catalog?.versions ?? []).map((item) => (
                      <option key={item} value={item} disabled={!study?.versions.includes(item)}>
                        {item}
                        {study?.versions.includes(item) ? "" : " (not published)"}
                      </option>
                    ))}
                  </select>
                  {study && study.versions.length < (catalog?.versions.length ?? 3) && (
                    <small className="field-hint">
                      Only the {study.versions.join(" / ")} scale is published for {study.id}.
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
                  <h2>Select omics types</h2>
                  <p>Several indexed matrices can be combined in one query.</p>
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
                            : "Not indexed yet"}
                        </small>
                      </span>
                      <b>{matrix ? "Queryable" : "Import needed"}</b>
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
                  <h2>Enter genes or omics features</h2>
                  <p>Autocomplete uses the local index; no remote CSV is requested.</p>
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
              <strong>Query summary</strong>
              <span>
                {selectedDataset} / {effectiveVersion} ·{" "}
                {modalities.join(" + ") || "No omics selected"} · {features.length} features
              </span>
            </div>
            <button
              className="primary large-button"
              disabled={!ready || !features.length || loading}
              onClick={run}
            >
              {loading ? "Querying database…" : "Run query →"}
            </button>
          </section>
          {message && <div className="query-error">{message}</div>}
          {!ready && modalities.length > 0 && (
            <div className="query-warning">
              <span>!</span>
              <div>
                <strong>Some selected matrices are not indexed</strong>
                <p>Queries never fall back to remote CSV. Import the missing data into the local database first.</p>
              </div>
              <button onClick={() => navigate({ view: "data" })}>Go to Data</button>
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
                <dt>Task</dt>
                <dd>{taskLabels[study?.task ?? "classification"]}</dd>
              </div>
              <div>
                <dt>Scale</dt>
                <dd>{effectiveVersion}</dd>
              </div>
              <div>
                <dt>Indexed</dt>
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
            <h3>How a query works</h3>
            <ol>
              <li><b>1</b><span>Matrices are downloaded once from the published source</span></li>
              <li><b>2</b><span>Features are indexed into SQLite per matrix</span></li>
              <li><b>3</b><span>Queries return real sample values and annotations</span></li>
            </ol>
          </section>
          <section className="quick-example">
            <span>Verified example</span>
            <strong>GS-BRCA / mRNA / PIK3CA</strong>
            <small>671 TCGA samples</small>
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
    { id: "heatmap", label: "Multi-omics heatmap" },
    { id: "summary", label: "Feature summary" },
    { id: "distribution", label: "Distribution" },
    { id: "correlation", label: "Correlation" },
    { id: "samples", label: "Samples" },
    { id: "clinical", label: "Clinical / labels" },
    { id: "download", label: "Download" },
  ];

  return (
    <div className="results-page">
      <section className="result-query-header">
        <button className="modify-query" onClick={() => navigate({ view: "query" })}>
          Modify query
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
          <span>Features matched</span>
          <small>
            {totalValues
              ? Math.round((highDeviation / totalValues) * 100)
              : 0}
            % values |z| ≥ 1
          </small>
        </div>
      </section>
      <nav className="result-tabs" aria-label="Query results">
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
                <span>Sort samples</span>
                <select
                  value={sort}
                  onChange={(event) =>
                    setSort(event.target.value as "original" | "sample" | "value")
                  }
                >
                  <option value="original">Original order</option>
                  <option value="sample">Sample ID</option>
                  <option value="value">By first feature</option>
                </select>
              </label>
              <span>Showing {visibleIndices.length} of {baseSamples.length} samples</span>
              <button onClick={() => downloadResult(result)}>Download CSV</button>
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
                <strong>Normalized value</strong>
                <span><i className="low" />Low / negative</span>
                <span><i className="neutral" />Near zero</span>
                <span><i className="high" />High / positive</span>
                <small>Colors come from the values returned by the database.</small>
              </div>
            </section>
          </>
        )}

        {tab === "summary" && (
          <section className="result-panel">
            <div className="panel-heading">
              <div>
                <span>QUERY SUMMARY</span>
                <h2>Feature statistics</h2>
              </div>
              <p>Statistics are computed at import time and stored in SQLite.</p>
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
                Features not found: {missing.join(", ")}
              </div>
            )}
          </section>
        )}

        {tab === "distribution" && (
          <section className="result-panel">
            <div className="panel-heading">
              <div>
                <span>VALUE DISTRIBUTION</span>
                <h2>Sample distribution</h2>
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
                <h2>Correlation of the first two features</h2>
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
                  <small>{pairCorrelation.pairs.length} valid sample pairs</small>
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
                title="Two matched features required"
                detail="Add a second feature to the query to compute sample-level correlation."
                action={<button className="primary" onClick={() => navigate({ view: "query" })}>Modify query</button>}
              />
            )}
          </section>
        )}

        {tab === "samples" && (
          <section className="result-panel table-panel">
            <div className="panel-heading">
              <div>
                <span>SAMPLE MATRIX</span>
                <h2>Sample values</h2>
              </div>
              <p>Previewing the first 100 samples; the download includes all of them.</p>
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
                <h2>{result.annotations?.type === "labels" ? "Subtype labels" : "Clinical / survival annotations"}</h2>
              </div>
              {result.annotations && (
                <a href={result.annotations.sourceUrl} target="_blank" rel="noreferrer">
                  Official source file ↗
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
                title="No annotations for this query"
                detail="Imputation datasets carry no labels; classification uses subtype labels and clustering uses survival records."
              />
            )}
          </section>
        )}

        {tab === "download" && (
          <section className="result-panel">
            <div className="panel-heading">
              <div>
                <span>EXPORT & PROVENANCE</span>
                <h2>Download and provenance</h2>
              </div>
            </div>
            <div className="download-grid">
              <article>
                <span className="download-icon">CSV</span>
                <div>
                  <strong>Current query matrix</strong>
                  <p>All samples and matched features, with the values returned by the database.</p>
                </div>
                <button className="primary" onClick={() => downloadResult(result)}>
                  Download
                </button>
              </article>
              {result.matrices.map((matrix) => (
                <article key={matrix.modality}>
                  <span className="download-icon source">{matrix.modality}</span>
                  <div>
                    <strong>{matrix.modality} official source matrix</strong>
                    <p>For checking the local database against the published file.</p>
                  </div>
                  <a href={matrix.sourceUrl} target="_blank" rel="noreferrer">
                    Open source file ↗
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
    setBootstrapping("Initializing the official repository…");
    try {
      await api("/api/system/bootstrap", { method: "POST" });
      setBootstrapping("The official repository is ready.");
      loadBoards();
    } catch (error) {
      setBootstrapping(error instanceof Error ? error.message : "Initialization failed");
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
          issues: [error instanceof Error ? error.message : "Could not check the run environment"],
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
      setMessage("Add the missing data and runtime dependencies first.");
      return;
    }
    setMessage("Creating job…");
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
      setMessage("Job submitted. Status and official script logs are kept with the run.");
      await refreshJobs();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create the job");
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
        detail="Pick applicable studies, official methods and metrics for classification, clustering and imputation, then configure a reproducible run."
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
            <div><span>EXPERIMENT SETUP</span><h2>Run configuration</h2></div>
          </div>
          <div className="form-grid">
            <StudyCombobox
              label="Study"
              studies={taskDatasets}
              value={effectiveDataset}
              onChange={setSelectedDataset}
            />
            <label>
              <span>Data scale</span>
              {/* Every scale stays listed so a study publishing only one reads as a
                  property of the data rather than a broken control. */}
              <select value={effectiveVersion} onChange={(event) => setVersion(event.target.value)}>
                {(catalog?.versions ?? []).map((item) => (
                  <option key={item} value={item} disabled={!selected?.versions.includes(item)}>
                    {item}
                    {selected?.versions.includes(item) ? "" : " (not published)"}
                  </option>
                ))}
              </select>
              {selected && selected.versions.length < (catalog?.versions.length ?? 3) && (
                <small className="field-hint">
                  Only the {selected.versions.join(" / ")} scale is published for {selected.id}.
                </small>
              )}
            </label>
            {task === "clustering" && (
              <label>
                <span>Clusters K</span>
                <input type="number" min="2" max="20" value={k} onChange={(event) => setK(Number(event.target.value))} />
              </label>
            )}
            {task === "imputation" && (
              <>
                <label>
                  <span>Omics type</span>
                  <select value={modality} onChange={(event) => setModality(event.target.value)}>
                    {catalog?.omics.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label>
                  <span>Simulated missing rate</span>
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
              <strong>{readiness?.ready ? "Ready to run" : readiness ? "Requirements not met" : "Checking run requirements…"}</strong>
              {readiness?.issues.map((issue) => <small key={issue}>{issue}</small>)}
            </div>
            {readiness && !readiness.ready && readiness.missing_files?.length ? (
              <button className="secondary" onClick={openData}>Go to Data</button>
            ) : null}
          </div>
          <button className="primary wide large-button" onClick={run} disabled={!effectiveMethod || !readiness?.ready}>
            Start official benchmark run
          </button>
          <button className="text-button wide" onClick={openStudy}>View cohort in Studies →</button>
          {message && <div className="inline-message">{message}</div>}
        </section>
        <section className="content-card methods-card">
          <div className="card-heading">
            <div><span>OFFICIAL METHODS</span><h2>Select method</h2></div>
            <b>{catalog?.methods[task].length ?? 0}</b>
          </div>
          <div className="method-type-filter" aria-label="Method type">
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
              <div><span>Applicable studies</span><strong>All {taskDatasets.length} {task} studies</strong></div>
              <div><span>Metrics</span><strong>{catalog?.metrics[task].join(", ")}</strong></div>
              <div className="method-code">
                <span>Published result</span>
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
                    {methodHighlight.metric} {methodHighlight.best.value.toFixed(3)} (best on{" "}
                    {methodHighlight.best.label}, {methodHighlight.count} entries) · Results ↓
                  </button>
                ) : (
                  <strong className="muted">
                    {task === "clustering" ? "No published clustering leaderboard" : "No published result for this method"}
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
            Runs call the official scripts directly. Missing Python, R or CUDA dependencies surface the real error log instead of substitute results.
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
            <div><span>RECENT RUNS</span><h2>Recent benchmark runs</h2></div>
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
            <div><span>LOCAL BENCHMARK RESULTS</span><h2>Local run metrics</h2></div>
            <button className="secondary" onClick={refreshResults}>Refresh results</button>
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
          No local {task} runs yet. Progress and metrics appear here once a run starts.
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
          <div><span>OFFICIAL RESULTS</span><h2>Published baseline results</h2></div>
          <b>SIL · LPS</b>
        </div>
        <p className="section-footnote">
          The paper reports clustering baselines per cohort with SIL and survival log-rank, and publishes no cross-cohort leaderboard.
          Local metrics appear below once the selected method has been run.
        </p>
      </section>
    );
  }

  if (!series) {
    return (
      <section className="content-card official-results-card" id="official-results">
        <div className="card-heading">
          <div><span>OFFICIAL RESULTS</span><h2>Published baseline results</h2></div>
        </div>
        <EmptyState
          title="Published results not loaded"
          detail={
            boards?.message ??
            "The published baselines live in the official benchmark repository. Initialize it to compare methods."
          }
          action={<button className="primary" onClick={onBootstrap}>Initialize official repository</button>}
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
          <h2>Published baseline results</h2>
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
            <span>Missing rate</span>
            <select value={activeRate} onChange={(event) => setRate(event.target.value)}>
              {rates.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        )}
        <div className="metric-switch" aria-label="Metric">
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
            {activeMetric} by method on {activeStudy}
            {task === "imputation" ? ` · ${activeRate} missing` : ""} (
            {lowerIsBetter ? "lower is better" : "higher is better"}; best is {best?.[0]} {best?.[1].toFixed(3)}).
            Source: {boards?.source ?? "the official benchmark repository"}.
          </p>
          <div className="matrix-heading">
            <h3>{activeMetric} across methods and studies</h3>
            <span>Best value per column in bold</span>
          </div>
          <div className="score-matrix-scroll">
            <table className="score-matrix">
              <thead>
                <tr>
                  <th scope="col">Method</th>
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
        <p className="section-footnote">The published leaderboard has no value for this combination.</p>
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
  const [groupA, setGroupA] = useState("");
  const [groupB, setGroupB] = useState("");
  const [clusterCount, setClusterCount] = useState(3);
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
      group_a: groupA,
      group_b: groupB,
    });
    void api<Readiness>("/api/analysis/readiness?" + query)
      .then(setReadiness)
      .catch((error) =>
        setReadiness({
          ready: false,
          issues: [error instanceof Error ? error.message : "Could not check the analysis environment"],
          missing_dependencies: [],
        }),
      );
  }, [selected, effectiveDataset, effectiveVersion, modality, genesText, groupA, groupB]);

  const run = async () => {
    if (!readiness?.ready) {
      setMessage("Import the selected matrices and analysis dependencies first.");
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
          group_a: groupA,
          group_b: groupB,
          k: clusterCount,
        }),
      });
      setMessage("Analysis job submitted. Logs and artifacts are kept with the run.");
      await refreshJobs();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start the analysis");
    }
  };
  return (
    <div className="portal-page">
      <PageTitle
        eyebrow="BIOLOGICAL INTERPRETATION"
        title="Downstream biological analysis"
        detail="Run validated visualization, differential expression, survival, enrichment, GSEA, Cox and pan-cancer workflows."
      />
      <div className="analysis-layout">
        <section className="content-card analysis-catalog">
          <div className="card-heading">
            <div><span>ANALYSIS CATALOG</span><h2>Select analysis</h2></div>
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
          <p>Reference: {selected?.source} · {selected?.engine.toUpperCase()} engine</p>
          <div className="analysis-form-grid">
            <label>
              <span>Study</span>
              <select value={effectiveDataset} onChange={(event) => setDataset(event.target.value)}>
                {availableDatasets.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.name}</option>)}
              </select>
            </label>
            <label>
              <span>Data scale</span>
              <select value={effectiveVersion} onChange={(event) => setVersion(event.target.value)}>
                {selectedDataset?.versions.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>
              <span>Omics type</span>
              <select value={modality} onChange={(event) => setModality(event.target.value)}>
                {catalog?.omics.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>
              <span>P-value cutoff <small>Used when DEGs are selected automatically</small></span>
              <input type="number" min="0.0001" max="1" step="0.01" value={pValue} onChange={(event) => setPValue(Number(event.target.value))} />
            </label>
            {["volcano", "go", "gsea", "pathway", "kegg"].includes(tool) ? (
              <>
                <label>
                  <span>Contrast group A <small>Blank uses the first label</small></span>
                  <input value={groupA} onChange={(event) => setGroupA(event.target.value)} placeholder="0" />
                </label>
                <label>
                  <span>Contrast group B <small>Blank means all other labels</small></span>
                  <input value={groupB} onChange={(event) => setGroupB(event.target.value)} placeholder="1" />
                </label>
              </>
            ) : null}
            {["consensus_clustering", "cluster_tracking"].includes(tool) ? (
              <label>
                <span>Clusters</span>
                <input type="number" min="2" max="10" value={clusterCount} onChange={(event) => setClusterCount(Number(event.target.value))} />
              </label>
            ) : null}
          </div>
          <label>
            <span>Genes of interest <small>Must exist in the current matrix; leave empty to use the top 50 DEGs</small></span>
            <textarea
              value={genesText}
              onChange={(event) => setGenesText(event.target.value)}
              placeholder="TP53, PIK3CA, BRCA1"
            />
          </label>
          <div className={readiness?.ready ? "readiness ready" : "readiness blocked"}>
            <span><StatusDot ok={Boolean(readiness?.ready)} /></span>
            <div>
              <strong>{readiness?.ready ? "Ready to run" : readiness ? "Requirements not met" : "Checking analysis requirements…"}</strong>
              {readiness?.issues.map((issue) => <small key={issue}>{issue}</small>)}
            </div>
            {readiness && !readiness.ready ? <button className="secondary" onClick={openData}>Data</button> : null}
          </div>
          <button className="primary wide" disabled={!readiness?.ready} onClick={run}>Create analysis job</button>
          {message && <div className="inline-message">{message}</div>}
          <div className="resource-chips">
            <strong>Bundled resources</strong>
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
      setMessage(payload.rows.length ? "" : "No matching records");
    } catch (error) {
      setRows([]);
      setMessage(error instanceof Error ? error.message : "Query failed");
    }
  };
  const columns = rows[0] ? Object.keys(rows[0]) : [];
  const table = leaderboards?.[board];

  return (
    <div className="portal-page">
      <PageTitle
        eyebrow="REFERENCE RESOURCES"
        title="Knowledge base and published results"
        detail="Search the official auxiliary resources, or view the baseline results published in the repository README."
      />
      <div className="subtabs">
        <button className={tab === "knowledge" ? "active" : ""} onClick={() => setTab("knowledge")}>Knowledge base</button>
        <button className={tab === "leaderboard" ? "active" : ""} onClick={() => setTab("leaderboard")}>Published leaderboards</button>
      </div>
      {tab === "knowledge" ? (
        <>
          <section className="resource-search-card">
            <div className="source-switch">
              {["STRING", "KEGG", "clinical"].map((item) => (
                <button key={item} className={source === item ? "active" : ""} onClick={() => setSource(item)}>
                  {item === "clinical" ? "Clinical" : item}
                </button>
              ))}
            </div>
            <label>
              <span>⌕</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void search()} placeholder="Enter a gene, mapping id or sample…" />
              <button className="primary" onClick={search}>Search</button>
            </label>
          </section>
          <section className="content-card resource-results">
            <div className="card-heading">
              <div><span>OFFICIAL AUXILIARY RESOURCE</span><h2>{source} results</h2></div>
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
              <EmptyState title="Search the official resources" detail="STRING, KEGG and clinical annotation records appear here." />
            )}
          </section>
        </>
      ) : (
        <>
          <div className="board-switch">
            <button className={board === "classification" ? "active" : ""} onClick={() => setBoard("classification")}>Classification</button>
            <button className={board === "imputation" ? "active" : ""} onClick={() => setBoard("imputation")}>Imputation</button>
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
              <EmptyState title="Leaderboards not available" detail={leaderboards?.message ?? "Initialize the official repository first."} />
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
      .catch((error) => setMessage(error instanceof Error ? error.message : "Could not load the file catalog"));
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
    setMessage(`Started ${cartFiles.length} CSV downloads. The local service caches source files on first download.`);
  };

  return (
    <div className="portal-page download-page">
      <PageTitle
        eyebrow="MLOMICS BENCHMARK PORTAL · DOWNLOAD"
        title="Select data and download from this portal"
        detail="Select real matrices by cancer, task, study, scale and omics. Defaults to Top features and all four omics."
      />
      <div className={filtersOpen ? "download-workspace" : "download-workspace filters-collapsed"}>
        <div className="download-rail">
        <aside className="content-card download-filters">
          <div className="card-heading">
            <div><span>FILTER DATA</span><h2>Filters</h2></div>
            <button className="panel-toggle" onClick={() => setFiltersOpen((open) => !open)}>
              {filtersOpen ? "Collapse" : "Expand"}
            </button>
          </div>
          {filtersOpen && (<>
          <label><span>Task</span><select value={task} onChange={(event) => setTask(event.target.value as "all" | Task)}><option value="all">All tasks</option><option value="classification">Classification</option><option value="clustering">Clustering</option><option value="imputation">Imputation</option></select></label>
          <label><span>Study</span><select value={study} onChange={(event) => setStudy(event.target.value)}><option value="all">All matching studies</option>{studyOptions.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.name}</option>)}</select></label>
          <label><span>Scale</span><select value={scale} onChange={(event) => setScale(event.target.value)}>{["Top", "Aligned", "Original"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <fieldset><legend>Omics</legend>{catalog?.omics.map((modality) => <label key={modality} className={omics.includes(modality) ? "checked" : ""}><input type="checkbox" checked={omics.includes(modality)} onChange={() => toggleOmics(modality)} /><i style={{ background: modalityColors[modality] }} /><span>{modality}</span></label>)}</fieldset>
          <fieldset className="download-cancer-filter"><legend>Cancer (multi-select)</legend>{cancerOptions.map((cancer) => <label key={cancer} className={cancers.includes(cancer) ? "checked" : ""}><input type="checkbox" checked={cancers.includes(cancer)} onChange={() => toggleCancer(cancer)} /><span>{cancer}</span></label>)}</fieldset>
          {(cancers.length > 0 || study !== "all" || task !== "all") && <button className="text-button" onClick={() => { setCancers([]); setStudy("all"); setTask("all"); }}>Clear cohort filters</button>}
          </>)}
          <div className="filter-recap">
            <b>{visible.length}</b> files · Scale {scale} · {omics.length} omics
          </div>
        </aside>

        <aside className="content-card download-cart">
          <div className="card-heading"><div><span>DOWNLOAD CART</span><h2>Selected files</h2></div><b>{cartFiles.length}</b></div>
          <div className="cart-summary">
            <strong>{cartFiles.length} files</strong>
            <span>
              {formatBytes(knownBytes)}
              {unsizedCount > 0 && ` · ${unsizedCount} of unknown size`}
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
                      {file.bytes ? formatBytes(file.bytes) : "Unknown size"}
                    </small>
                  </span>
                  <button onClick={() => toggleCart(file.id)}>Remove</button>
                </div>
              ))}
            </div>
          )}
          {!cartFiles.length && <p className="cart-hint">Select one or more matrices in the file table.</p>}
          <button className="primary wide large-button" disabled={!cartFiles.length} onClick={downloadCart}>Download selected CSV</button>
          {cartFiles.length > 0 && <button className="text-button wide" onClick={() => setCart([])}>Clear cart</button>}
          {message && <div className="inline-message">{message}</div>}
        </aside>
        </div>

        <main className="content-card download-catalog">
          <div className="download-search"><label><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search files or studies…" /></label><span>{visible.length} matching files</span></div>
          <div className="table-scroll">
            <table>
              <thead><tr><th><input type="checkbox" checked={allVisibleSelected} onChange={toggleVisible} aria-label="Select all visible files" /></th><th>Name</th><th>Study</th><th>Cancer</th><th>Task</th><th>Scale</th><th>Omics</th><th>Samples</th><th>Features</th><th>Size</th><th>Format</th></tr></thead>
              <tbody>{visible.map((file) => <tr key={file.id} className={cart.includes(file.id) ? "selected" : ""}><td><input type="checkbox" checked={cart.includes(file.id)} onChange={() => toggleCart(file.id)} aria-label={`Select ${file.name}`} /></td><td><strong>{file.name}</strong><small>{file.local ? "Cached locally" : "Published source"}</small></td><td>{file.dataset}</td><td>{file.cancer}</td><td><span className={"task-badge " + taskClass(file.task)}>{file.task}</span></td><td>{file.version}</td><td><span className="modality-cell"><i style={{ background: modalityColors[file.modality] }} />{file.modality}</span></td><td>{file.samples?.toLocaleString() ?? "—"}</td><td>{file.features?.toLocaleString() ?? "—"}</td><td>{file.bytes ? formatBytes(file.bytes) : "On demand"}</td><td>{file.format}</td></tr>)}</tbody>
            </table>
          </div>
          {!visible.length && (
            <EmptyState
              title="No matching files"
              detail={
                studyScales.length && !studyScales.includes(scale)
                  ? `${study} publishes only the ${studyScales.join(" / ")} scale, but the current filter is ${scale}.`
                  : `No files match the current filter (Scale ${scale}${omics.length < 4 ? " · " + omics.join(" / ") : ""}). Loosen the cancer, task or study filter.`
              }
              action={
                studyScales.length && !studyScales.includes(scale) ? (
                  <button className="primary" onClick={() => setScale(studyScales[0])}>
                    Switch to {studyScales[0]}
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
    setMessage("Creating import job…");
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
      setMessage("Job started. Files are parsed, compressed and indexed into SQLite after download.");
      window.setTimeout(() => void refreshCatalog(), 1000);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Import failed");
    }
  };
  const bootstrap = async () => {
    try {
      await api("/api/system/bootstrap", { method: "POST" });
      setMessage("Official repository initialization started.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Initialization failed");
    }
  };
  const startBatchImport = async () => {
    setMessage("Creating study-level batch import…");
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
      setMessage(`Batch job started: ${studyMatrixMissing} missing matrices will be filled in, indexed ones are skipped.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Batch import failed");
    }
  };

  return (
    <div className="portal-page">
      <PageTitle
        eyebrow="LOCAL DATA ADMINISTRATION"
        title="Data management"
        detail="Paper CSVs are downloaded only on first import; queries use the local SQLite database while official models read the retained raw matrices."
      />
      <div className="data-admin-layout">
        <section className="content-card import-card">
          <div className="card-heading">
            <div><span>IMPORT MATRIX</span><h2>Download and index</h2></div>
          </div>
          <label>
            <span>Study</span>
            <select value={selectedDataset} onChange={(event) => setSelectedDataset(event.target.value)}>
              {catalog?.datasets.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Feature scale</span>
            <select value={effectiveVersion} onChange={(event) => setVersion(event.target.value)}>
              {study?.versions.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <fieldset>
            <legend>Omics matrices</legend>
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
                  <span><strong>{modality}</strong><small>{existing ? "Indexed · re-running refreshes the data" : "Not indexed"}</small></span>
                  {existing && <b>READY</b>}
                </label>
              );
            })}
          </fieldset>
          <button className="primary wide large-button" disabled={!modalities.length} onClick={startImport}>Import selection</button>
          <button className="secondary wide batch-import-button" disabled={!studyMatrixMissing} onClick={startBatchImport}>
            {studyMatrixMissing
              ? `Complete all matrices for this study (${studyMatrixMissing} missing)`
              : "All matrices for this study are indexed"}
          </button>
          <p className="batch-import-note">
            Covers every published scale and all four omics; matrices download in order and a failure does not stop the rest.
          </p>
          {message && <div className="inline-message">{message}</div>}
        </section>
        <aside className="data-admin-side">
          <section className="content-card runtime-card">
            <div className="card-heading"><div><span>RUNTIME</span><h2>Local services</h2></div></div>
            {[
              ["Python API", true],
              ["SQLite", true],
              ["Official repository", catalog?.runtime.benchmark_repository ?? false],
              ["Python runner", catalog?.runtime.python ?? false],
              ["Rscript", catalog?.runtime.rscript ?? false],
              ["Docker", catalog?.runtime.docker ?? false],
            ].map(([label, ok]) => (
              <div key={String(label)}><StatusDot ok={Boolean(ok)} /><span>{label}</span><b>{ok ? "Ready" : "Missing"}</b></div>
            ))}
            <div>
              <StatusDot ok={dependencyStates.length > 0 && readyDependencyCount === dependencyStates.length} />
              <span>Model and analysis dependencies</span>
              <b>{readyDependencyCount} / {dependencyStates.length}</b>
            </div>
            <button className="secondary wide" onClick={bootstrap}>
              {catalog?.runtime.benchmark_repository ? "Update official repository" : "Initialize official repository"}
            </button>
          </section>
          <section className="content-card storage-explain">
            <span className="section-kicker">STORAGE FLOW</span>
            <ol>
              <li><b>1</b><span><strong>Download once</strong><small>AIBIC/MLOmics → data/raw</small></span></li>
              <li><b>2</b><span><strong>Index locally</strong><small>Compressed values → SQLite</small></span></li>
              <li><b>3</b><span><strong>Query instantly</strong><small>Prefix index and exact feature lookup</small></span></li>
            </ol>
          </section>
        </aside>
      </div>
      <section className="content-card registry-card">
        <div className="card-heading">
          <div><span>LOCAL MATRIX REGISTRY</span><h2>Indexed matrices</h2></div>
          <b>{catalog?.matrices.length ?? 0} matrices</b>
        </div>
        {catalog?.matrices.length ? (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Study</th><th>Scale</th><th>Omics</th><th>Samples</th><th>Features</th><th>Imported</th><th>Status</th></tr></thead>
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
          <EmptyState title="No matrices in the database" detail="Choose a study and omics above to run the first import." />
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
      setArtifactError(error instanceof Error ? error.message : "Could not load artifacts");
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
        title="Jobs and results"
        detail="Parameters, progress, status, logs and artifacts for imports, benchmark runs and analyses."
        actions={<button className="secondary" onClick={refreshJobs}>Refresh</button>}
      />
      <section className="content-card jobs-card">
        {jobs.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Status</th><th>Kind</th><th>Study</th><th>Method</th><th>Progress</th><th>Message</th><th>Created</th><th>Log</th><th>Artifacts</th><th>Actions</th></tr>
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
                    <td>{job.log_path ? <a href={apiUrl("/api/jobs/" + job.id + "/log")} target="_blank" rel="noreferrer">Log ↗</a> : "—"}</td>
                    <td>{job.result?.output_dir ? <button className="artifact-trigger" onClick={() => void openArtifacts(job)}>View artifacts</button> : "—"}</td>
                    <td>
                      {["pending", "running"].includes(job.status) ? (
                        <button
                          className="secondary"
                          onClick={async () => {
                            await api("/api/jobs/" + job.id + "/cancel", { method: "POST" });
                            await refreshJobs();
                          }}
                        >
                          Cancel
                        </button>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No jobs yet" detail="Imports, model runs and analyses are all recorded here." />
        )}
      </section>
      {artifactJob && (
        <div className="artifact-modal-backdrop" role="presentation" onMouseDown={closeArtifacts}>
          <section className="artifact-modal" role="dialog" aria-modal="true" aria-labelledby="artifact-modal-title" onMouseDown={(event) => event.stopPropagation()}>
            <header className="artifact-modal-header">
              <div>
                <span>ANALYSIS OUTPUT</span>
                <h2 id="artifact-modal-title">{artifactJob.dataset ?? "Job"} · {artifactJob.method ?? artifactJob.kind}</h2>
                <small>Job {artifactJob.id.slice(0, 12)} · {artifacts.length} files</small>
              </div>
              <button className="artifact-close" aria-label="Close artifacts dialog" onClick={closeArtifacts}>×</button>
            </header>
            {artifactLoading ? (
              <div className="artifact-modal-state"><span className="artifact-spinner" />Loading artifacts…</div>
            ) : artifactError ? (
              <div className="artifact-modal-state error">{artifactError}</div>
            ) : artifacts.length ? (
              <div className="artifact-browser">
                <aside className="artifact-list">
                  <div className="artifact-list-title"><strong>Generated files</strong><small>{formatBytes(artifacts.reduce((total, item) => total + item.bytes, 0))}</small></div>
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
                        <a className="secondary" href={selectedUrl} target="_blank" rel="noreferrer">Open in new tab</a>
                        <a className="primary" href={selectedUrl + "?download=true"}>Download</a>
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
                    <div className="artifact-no-preview"><span>{selectedArtifact.name.split(".").pop()?.toUpperCase()}</span><strong>No inline preview for this file</strong><p>Open it in a new tab, or download it locally.</p></div>
                  ) : null}
                </main>
              </div>
            ) : (
              <div className="artifact-modal-state">This job produced no files.</div>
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
        Data: AIBIC/MLOmics · Methods: Cancer-Multi-Omics-Benchmark ·{" "}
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
              title="No query results yet"
              detail="Choose a study, omics and features, then run the query."
              action={<button className="primary" onClick={() => navigate({ view: "query" })}>Configure query</button>}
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
      {view === "agent" && <AgentCenter apiBase={API_BASE} />}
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
