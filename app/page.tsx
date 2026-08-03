"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  COHORTS,
  MODALITIES,
  type Cohort,
  type DatasetVersion,
  type Modality,
} from "../lib/mlomics";

type MatrixRow = { feature: string; values: Array<number | null> };
type MatrixResult = {
  modality: Modality;
  path: string;
  url: string;
  sampleIds: string[];
  rows: MatrixRow[];
  missing: string[];
  bytesRead: number;
};
type LabelAnnotations = { type: "labels"; path: string; url: string; labels: string[] };
type SurvivalAnnotations = {
  type: "survival";
  path: string;
  url: string;
  records: Array<{ sampleId: string; eventObserved: number; survivalDays: number }>;
};
type QueryResult = {
  cohort: Cohort;
  version: DatasetVersion;
  requestedFeatures: string[];
  matrices: MatrixResult[];
  annotations: LabelAnnotations | SurvivalAnnotations | null;
  elapsedMs: number;
  fetchedAt: string;
  provenance: { dataset: string; repository: string; paper: string; license: string };
};
type ViewId = "heatmap" | "distribution" | "correlation" | "clinical" | "raw";

const versionNotes: Record<DatasetVersion, string> = {
  Top: "论文筛选后的 5,000 个特征，适合交互检索",
  Aligned: "四种组学样本与特征对齐版本",
  Original: "论文发布的原始预处理矩阵",
};

const modalityColors: Record<Modality, string> = {
  mRNA: "#087f78",
  miRNA: "#8a5a91",
  CNV: "#e7a43b",
  Methy: "#377dbe",
};

const views: Array<{ id: ViewId; label: string }> = [
  { id: "heatmap", label: "样本热图" },
  { id: "distribution", label: "数值分布" },
  { id: "correlation", label: "组学相关性" },
  { id: "clinical", label: "标签 / 生存" },
  { id: "raw", label: "原始值" },
];

function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>;
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function stats(values: Array<number | null>) {
  const valid = values.filter((value): value is number => value !== null && Number.isFinite(value));
  if (!valid.length) return { n: 0, missing: values.length, min: 0, max: 0, mean: 0, median: 0 };
  const sorted = [...valid].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return {
    n: valid.length,
    missing: values.length - valid.length,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    mean: valid.reduce((sum, value) => sum + value, 0) / valid.length,
    median,
  };
}

function histogram(values: Array<number | null>, binCount = 18) {
  const valid = values.filter((value): value is number => value !== null && Number.isFinite(value));
  if (!valid.length) return Array.from({ length: binCount }, () => 0);
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  if (min === max) return Array.from({ length: binCount }, (_, index) => index === Math.floor(binCount / 2) ? valid.length : 0);
  const bins = Array.from({ length: binCount }, () => 0);
  valid.forEach((value) => {
    const index = Math.min(binCount - 1, Math.floor(((value - min) / (max - min)) * binCount));
    bins[index] += 1;
  });
  return bins;
}

function pearson(a: Array<number | null>, b: Array<number | null>) {
  const pairs: Array<[number, number]> = [];
  for (let index = 0; index < Math.min(a.length, b.length); index += 1) {
    if (a[index] !== null && b[index] !== null) pairs.push([a[index] as number, b[index] as number]);
  }
  if (pairs.length < 3) return null;
  const meanA = pairs.reduce((sum, pair) => sum + pair[0], 0) / pairs.length;
  const meanB = pairs.reduce((sum, pair) => sum + pair[1], 0) / pairs.length;
  let numerator = 0;
  let denominatorA = 0;
  let denominatorB = 0;
  pairs.forEach(([x, y]) => {
    numerator += (x - meanA) * (y - meanB);
    denominatorA += (x - meanA) ** 2;
    denominatorB += (y - meanB) ** 2;
  });
  const denominator = Math.sqrt(denominatorA * denominatorB);
  return denominator ? numerator / denominator : null;
}

function valueColor(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "#edf0f1";
  const clipped = Math.max(-2.5, Math.min(2.5, value));
  const strength = Math.abs(clipped) / 2.5;
  if (clipped >= 0) return `color-mix(in srgb, #d95f4b ${25 + strength * 70}%, #fff)`;
  return `color-mix(in srgb, #2878aa ${25 + strength * 70}%, #fff)`;
}

function Heatmap({ result, page, setPage }: { result: QueryResult; page: number; setPage: (page: number) => void }) {
  const rows = result.matrices.flatMap((matrix) => matrix.rows.map((row) => ({ ...row, matrix })));
  const baseSamples = result.matrices[0]?.sampleIds ?? [];
  const pageSize = 48;
  const pages = Math.max(1, Math.ceil(baseSamples.length / pageSize));
  const samples = baseSamples.slice(page * pageSize, (page + 1) * pageSize);

  return (
    <section className="analysis-panel">
      <div className="section-heading">
        <div><span className="eyebrow">REAL SAMPLE VALUES</span><h2>真实样本 × 特征热图</h2></div>
        <div className="heatmap-scale"><span>低</span><i /><span>0</span><b /><span>高</span></div>
      </div>
      {rows.length ? (
        <div className="heatmap-wrap">
          <div className="heatmap-axis"><span>组学 / 特征</span><span>{samples[0]} — {samples[samples.length - 1]}</span></div>
          {rows.map(({ feature, values, matrix }) => {
            const indexBySample = new Map(matrix.sampleIds.map((sample, index) => [sample, index]));
            return (
              <div className="heatmap-row" key={`${matrix.modality}-${feature}`}>
                <div className="row-label"><i style={{ background: modalityColors[matrix.modality] }} /><strong>{feature}</strong><small>{matrix.modality}</small></div>
                <div className="heatmap-cells" style={{ "--cell-count": samples.length } as CSSProperties}>
                  {samples.map((sample) => {
                    const value = values[indexBySample.get(sample) ?? -1] ?? null;
                    return <span key={sample} style={{ background: valueColor(value) }} title={`${sample}\n${matrix.modality} · ${feature}: ${value === null ? "缺失" : value}`} />;
                  })}
                </div>
              </div>
            );
          })}
          <div className="sample-pagination">
            <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}>← 上一组</button>
            <span>第 {page + 1} / {pages} 组 · 共 {baseSamples.length} 个样本</span>
            <button onClick={() => setPage(Math.min(pages - 1, page + 1))} disabled={page >= pages - 1}>下一组 →</button>
          </div>
        </div>
      ) : <EmptyState text="所选组学中没有命中任何特征。" />}
    </section>
  );
}

function Distribution({ result }: { result: QueryResult }) {
  const rows = result.matrices.flatMap((matrix) => matrix.rows.map((row) => ({ ...row, modality: matrix.modality })));
  return (
    <section className="analysis-panel">
      <div className="section-heading"><div><span className="eyebrow">OBSERVED DISTRIBUTION</span><h2>标准化数值分布</h2></div><span className="section-note">柱高由返回的全部真实样本计算</span></div>
      <div className="distribution-grid">
        {rows.map((row) => {
          const summary = stats(row.values);
          const bins = histogram(row.values);
          const maxBin = Math.max(...bins, 1);
          return (
            <article className="distribution-card" key={`${row.modality}-${row.feature}`}>
              <div className="distribution-title"><i style={{ background: modalityColors[row.modality] }} /><div><strong>{row.feature}</strong><small>{row.modality}</small></div><span>n = {summary.n}</span></div>
              <div className="histogram" aria-label={`${row.feature} 的真实数值直方图`}>
                {bins.map((count, index) => <i key={index} style={{ height: `${Math.max(2, count / maxBin * 100)}%`, background: modalityColors[row.modality] }} title={`${count} 个样本`} />)}
              </div>
              <div className="stat-line"><span>最小值 <b>{summary.min.toFixed(3)}</b></span><span>中位数 <b>{summary.median.toFixed(3)}</b></span><span>均值 <b>{summary.mean.toFixed(3)}</b></span><span>最大值 <b>{summary.max.toFixed(3)}</b></span></div>
              {summary.missing > 0 && <small className="missing-note">{summary.missing} 个缺失值</small>}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Correlation({ result }: { result: QueryResult }) {
  const baseSamples = result.matrices[0]?.sampleIds ?? [];
  const rows = result.matrices.flatMap((matrix) => {
    const index = new Map(matrix.sampleIds.map((sample, sampleIndex) => [sample, sampleIndex]));
    return matrix.rows.map((row) => ({
      label: `${matrix.modality} · ${row.feature}`,
      values: baseSamples.map((sample) => row.values[index.get(sample) ?? -1] ?? null),
    }));
  });

  if (rows.length < 2) return <section className="analysis-panel"><EmptyState text="至少需要命中两个“组学 × 特征”组合才能计算相关性。" /></section>;
  return (
    <section className="analysis-panel correlation-panel">
      <div className="section-heading"><div><span className="eyebrow">PAIRWISE PEARSON R</span><h2>跨特征相关矩阵</h2></div><span className="section-note">按相同 TCGA 样本 ID 对齐</span></div>
      <div className="correlation-table" style={{ "--matrix-size": rows.length } as CSSProperties}>
        <span />
        {rows.map((row) => <strong key={`head-${row.label}`} title={row.label}>{row.label}</strong>)}
        {rows.map((rowA, rowIndex) => (
          <div className="correlation-row" key={rowA.label}>
            <strong title={rowA.label}>{rowA.label}</strong>
            {rows.map((rowB, columnIndex) => {
              const value = rowIndex === columnIndex ? 1 : pearson(rowA.values, rowB.values);
              const color = value === null ? "#eef1f2" : valueColor(value * 2.5);
              return <span key={rowB.label} style={{ background: color }} title={`${rowA.label} × ${rowB.label}: ${value?.toFixed(4) ?? "NA"}`}>{value?.toFixed(2) ?? "—"}</span>;
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

function kmPath(records: Array<{ survivalDays: number; eventObserved: number }>, width = 620, height = 270) {
  if (!records.length) return "";
  const left = 42;
  const top = 18;
  const bottom = height - 34;
  const right = width - 14;
  const maxTime = Math.max(...records.map((record) => record.survivalDays), 1);
  const sorted = [...records].sort((a, b) => a.survivalDays - b.survivalDays);
  let atRisk = sorted.length;
  let survival = 1;
  let path = `M ${left} ${top}`;
  const times = [...new Set(sorted.map((record) => record.survivalDays))];
  times.forEach((time) => {
    const atTime = sorted.filter((record) => record.survivalDays === time);
    const events = atTime.reduce((sum, record) => sum + (record.eventObserved ? 1 : 0), 0);
    const x = left + (time / maxTime) * (right - left);
    const yBefore = top + (1 - survival) * (bottom - top);
    path += ` H ${x}`;
    if (events > 0 && atRisk > 0) {
      survival *= 1 - events / atRisk;
      const yAfter = top + (1 - survival) * (bottom - top);
      path += ` V ${yAfter}`;
    } else {
      path += ` V ${yBefore}`;
    }
    atRisk -= atTime.length;
  });
  return path;
}

function Clinical({ result }: { result: QueryResult }) {
  const annotations = result.annotations;
  if (!annotations) return <section className="analysis-panel"><EmptyState text="该数据目录没有可读取的标签或生存表。" /></section>;
  if (annotations.type === "labels") {
    const counts = annotations.labels.reduce<Record<string, number>>((acc, label) => ({ ...acc, [label]: (acc[label] ?? 0) + 1 }), {});
    const max = Math.max(...Object.values(counts), 1);
    return (
      <section className="analysis-panel">
        <div className="section-heading"><div><span className="eyebrow">PAPER-PROVIDED LABELS</span><h2>分类标签构成</h2></div><a href={annotations.url} target="_blank" rel="noreferrer">打开标签源文件 ↗</a></div>
        <p className="data-caveat">论文文件仅给出数字标签，未在数据表中附带亚型名称，因此平台保留 Class 0–{Object.keys(counts).length - 1}，不擅自映射临床名称。</p>
        <div className="label-bars">
          {Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)).map(([label, count]) => (
            <div key={label}><strong>Class {label}</strong><span><i style={{ width: `${count / max * 100}%` }} /></span><b>{count}</b><small>{(count / annotations.labels.length * 100).toFixed(1)}%</small></div>
          ))}
        </div>
      </section>
    );
  }

  const first = result.matrices.find((matrix) => matrix.rows.length)?.rows[0];
  const matrix = result.matrices.find((item) => item.rows.includes(first as MatrixRow));
  if (!first || !matrix) return <section className="analysis-panel"><EmptyState text="已读取真实生存表；命中特征后可按中位数分组绘制 Kaplan–Meier 曲线。" /></section>;
  const valueBySample = new Map(matrix.sampleIds.map((sample, index) => [sample, first.values[index]]));
  const joined = annotations.records.flatMap((record) => {
    const value = valueBySample.get(record.sampleId);
    return typeof value === "number" ? [{ ...record, value }] : [];
  });
  const cutoff = stats(joined.map((row) => row.value)).median;
  const low = joined.filter((row) => row.value <= cutoff);
  const high = joined.filter((row) => row.value > cutoff);
  const maxDays = Math.max(...joined.map((row) => row.survivalDays), 1);
  return (
    <section className="analysis-panel">
      <div className="section-heading"><div><span className="eyebrow">REAL SURVIVAL RECORDS</span><h2>{first.feature} 中位数分层生存曲线</h2></div><a href={annotations.url} target="_blank" rel="noreferrer">打开生存源文件 ↗</a></div>
      <p className="data-caveat">曲线由论文 survival_{result.cohort.id}.csv 现场计算；分组阈值为 {cutoff.toFixed(4)}。平台未计算显著性，因此不展示虚构 p 值。</p>
      <div className="survival-layout">
        <svg className="km-chart" viewBox="0 0 620 270" role="img" aria-label="真实 Kaplan–Meier 生存曲线">
          <line x1="42" y1="18" x2="42" y2="236" />
          <line x1="42" y1="236" x2="606" y2="236" />
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => <g key={tick}><line x1="38" y1={18 + tick * 218} x2="606" y2={18 + tick * 218} className="grid-line" /><text x="7" y={23 + tick * 218}>{(1 - tick).toFixed(2)}</text></g>)}
          <text x="280" y="263">随访天数（最长 {maxDays} 天）</text>
          <path d={kmPath(low)} className="km-low" />
          <path d={kmPath(high)} className="km-high" />
        </svg>
        <div className="km-legend">
          <span><i className="km-low-key" /><strong>低值组</strong><b>n={low.length}</b><small>{low.reduce((sum, row) => sum + row.eventObserved, 0)} 个事件</small></span>
          <span><i className="km-high-key" /><strong>高值组</strong><b>n={high.length}</b><small>{high.reduce((sum, row) => sum + row.eventObserved, 0)} 个事件</small></span>
          <span className="km-source">共同样本 {joined.length} / 生存表 {annotations.records.length}</span>
        </div>
      </div>
    </section>
  );
}

function RawTable({ result }: { result: QueryResult }) {
  const samples = result.matrices[0]?.sampleIds.slice(0, 50) ?? [];
  const rows = result.matrices.flatMap((matrix) => matrix.rows.map((row) => ({ matrix, row })));
  return (
    <section className="analysis-panel raw-panel">
      <div className="section-heading"><div><span className="eyebrow">UNMODIFIED RESPONSE VALUES</span><h2>原始返回值预览</h2></div><span className="section-note">前 50 个样本 · 导出包含全部样本</span></div>
      <div className="raw-table-wrap"><table><thead><tr><th>TCGA 样本 ID</th>{rows.map(({ matrix, row }) => <th key={`${matrix.modality}-${row.feature}`}>{matrix.modality}<small>{row.feature}</small></th>)}</tr></thead><tbody>
        {samples.map((sample) => <tr key={sample}><td>{sample}</td>{rows.map(({ matrix, row }) => { const index = matrix.sampleIds.indexOf(sample); const value = index >= 0 ? row.values[index] : null; return <td key={`${matrix.modality}-${row.feature}`}>{value === null ? "NA" : value}</td>; })}</tr>)}
      </tbody></table></div>
    </section>
  );
}

function EmptyState({ text }: { text: string }) {
  return <div className="empty-state"><span>∿</span><strong>暂无可绘制结果</strong><p>{text}</p></div>;
}

export default function Home() {
  const [selectedId, setSelectedId] = useState("BRCA");
  const [cohortSearch, setCohortSearch] = useState("");
  const [version, setVersion] = useState<DatasetVersion>("Top");
  const [modalities, setModalities] = useState<Modality[]>(["mRNA"]);
  const [features, setFeatures] = useState(["C1orf210", "PIK3CA"]);
  const [featureDraft, setFeatureDraft] = useState("");
  const [globalDraft, setGlobalDraft] = useState("");
  const [activeView, setActiveView] = useState<ViewId>("heatmap");
  const [result, setResult] = useState<QueryResult | null>(null);
  const [querying, setQuerying] = useState(false);
  const [notice, setNotice] = useState("等待真实数据查询");
  const [error, setError] = useState("");
  const [samplePage, setSamplePage] = useState(0);
  const globalInput = useRef<HTMLInputElement>(null);

  const selected = COHORTS.find((cohort) => cohort.id === selectedId) ?? COHORTS[0];
  const filteredCohorts = useMemo(() => {
    const term = cohortSearch.trim().toLocaleLowerCase();
    return COHORTS.filter((cohort) => `${cohort.id} ${cohort.name} ${cohort.english}`.toLocaleLowerCase().includes(term));
  }, [cohortSearch]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === "k") {
        event.preventDefault();
        globalInput.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const addFeature = (raw = featureDraft) => {
    const feature = raw.trim();
    if (feature && !features.some((item) => item.toLocaleLowerCase() === feature.toLocaleLowerCase()) && features.length < 8) {
      setFeatures([...features, feature]);
    }
    setFeatureDraft("");
  };

  const handleGlobalSearch = () => {
    const term = globalDraft.trim();
    if (!term) return;
    const cohort = COHORTS.find((item) => item.id.toLocaleLowerCase() === term.toLocaleLowerCase() || item.name.includes(term));
    if (cohort) {
      setSelectedId(cohort.id);
      setResult(null);
      setNotice(`已切换到 ${cohort.id}；点击运行查询读取真实文件`);
    } else {
      addFeature(term);
      setNotice(`已把 ${term} 加入特征列表`);
    }
    setGlobalDraft("");
  };

  const runQuery = async () => {
    setQuerying(true);
    setError("");
    setNotice("正在流式读取 AIBIC/MLOmics 官方 CSV…");
    setSamplePage(0);
    try {
      const response = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cohort: selected.id, version, modalities, features }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "查询失败");
      const nextResult = payload as QueryResult;
      setResult(nextResult);
      const hits = nextResult.matrices.reduce((sum, matrix) => sum + matrix.rows.length, 0);
      const missing = nextResult.matrices.reduce((sum, matrix) => sum + matrix.missing.length, 0);
      setNotice(`真实数据已返回：${hits} 个命中${missing ? `，${missing} 个未命中` : ""} · ${nextResult.elapsedMs} ms`);
    } catch (queryError) {
      const message = queryError instanceof Error ? queryError.message : "查询失败";
      setError(message);
      setNotice("查询未完成；没有使用替代或模拟数据");
    } finally {
      setQuerying(false);
    }
  };

  const exportCsv = () => {
    if (!result || !result.matrices.length) return;
    const samples = result.matrices[0].sampleIds;
    const rows = result.matrices.flatMap((matrix) => matrix.rows.map((row) => ({ matrix, row })));
    const lines = [
      ["sample_id", ...rows.map(({ matrix, row }) => `${matrix.modality}:${row.feature}`)].join(","),
      ...samples.map((sample) => [sample, ...rows.map(({ matrix, row }) => {
        const index = matrix.sampleIds.indexOf(sample);
        return index >= 0 && row.values[index] !== null ? String(row.values[index]) : "NA";
      })].join(",")),
    ];
    const href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = href;
    link.download = `${result.cohort.id}-${result.version}-MLOmics-real-values.csv`;
    link.click();
    URL.revokeObjectURL(href);
    setNotice("已导出本次查询的全部真实返回值");
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#main"><BrandMark /><span><strong>MLOmics</strong><small>Data Explorer</small></span></a>
        <label className="global-search"><span>⌕</span><input ref={globalInput} value={globalDraft} onChange={(event) => setGlobalDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && handleGlobalSearch()} placeholder="输入癌种代码或特征名，回车检索" /><kbd>⌘ K</kbd></label>
        <nav className="top-actions"><a href="https://www.nature.com/articles/s41597-025-05235-x" target="_blank" rel="noreferrer">论文 ↗</a><a href="https://huggingface.co/datasets/AIBIC/MLOmics" target="_blank" rel="noreferrer">官方数据 ↗</a><button className="export-button" onClick={exportCsv} disabled={!result}>↓ 导出真实值</button></nav>
      </header>

      <aside className="sidebar">
        <div className="sidebar-heading"><span className="eyebrow">PAPER COHORTS</span><strong>论文主队列</strong><span>{COHORTS.length}</span></div>
        <label className="cohort-search"><span>⌕</span><input value={cohortSearch} onChange={(event) => setCohortSearch(event.target.value)} placeholder="筛选癌种…" /></label>
        <div className="cohort-section-label"><span>癌种 / 任务</span><span>对齐样本</span></div>
        <div className="cohort-list">
          {filteredCohorts.map((cohort) => <button key={cohort.id} className={`cohort-item ${selectedId === cohort.id ? "is-active" : ""}`} onClick={() => { setSelectedId(cohort.id); setResult(null); setNotice(`${cohort.id} 已选择；尚未查询`); }}><span className="cohort-code">{cohort.id}</span><span><strong>{cohort.name}</strong><small>{cohort.task === "classification" ? `已知亚型 · ${cohort.classes} 类` : `生存聚类 · ${cohort.events} 事件`}</small></span><b>{cohort.samples}</b></button>)}
        </div>
        <div className="sidebar-source"><BrandMark /><div><strong>AIBIC/MLOmics</strong><small>Hugging Face 官方仓库</small></div><span><i />按需读取</span></div>
      </aside>

      <main id="main" className="workspace">
        <section className="study-hero">
          <div><div className="breadcrumbs"><span>MLOmics</span><i>/</i><span>{selected.task === "classification" ? "Classification" : "Clustering"}</span><i>/</i><b>{selected.id}</b></div><div className="study-title-row"><span className="study-avatar">{selected.id.slice(0, 2)}</span><div><h1>{selected.name}</h1><p>{selected.english} · 论文发布的 TCGA 多组学队列</p></div></div></div>
          <div className="study-tags"><span>真实对齐样本 {selected.samples}</span><span>{selected.task === "classification" ? "数字分类标签" : "含生存时间与结局"}</span><span>CC BY 4.0</span></div>
        </section>

        <section className="query-builder">
          <div className="query-intro"><span>01</span><div><h2>定义真实数据查询</h2><p>查询会直接读取论文作者发布的 CSV</p></div></div>
          <label className="select-field"><span>数据版本</span><select value={version} onChange={(event) => setVersion(event.target.value as DatasetVersion)}><option>Top</option><option>Aligned</option><option>Original</option></select><small>{versionNotes[version]}</small></label>
          <div className="feature-field"><label>特征名 <span>{features.length}/8</span></label><div className="feature-input">{features.map((feature) => <button key={feature} onClick={() => setFeatures(features.filter((item) => item !== feature))}>{feature}<span>×</span></button>)}<input value={featureDraft} onChange={(event) => setFeatureDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === ",") { event.preventDefault(); addFeature(); } }} placeholder="基因或 miRNA…" /></div><small>真实示例：C1orf210、PIK3CA；miRNA 示例：hsa.mir.18a</small></div>
          <fieldset className="modality-field"><legend>组学矩阵</legend><div>{MODALITIES.map((modality) => { const checked = modalities.includes(modality.id); return <label key={modality.id} className={checked ? "is-checked" : ""}><input type="checkbox" checked={checked} onChange={() => setModalities(checked ? modalities.filter((item) => item !== modality.id) : [...modalities, modality.id])} /><i style={{ background: modalityColors[modality.id] }} />{modality.label}</label>; })}</div><small>多选会并行读取多个官方矩阵</small></fieldset>
          <button className="run-query" onClick={runQuery} disabled={querying || !features.length || !modalities.length}>{querying ? <i className="spinner" /> : <span>→</span>}{querying ? "读取真实数据" : "运行查询"}</button>
        </section>

        <div className={`status-strip ${error ? "is-error" : ""}`} role="status"><i />{notice}{error && <strong>{error}</strong>}</div>

        {!result ? (
          <section className="welcome-grid">
            <article className="welcome-main"><span className="eyebrow">NO SIMULATED VALUES</span><h2>这个版本不再生成任何演示数字</h2><p>选择队列、数据版本、组学和特征后，服务器会从 <b>AIBIC/MLOmics</b> 官方仓库流式定位相应行。查不到就明确返回“未命中”，不会补随机数。</p><div className="data-flow"><span><i>1</i>浏览器查询<small>队列 + 特征</small></span><b>→</b><span><i>2</i>服务端流式扫描<small>官方 CSV</small></span><b>→</b><span><i>3</i>真实值可视化<small>带源文件链接</small></span></div></article>
            <article className="welcome-card"><span>14</span><strong>主分析队列</strong><small>5 个分类 + 9 个聚类</small></article><article className="welcome-card"><span>4</span><strong>组学类型</strong><small>mRNA / miRNA / CNV / Methy</small></article><article className="welcome-card"><span>3</span><strong>数据版本</strong><small>Top / Aligned / Original</small></article><article className="source-card"><strong>可审计来源</strong><a href="https://huggingface.co/datasets/AIBIC/MLOmics" target="_blank" rel="noreferrer">数据集 AIBIC/MLOmics ↗</a><a href="https://github.com/chenzRG/Cancer-Multi-Omics-Benchmark" target="_blank" rel="noreferrer">基准代码仓库 ↗</a><a href="https://www.nature.com/articles/s41597-025-05235-x" target="_blank" rel="noreferrer">Scientific Data 论文 ↗</a></article>
          </section>
        ) : (
          <>
            <section className="result-metrics"><article><span>文件样本</span><strong>{result.matrices[0]?.sampleIds.length ?? 0}</strong><small>从 CSV 表头实时读取</small></article><article><span>命中组合</span><strong>{result.matrices.reduce((sum, matrix) => sum + matrix.rows.length, 0)}</strong><small>组学 × 特征</small></article><article><span>本次读取</span><strong>{formatBytes(result.matrices.reduce((sum, matrix) => sum + matrix.bytesRead, 0))}</strong><small>找到全部特征后提前停止</small></article><article><span>服务端耗时</span><strong>{result.elapsedMs}<em> ms</em></strong><small>{new Date(result.fetchedAt).toLocaleString("zh-CN")}</small></article></section>
            <section className="provenance-bar"><div><i /><span><strong>本次结果来自官方原始文件</strong><small>{result.matrices.map((matrix) => matrix.path).join(" · ")}</small></span></div><div>{result.matrices.flatMap((matrix) => matrix.missing.map((feature) => `${matrix.modality}: ${feature}`)).map((item) => <span className="missing-chip" key={item}>未命中 {item}</span>)}</div><a href={result.provenance.repository} target="_blank" rel="noreferrer">核对数据源 ↗</a></section>
            <nav className="analysis-tabs">{views.map((view) => <button key={view.id} className={activeView === view.id ? "is-active" : ""} onClick={() => setActiveView(view.id)}>{view.label}</button>)}</nav>
            {activeView === "heatmap" && <Heatmap result={result} page={samplePage} setPage={setSamplePage} />}
            {activeView === "distribution" && <Distribution result={result} />}
            {activeView === "correlation" && <Correlation result={result} />}
            {activeView === "clinical" && <Clinical result={result} />}
            {activeView === "raw" && <RawTable result={result} />}
          </>
        )}

        <footer className="workspace-footer"><span>MLOmics Data Explorer</span><p>结果仅来自论文数据集；连续值不被伪装成突变事件。当前查询层按需扫描官方文件并使用平台缓存。</p><span>Data: AIBIC/MLOmics · CC BY 4.0</span></footer>
      </main>
    </div>
  );
}
