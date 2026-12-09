// Design prototype. Workflows are scripted against a snapshot of real local data;
// in the product each step is a call to the matching MCP tool via /api/agent/chat.

const $ = (selector, root = document) => root.querySelector(selector);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fmt = (n) => Number(n).toLocaleString(state.lang === "zh" ? "zh-CN" : "en-US");
const f3 = (n) => Number(n).toFixed(3);

function savedLang() {
  try {
    const saved = localStorage.getItem("mlomics-lang");
    if (saved === "zh" || saved === "en") return saved;
  } catch (_) { /* private mode */ }
  return "zh";
}

function clip(text) {
  return text.length > 52 ? text.slice(0, 50) + "…" : text;
}

function statusMark(status) {
  const dot = { completed: "ok", running: "run", queued: "" }[status] ?? "fail";
  return `<span class="status ${status}"><i class="dot ${dot}"></i>${tr(status)}</span>`;
}

function el(html) {
  const template = document.createElement("template");
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

function familyOf(method) {
  const found = window.METHODS.find((item) => item.id === method);
  if (found) return found.family;
  return window.EXTERNAL.includes(method) ? "external" : "external";
}

const state = {
  mode: "auto",
  busy: false,
  lang: savedLang(),
  epoch: 0,
  titleSource: null,
  selected: "BRCA",
  track: "phenotype",
  tokens: [
    { kind: "cohort", label: "BRCA" },
    { kind: "view", label: "Top" },
  ],
  tabs: [{ id: "home", title: "Portal overview", render: renderLanding }],
  active: "home",
  lastNavView: "home",
};
window.state = state;

let runEpoch = 0;
let pendingGate = null;
let resourceFilter = "";
const fresh = () => runEpoch === state.epoch;

const log = $("#log");
const input = $("#input");

/* ---------- Workspace ---------- */

const NAV_GROUP_OF = {
  home: "home",
  studies: "home",
  overview: "home",
  query: "query",
  analysis: "query",
  runs: "query",
  benchmark: "benchmark",
  downloads: "downloads",
  resources: "downloads",
};

function navGroupForView(id) {
  if (NAV_GROUP_OF[id]) return NAV_GROUP_OF[id];
  if (id && (id.startsWith("task-") || id === "compare")) return "benchmark";
  if (id && (id === "volcano" || id === "go" || id.startsWith("job-") || id.startsWith("run-") || id.startsWith("pipeline-") || id === "fig5d-pca")) return "query";
  if (id === "labels") return "downloads";
  return "home";
}

function renderTabs() {
  const tabs = $("#tabs");
  tabs.innerHTML = "";
  const isNavView = (id) => Boolean(NAV_GROUP_OF[id]);
  const artifacts = state.tabs.filter((tab) => !isNavView(tab.id));
  if (!artifacts.length || state.active === "home") {
    tabs.hidden = true;
    return;
  }
  tabs.hidden = false;
  for (const tab of artifacts) {
    const button = el(`<button type="button" class="tab${tab.id === state.active ? " active" : ""}"><span>${tr(tab.title)}</span><i class="tab-close" role="button" aria-label="${tr("Close")}">×</i></button>`);
    button.onclick = (event) => {
      if (event.target.closest(".tab-close")) {
        event.stopPropagation();
        state.tabs = state.tabs.filter((t) => t.id !== tab.id);
        if (state.active === tab.id) {
          const nextArtifact = [...state.tabs].reverse().find((t) => !isNavView(t.id));
          if (nextArtifact) showTab(nextArtifact.id);
          else openView(state.lastNavView || "home");
        } else {
          renderTabs();
        }
        return;
      }
      showTab(tab.id);
    };
    tabs.append(button);
  }
  tabs.append(el('<span class="spacer"></span>'));
}

function showTab(id) {
  state.active = id;
  renderTabs();
  const pane = $("#pane");
  pane.innerHTML = "";
  pane.scrollTop = 0;
  const tab = state.tabs.find((item) => item.id === id);
  if (tab) {
    if (id !== "overview" && id !== "home" && id !== "studies") {
      const head = el('<header class="view-title"><h1></h1></header>');
      $("h1", head).textContent = tr(tab.title);
      pane.append(head);
    }
    tab.render(pane);
    if (id === "overview") atlasOverview(pane);
    if (id === "studies" && typeof atlasStudies === "function") atlasStudies(pane);
    if (id === "benchmark" && typeof atlasBenchmark === "function") atlasBenchmark(pane);
    if (id === "analysis" && typeof atlasAnalysis === "function") atlasAnalysis(pane);
    if (id === "resources" && typeof atlasResources === "function") atlasResources(pane);
    if (typeof window.renderSectionSubnav === "function") window.renderSectionSubnav(pane, id);
  }
  const activeGroup = navGroupForView(id);
  document.querySelectorAll("#nav a").forEach((link) => link.classList.toggle("active", link.dataset.view === activeGroup));
  if (typeof syncAgentPlacement === "function") syncAgentPlacement(id);
}

function openArtifact(id, title, render) {
  if (state.busy && !fresh()) return;
  if (!state.busy && typeof showAgent === "function") showAgent(false);
  if (!state.tabs.some((tab) => tab.id === id)) state.tabs.push({ id, title, render });
  showTab(id);
}

/* ---------- Overview ---------- */

function renderOverview(pane) {
  const t = window.TOTALS;
  const indexed = window.COHORTS.filter((c) => c.indexed.length > 0).length;

  pane.append(el(`
    <section class="kpis">
      <div><span>${tr("Cancer cohorts")}</span><strong>${t.cancers}</strong><small>${tr("6 molecular categories · 4 matrix views")}</small></div>
      <div><span>${tr("Tumour patients")}</span><strong>${fmt(t.tumourPatients)}</strong><small>${tr("{normal} normal · {paired} paired", { normal: fmt(t.normalPatients), paired: fmt(t.pairedPatients) })}</small></div>
      <div><span>${tr("Matrices delivered")}</span><strong>${fmt(t.matrices.Full)}</strong><small>${tr("{a} Aligned · {t} Top · {n} Normal", { a: t.matrices.Aligned, t: t.matrices.Top, n: t.matrices.Normal })}</small>
        <div class="meter"><i style="width:${(indexed / t.cancers) * 100}%;background:var(--ink)"></i></div></div>
      <div><span>${tr("Benchmark result sets")}</span><strong>${t.resultSets}</strong><small>${tr("{tasks} tasks · {base} baselines · {ext} external", { tasks: t.tasks, base: t.baselines, ext: t.externalRefs })}</small></div>
    </section>`));

  const funnel = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("Nested availability")}</h2><p>${tr("How many tumour patients survive each successive requirement.")}</p></div></header>
      <div class="funnel"></div>
    </article>`);
  const box = $(".funnel", funnel);
  const top = window.FUNNEL[0].n;
  window.FUNNEL.forEach((step, i) => {
    const prev = i ? window.FUNNEL[i - 1].n : step.n;
    const drop = i ? prev - step.n : 0;
    box.append(el(`<div class="funnel-row">
      <span>${tr(step.label)}</span>
      <div class="bar"><i style="width:${(step.n / top) * 100}%"></i></div>
      <b>${fmt(step.n)}</b>
      <small>${i ? "−" + fmt(drop) : ""}</small>
    </div>`));
  });
  pane.append(funnel);

  const endpoints = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("Survival endpoints")}</h2><p>${tr("Patients with an eligible record, and the number of events.")}</p></div></header>
      <table class="mini-table"><thead><tr><th>${tr("Endpoint")}</th><th></th><th class="num">${tr("Eligible")}</th><th class="num">${tr("Events")}</th></tr></thead><tbody></tbody></table>
    </article>`);
  for (const e of window.ENDPOINTS) {
    $("tbody", endpoints).append(el(`<tr><td><b>${e.id}</b></td><td class="muted">${tr(e.label)}</td>
      <td class="num">${fmt(e.eligible)}</td><td class="num">${fmt(e.events)}</td></tr>`));
  }
  pane.append(endpoints);

  const tissue = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("Tumour and normal")}</h2><p>${tr("Solid-tissue-normal profiles sit beside the tumour profiles; {n} of them are matched pairs.", { n: fmt(window.PAIRED_PATIENTS) })}</p></div></header>
      <table class="mini-table"><thead><tr><th>${tr("Category")}</th><th class="num">${tr("Tumour")}</th><th class="num">${tr("Normal")}</th><th></th></tr></thead><tbody></tbody></table>
    </article>`);
  for (const row of window.TISSUE) {
    const share = row.normal == null ? 0 : (row.normal / window.TOTALS.normalPatients) * 100;
    $("tbody", tissue).append(el(`<tr><td>${tr(row.id)}</td>
      <td class="num">${fmt(row.tumour)}</td>
      <td class="num${row.normal == null ? " muted" : ""}">${row.normal == null ? "—" : fmt(row.normal)}</td>
      <td class="share-cell">${row.normal == null ? "" : `<span class="bar"><i style="width:${share.toFixed(1)}%"></i></span>`}</td></tr>`));
  }
  pane.append(tissue);

  const v = window.VALIDATION;
  const check = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("Source validation")}</h2><p>${tr("Every derived entry was compared with the value it was built from.")}</p></div><span class="status completed"><i class="dot ok"></i>${tr("0 mismatches")}</span></header>
      <div class="checks"></div>
    </article>`);
  const checks = $(".checks", check);
  const rows = [
    [tr("Derived entries compared"), fmt(v.comparedEntries)],
    [tr("Complete files"), `${fmt(v.completeFiles)} · ${fmt(v.completeEntries)} ${tr("entries")}`],
    [tr("Sampled projections"), fmt(v.sampledEntries)],
    [tr("Direct GDC comparison"), `${fmt(v.directEntries)} ${tr("entries")} · ${v.directFiles} ${tr("files")}`],
    [tr("Tolerance"), v.tolerance],
  ];
  for (const [label, value] of rows) checks.append(el(`<div><span>${label}</span><b>${value}</b></div>`));
  pane.append(check);

  const runs = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("Recent runs")}</h2><p>${tr("{n} jobs in total on this machine.", { n: window.RUN_TOTALS.total })}</p></div><button class="btn ghost small" type="button" data-open="runs">${tr("All runs")}</button></header>
      <table class="runs-table"></table>
    </article>`);
  const table = $("table", runs);
  for (const r of window.RUNS.slice(0, 8)) {
    table.append(el(`<tr>
      <td class="t">${tr(r.time)}</td>
      <td><code>${r.cohort}</code></td>
      <td>${tr(r.method)}</td>
      <td class="s">${statusMark(r.status)}</td>
      <td class="r">${r.result}</td></tr>`));
  }
  pane.append(runs);
}

function coverageRow(c) {
  const cells = window.VIEWS.map((view) => {
    const available = view === "Normal" ? (c.normalOmics || (c.normal ? ["Gene"] : [])) : c.omics.split(" ");
    const indexed = c.indexed.includes(view);
    const squares = window.OMICS.map((o) => {
      const has = available.includes(o.id);
      const on = has && indexed;
      const cls = !has ? "sq na" : on ? "sq on" : "sq";
      const note = !has ? tr("not available") : on ? tr("indexed") : tr("published");
      return `<i class="${cls}" title="${c.id} · ${view} · ${o.id} · ${note}"></i>`;
    }).join("");
    return `<td class="cells">${squares}</td>`;
  }).join("");

  const row = el(`<tr class="row${c.id === state.selected ? " selected" : ""}">
    <td class="id"><button class="cohort-link">${c.id}</button></td>
    <td class="name">${tr(c.name)}</td>
    <td class="n"><span class="sample-bar"><i style="width:${Math.min(c.samples / 1100, 1) * 100}%"></i></span>${fmt(c.samples)}</td>${cells}
    <td class="runs">${c.runs}</td>
    <td class="row-actions"><button class="query-cohort" aria-label="${c.id} · ${tr("Query a gene")}">${tr("Query a gene")}</button><button class="ask-cohort" aria-label="${c.id} · Helix">${tr("Ask")}</button></td></tr>`);
  $(".cohort-link", row).onclick = () => {
    selectCohort(c.id);
    openView("studies");
  };
  $(".query-cohort", row).onclick = () => openQueryWith({ ...queryState, cohort: c.id });
  $(".ask-cohort", row).onclick = () => {
    selectCohort(c.id);
    fillPrompt(c.indexed.length
      ? `What can I run on ${c.id} right now, and what would be most informative?`
      : `Get ${c.id} ready for its tasks and run the standard baselines.`);
  };
  return row;
}

function selectCohort(id) {
  state.selected = id;
  const token = state.tokens.find((t) => t.kind === "cohort");
  if (token) token.label = id;
  else state.tokens.unshift({ kind: "cohort", label: id });
  renderTokens();
  if (state.active === "overview" || state.active === "studies") showTab(state.active);
}

/* ---------- Composer ---------- */

function renderTokens() {
  const box = $("#tokens");
  box.innerHTML = "";
  for (const token of state.tokens) {
    const node = el(`<span class="token"><small>${tr(token.kind)}</small>${token.label}<button type="button" aria-label="${tr("Remove")}">×</button></span>`);
    $("button", node).onclick = () => {
      state.tokens = state.tokens.filter((t) => t !== token);
      renderTokens();
    };
    box.append(node);
  }
  const add = el(`<button type="button" class="token add">${tr("+ context")}</button>`);
  add.onclick = (event) => {
    event.preventDefault();
    toggleContextMenu(add);
  };
  box.append(add);
}

const CONTEXT_OPTIONS = [
  { kind: "view", label: "Full" },
  { kind: "view", label: "Aligned" },
  { kind: "view", label: "Top" },
  { kind: "view", label: "Normal" },
  { kind: "track", label: "Phenotype" },
  { kind: "track", label: "Subtyping" },
  { kind: "track", label: "Time-to-event" },
  { kind: "track", label: "Reconstruction" },
];

function toggleContextMenu(anchor) {
  const existing = document.querySelector(".context-menu");
  if (existing) {
    existing.remove();
    return;
  }
  const menu = el('<div class="context-menu"></div>');
  for (const option of CONTEXT_OPTIONS) {
    const present = state.tokens.some((token) => token.kind === option.kind && token.label === option.label);
    const button = el(`<button type="button">${tr(option.label)}<small>${tr(option.kind)}</small></button>`);
    button.disabled = present;
    button.onclick = () => {
      state.tokens.push({ ...option });
      menu.remove();
      renderTokens();
    };
    menu.append(button);
  }
  anchor.parentElement.append(menu);
}

const COMMANDS = [
  ["/help","Command guide"], ["/open","Switch view"], ["/actions","Available actions"],
  ["/query", "Read one feature across every sample"],
  ["/run", "Run a benchmark task on the selected cohort"],
  ["/download", "Assemble a download list for the selected cohorts"],
  ["/tasks", "List the frozen tasks in a track"],
  ["/compare", "Compare local results with the published table"],
  ["/analyze", "Run a downstream analysis (volcano, GO, KM, Cox…)"],
  ["/jobs", "Open the latest job, or one by id"],
  ["/ingest", "Download and index matrices"],
  ["/diagnose", "Explain why a run failed"],
];

function updateSlash() {
  const slash = $("#slash");
  const value = input.value;
  if (!value.startsWith("/") || value.includes(" ")) {
    slash.hidden = true;
    return;
  }
  const matches = COMMANDS.filter(([cmd]) => cmd.startsWith(value));
  slash.innerHTML = "";
  matches.forEach(([cmd, text], i) => {
    const button = el(`<button type="button" class="${i === 0 ? "hl" : ""}"><code>${cmd}</code><span>${tr(text)}</span></button>`);
    button.onclick = () => {
      input.value = cmd + " ";
      slash.hidden = true;
      input.focus();
    };
    slash.append(button);
  });
  slash.hidden = matches.length === 0;
}

input.addEventListener("input", () => {
  if (input.dataset.canonical && input.value.trim() !== tr(input.dataset.canonical)) delete input.dataset.canonical;
  updateSlash();
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 160) + "px";
});

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    $("#composer").requestSubmit();
  }
  if (event.key === "Escape") {
    $("#slash").hidden = true;
    document.querySelector(".context-menu")?.remove();
  }
});

$("#composer").addEventListener("submit", (event) => {
  event.preventDefault();
  const typed = input.value.trim();
  if (!typed || (state.busy && !pendingGate)) return;
  const canonical = input.dataset.canonical;
  const text = canonical && typed === tr(canonical) ? canonical : typed;
  delete input.dataset.canonical;
  input.value = "";
  input.style.height = "auto";
  $("#slash").hidden = true;
  send(text);
});

function fillPrompt(english) {
  showAgent(true);
  input.dataset.canonical = english;
  input.value = tr(english);
  input.focus();
}

$("#hints").addEventListener("click", (event) => {
  if (event.target.tagName !== "BUTTON") return;
  $(".command-menu").open = false;
  input.value = event.target.textContent + " ";
  input.focus();
  updateSlash();
});

$("#autonomy").addEventListener("click", (event) => {
  const mode = event.target.dataset.mode;
  if (!mode) return;
  state.mode = mode;
  document.querySelectorAll("#autonomy button").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !event.target.closest("input,select,textarea,[contenteditable=true]")) {
    event.preventDefault();
    showAgent(true);
    input.focus();
  }
});

/* ---------- Thread ---------- */

let followingLatest = true;
log.addEventListener("scroll", () => {
  followingLatest = log.scrollHeight - log.clientHeight - log.scrollTop < 36;
});
function scrollDown() {
  if (followingLatest) log.scrollTop = log.scrollHeight;
}

function renderHome() { atlasHome(); }

const PROMPTS = {
  query: "查 ESR1 在 BRCA 里的表达",
  download: "下载 BRCA 的 Top 甲基化数据",
  run: "在 BRCA 上跑 XGBoost",
  phenotype: "Run the phenotype track and rank the methods by Macro-F1.",
  subtyping: "Cluster BRCA and ESCA and compare ARI.",
  survival: "Score BRCA PFI with the three-year C-index and show the survival split.",
  reconstruction: "Withhold methylation in BRCA and reconstruct it.",
  compare: "Why does the local PAM50 model trail the published score?",
  diagnose: "Are any of the failed runs still a problem?",
  ingest: "Index the cohorts that have no local matrix yet.",
  volcano: "Which genes separate subtype 1 from subtype 0 in BRCA?",
  coverage: "What does the collection actually contain?",
  labels: "How many label systems are there and which classes do they define?",
};

function route(text) {
  if (typeof paperAgentRoute === "function") {
    const matched = paperAgentRoute(text);
    if (matched) return matched;
  }
  const t = text.toLowerCase().trim();

  const track = t.match(/^\/track\s+(phenotype|subtyping|time-to-event|reconstruction)$/);
  if (track) return () => scenarioTrack(track[1]);
  if (t === "/labels") return scenarioLabels;
  if (t === "/coverage") return scenarioCoverage;
  if (t === "/volcano") return scenarioVolcano;
  if (t === "/go") return scenarioGO;
  if (t.startsWith("/mapping")) return () => scenarioResourcesIntent(text);
  // Explicit commands win over keyword matching, so /run never lands on compare.
  if (t.startsWith("/run")) return () => scenarioRunIntent(text);
  if (t.startsWith("/tasks")) return () => scenarioTrack(state.track);
  if (t.startsWith("/query")) return () => scenarioQueryIntent(text);
  if (t.startsWith("/download")) return () => scenarioDownloadIntent(text);
  if (t.startsWith("/jobs")) return () => scenarioJobsIntent(text);
  if (t.startsWith("/ingest")) return scenarioIngest;
  if (t.startsWith("/compare")) return scenarioCompare;
  if (t.startsWith("/analyze")) return () => scenarioAnalysisIntent(text);
  if (t.startsWith("/diagnose")) return scenarioDiagnose;

  // A job id resolves straight to the job.
  if (/\b(dm[0-9a-f]{4}|[0-9a-f]{8})\b/.test(t)) return () => scenarioJobsIntent(text);

  if (Object.values(PROMPTS).includes(text)) {
    const named = {compare:scenarioCompare, volcano:scenarioVolcano, ingest:scenarioIngest, diagnose:scenarioDiagnose,
      survival:()=>scenarioTrack("time-to-event"), subtyping:()=>scenarioTrack("subtyping"),
      phenotype:()=>scenarioTrack("phenotype"), reconstruction:()=>scenarioTrack("reconstruction")};
    const key=Object.keys(PROMPTS).find(k=>PROMPTS[k]===text);
    if(named[key])return named[key];
  }
  if (/失败|报错|diagnose|failed/.test(t)) return scenarioDiagnose;
  if (/go 富集|go enrichment/i.test(t)) return () => scenarioGO(text);
  if (/火山|volcano|差异基因|显著差异|differential/i.test(t)) return () => scenarioVolcano(text);
  if (wantsResources(text)) return () => scenarioResourcesIntent(text);
  if (wantsDownload(text)) return () => scenarioDownloadIntent(text);
  if (wantsAnalysis(text)) return () => scenarioAnalysisIntent(text);
  if (wantsQuery(text)) return () => scenarioQueryIntent(text);
  if (wantsRun(text)) return () => scenarioRunIntent(text);
  if (/label system|label set|how many labels|classes|标签体系|标签集|分型|\bgrades?\b/.test(t)) return scenarioLabels;
  if (/what does the collection|composition|nested|funnel|cohort size|有什么|覆盖|组成|包含什么|有哪些数据/.test(t)) return scenarioCoverage;
  if (/reconstruct|withhold|missing modal|imput|重建|填补|缺失模态/.test(t)) return () => scenarioTrack("reconstruction");
  // Enrichment and differential tests must resolve before the track keywords, because
  // their prompts mention genes and subtypes by name.
  if (/go enrichment|gsea|kegg|pathway|富集|通路/.test(t)) return () => scenarioGO(text);
  if (/volcano|gene|marker|differential|火山|基因|差异|标记/.test(t)) return () => scenarioVolcano(text);
  if (wantsQuery(text)) return () => scenarioQueryIntent(text);
  if (wantsAnalysis(text)) return () => scenarioAnalysisIntent(text);
  if (/time-to-event|survival|c-index|uno|\bpfi\b|\bos\b|\bdss\b|\bdfi\b|kaplan|cox|生存|预后/.test(t)) return () => scenarioTrack("time-to-event");
  if (/subtyp|cluster|\bari\b|silhouette|聚类|亚型/.test(t)) return () => scenarioTrack("subtyping");
  if (/paper|publish|below|trail|compare|论文|对照|对比/.test(t)) return scenarioCompare;
  if (wantsRun(text)) return () => scenarioRunIntent(text);
  if (/phenotype|pam50|histology|holdout|grade|macro-f1|表型|分级/.test(t)) return () => scenarioTrack("phenotype");
  if (/fail|diagnos|error|broken|run log|失败|报错|日志/.test(t)) return scenarioDiagnose;
  if (wantsDownload(text)) return () => scenarioDownloadIntent(text);
  if (/index|ingest|索引|导入|准备/.test(t)) return scenarioIngest;
  if (wantsJobs(text)) return () => scenarioJobsIntent(text);
  if (wantsResources(text)) return () => scenarioResourcesIntent(text);
  if (wantsList(text)) return scenarioListIntent;
  if (/heatmap|box plot|dot plot|single gene|consensus|cluster tracking|热图|箱线|点图|单基因|一致性|聚类追踪/.test(t)) return scenarioTool;
  if (/what can i run|most informative|ready for|现在在|最值得|准备好做/.test(t)) return scenarioBrief;
  return scenarioUnknown;
}


async function send(text) {
  followingLatest = true;
  showAgent(true);
  if (atlasControl(text)) return;
  if (state.busy) return;
  if (log.querySelector(".home")) log.innerHTML = "";
  state.busy = true;
  runEpoch = state.epoch;
  $("#send").disabled = true;
  if (typeof recordSessionUserTurn === "function") recordSessionUserTurn(text);
  const context = state.tokens.map((t) => t.label).join(" · ");
  const shown = tr(text);
  log.append(el(`<div class="turn user">${escapeHtml(shown)}${context ? `<div class="who" style="margin:4px 0 0">${tr("Context")}: ${escapeHtml(context)}</div>` : ""}</div>`));
  if (!state.titleSource) {
    state.titleSource = text;
    $("#thread-title").textContent = clip(shown);
  }
  if (typeof syncAgentPlacement === "function") syncAgentPlacement();
  scrollDown();
  try {
    await route(text)();
  } finally {
    state.busy = false;
    $("#send").disabled = false;
  }
}

function agentTurn() {
  const turn = el('<div class="turn agent"><div class="who"><b>Helix</b></div></div>');
  turn.dataset.epoch = String(state.epoch);
  log.append(turn);
  return turn;
}

const live = (turn) => turn && turn.dataset.epoch === String(state.epoch) && turn.isConnected;

async function say(turn, html) {
  if (!live(turn)) return;
  html = tr(html);
  const p = el("<p></p>");
  turn.append(p);
  const words = html.split(/(\s+)/);
  let out = "";
  for (let i = 0; i < words.length; i++) {
    out += words[i];
    if (i % 6 === 0) {
      p.innerHTML = out;
      scrollDown();
      await sleep(16);
    }
  }
  p.innerHTML = html;
  scrollDown();
}

/* A plan is a list of tool calls. In "Run plan" mode it starts at once and only
   stops at steps marked `gate` (long jobs, installs). In "Ask" mode it waits first. */
async function runPlan(turn, title, steps) {
  if (!live(turn)) return false;
  const plan = el(`<details class="plan" open>
    <summary class="plan-head">
      <span class="plan-status-icon run" aria-hidden="true"></span>
      <strong>${tr(title)}</strong>
      <span class="plan-meta">0 / ${steps.length}</span>
    </summary>
    <div class="plan-steps"></div>
  </details>`);
  const stepsBox = $(".plan-steps", plan);
  const rows = steps.map((step) => {
    const row = el(`<div class="step pending"><i class="state"></i><div><div class="step-title">${tr(step.title)} <code>${step.tool}</code></div><div class="step-out"></div></div><span class="step-time"></span></div>`);
    stepsBox.append(row);
    return row;
  });
  turn.append(plan);
  scrollDown();

  const planStarted = performance.now();
  if (state.mode === "ask" && !(await gate(stepsBox, tr("Helix will run {n} steps. Nothing is written until you confirm.", { n: steps.length }), "Run plan"))) {
    return false;
  }

  for (let i = 0; i < steps.length; i++) {
    if (!live(turn)) return false;
    const step = steps[i];
    const row = rows[i];
    if (step.gate && !(await gate(stepsBox, step.gate, step.gateAction || "Continue", row))) {
      row.className = "step pending";
      $(".step-out", row).textContent = tr("Skipped.");
      return false;
    }
    row.className = "step running";
    const started = performance.now();
    if (step.jobs) await animateJobs(row, step.jobs, step.finish !== false);
    else await sleep(step.ms || 520);
    $(".step-out", row).innerHTML = tr(step.out || "");
    row.className = `step ${step.finish === false ? "running" : "done"}`;
    $(".step-time", row).textContent = step.finish === false ? tr("background") : `${((performance.now() - started) / 1000).toFixed(1)}s`;
    if (step.track) trackBackgroundRuns(step.track, step.jobs || []);
    $(".plan-meta", plan).textContent = `${i + 1} / ${steps.length}`;
    scrollDown();
  }

  const totalSec = ((performance.now() - planStarted) / 1000).toFixed(1);
  plan.classList.add("is-done");
  const icon = $(".plan-status-icon", plan);
  icon.className = "plan-status-icon ok";
  icon.textContent = "✓";
  const cleanTitle = tr(title).replace(/\s*[·•-]\s*\d+\s*(?:步|steps?)$/i, "").trim();
  const isGenericPlan = /^(?:plan|计划)$/i.test(cleanTitle);
  $("summary.plan-head strong", plan).textContent = state.lang === "zh"
    ? `已完成 ${steps.length} 步工具执行${!isGenericPlan && cleanTitle ? ` · ${cleanTitle}` : ""}`
    : `Completed ${steps.length} steps${!isGenericPlan && cleanTitle ? ` · ${cleanTitle}` : ""}`;
  $(".plan-meta", plan).textContent = `${totalSec}s · ${state.lang === "zh" ? "查看步骤明细 ▾" : "View steps ▾"}`;
  await sleep(180);
  if (live(turn)) {
    plan.open = false;
    scrollDown();
  }
  return true;
}

function gate(plan, text, action, row) {
  text = tr(text);
  action = tr(action);
  if (row) row.className = "step gate";
  return new Promise((resolve) => {
    const bar = el(`<div class="gate-row"><span>${text}</span><div><button class="btn small ghost" type="button">${tr("Not now")}</button><button class="btn small solid" type="button">${action}</button></div></div>`);
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      pendingGate = null;
      bar.remove();
      resolve(value);
    };
    const [no, yes] = bar.querySelectorAll("button");
    no.onclick = () => finish(false);
    yes.onclick = () => finish(true);
    pendingGate = finish;
    $("#send").disabled = false;
    plan.append(bar);
    scrollDown();
  });
}

function cancelPendingGate() {
  if (pendingGate) pendingGate(false);
}

async function animateJobs(row, jobs, finish) {
  const box = el('<div class="jobs"></div>');
  $(".step-out", row).after(box);
  const nodes = jobs.map((job) => {
    const node = el(`<div class="job"><code>${tr(job.label)}</code><div class="bar"><i style="width:0%"></i></div><span>${tr("queued")}</span></div>`);
    box.append(node);
    return node;
  });
  scrollDown();
  // Finished batches run two at a time; background batches freeze at their snapshot.
  const stopAt = jobs.map((job) => (finish ? 100 : job.stopAt ?? 30));
  const speed = jobs.map((_, i) => 5 + ((i * 7) % 6));
  let progress = jobs.map(() => 0);
  while (progress.some((p, i) => p < stopAt[i])) {
    progress = progress.map((p, i) => {
      const started = !finish || i < 2 || p > 0 || progress[i - 2] >= 100;
      return Math.min(stopAt[i], p + (started ? speed[i] : 0));
    });
    nodes.forEach((node, i) => {
      $("i", node).style.width = `${progress[i]}%`;
      $("span", node).textContent = progress[i] === 0 ? tr("queued") : progress[i] >= 100 ? tr("done") : `${Math.round(progress[i])}%`;
    });
    await sleep(70);
  }
  if (!finish) nodes.forEach((node, i) => ($("span", node).textContent = progress[i] > 0 ? tr("running") : tr("queued")));
}

// Background jobs settle a moment later with the metric the task already knows, so the
// demo never leaves a row spinning forever.
function trackBackgroundRuns([cohort, taskId, methods], jobs) {
  const task = window.TASK_INDEX[taskId];
  const local = Object.fromEntries(task ? task.local || [] : []);
  const fresh0 = methods.map((method, i) => {
    const row = {
      id: "bg" + Math.random().toString(16).slice(2, 8),
      time: "just now",
      kind: task ? task.track : "benchmark",
      cohort,
      method,
      status: "running",
      result: "—",
    };
    window.RUNS.unshift(row);
    setTimeout(() => {
      row.status = "completed";
      row.result = local[method] != null ? `${task.metric} ${f3(local[method])}` : tr("see log");
      if (state.active === "overview" || state.active === "runs") showTab(state.active);
    }, 5200 + i * 900);
    return row;
  });
  if (state.active === "overview" || state.active === "runs") showTab(state.active);
  return fresh0;
}

function followups(turn, items, stageHint = null, cohortOverride = null) {
  if (!live(turn)) return;
  if (typeof window.buildGuidedFollowups === "function") {
    window.buildGuidedFollowups(turn, items, stageHint, cohortOverride);
    return;
  }
  const box = el('<div class="followups"></div>');
  for (const [label, prompt, action] of items) {
    const button = el(`<button class="btn small" type="button">${tr(label)}</button>`);
    button.onclick = () => (action ? action() : prompt ? send(prompt) : null);
    box.append(button);
  }
  turn.append(box);
  scrollDown();
}

function downloadCsv(name, rows) {
  const blob = new Blob([rows.map((row) => row.join(",")).join("\n")], { type: "text/csv" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function inlineArtifact(turn, title, meta, body, open) {
  if (!live(turn)) return;
  const node = el(`<div class="artifact"><div class="artifact-head"><strong>${tr(title)}</strong><span>${tr(meta)}</span></div><div class="artifact-body"></div></div>`);
  $(".artifact-body", node).append(body);
  if (open) {
    const button = el(`<button class="btn small ghost" type="button">${tr("Open in workspace")}</button>`);
    button.onclick = open;
    $(".artifact-head", node).append(button);
  }
  turn.append(node);
  scrollDown();
}

/* ---------- Benchmark helpers ---------- */

function taskEntries(task) {
  const rows = [];
  for (const [method, score, sd, unranked] of task.official) {
    rows.push({ method, family: familyOf(method), score, sd, kind: "official", unranked: Boolean(unranked) });
  }
  for (const [method, score, sd] of task.external || []) {
    rows.push({ method, family: "external", score, sd, kind: "external", unranked: false });
  }
  for (const [method, score, sd] of task.custom || []) {
    rows.push({ method, family: "custom", score, sd, kind: "custom", unranked: false });
  }
  rows.sort((a, b) => (task.higher ? b.score - a.score : a.score - b.score));

  // Compute dense rank among ranked official entries (ties share a rank, per Fig. 6a caption)
  const distinctOfficial = [];
  for (const r of rows) {
    if (r.kind === "official" && !r.unranked && !distinctOfficial.includes(r.score)) {
      distinctOfficial.push(r.score);
    }
  }
  const denseRankFor = (score) => {
    let rank = 1;
    for (const s of distinctOfficial) {
      if (task.higher ? score >= s : score <= s) return rank;
      rank += 1;
    }
    return rank;
  };

  const localMap = Object.fromEntries(task.local || []);
  rows.forEach((row) => {
    row.rank = row.unranked ? null : denseRankFor(row.score);
    row.local = localMap[row.method];
    if (row.local != null) {
      row.delta = task.higher ? row.local - row.score : row.score - row.local;
    }
  });
  return rows;
}

function rankBars(task) {
  const rows = taskEntries(task);
  const values = rows.map((r) => r.score);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const wrap = el('<div class="rankbars"></div>');
  rows.forEach((row) => {
    const t = hi === lo ? 0.5 : (row.score - lo) / (hi - lo);
    const width = task.higher ? 18 + 82 * t : 18 + 82 * (1 - t);
    wrap.append(el(`<div class="rankbar${row.rank === 1 ? " best" : ""}">
      <span class="m">${row.kind === "external" ? '<i class="ext">◆</i>' : ""}${row.method}</span>
      <div class="bar"><i style="width:${width}%"></i></div>
      <b>${task.higher ? row.score.toFixed(3) : row.score.toFixed(3)}</b>
    </div>`));
  });
  return wrap;
}

function rankTable(task) {
  const table = el(`<table class="mini-table rank-table"><thead><tr>
    <th class="num">#</th><th>${tr("Method")}</th><th>${tr("Family")}</th>
    <th class="num">${tr(task.metric)}</th><th class="num">s.d.</th><th class="num">${tr("Local")}</th><th class="num">Δ</th><th>${tr("Code")}</th>
  </tr></thead><tbody></tbody></table>`);
  for (const row of taskEntries(task)) {
    const delta = row.delta == null ? "—" : (row.delta > 0 ? "+" : "") + f3(row.delta);
    const meta = window.METHOD_BY_ID?.[row.method];
    const codeLink = meta?.code
      ? `<a class="code-ext-link" href="${window.BENCHMARK_REPO}/tree/main/${meta.code}" target="_blank" rel="noopener">GitHub ↗</a>`
      : '<span class="muted">—</span>';
    $("tbody", table).append(el(`<tr class="${row.kind === "external" ? "ext-row" : row.kind === "custom" ? "custom-row" : ""}">
      <td class="num">${row.rank ?? "○"}</td>
      <td>${row.kind === "external" ? '<i class="ext">◆</i> ' : row.kind === "custom" ? '<i class="ext custom-star">★</i> ' : ""}${escapeHtml(row.method)}</td>
      <td class="muted">${row.family === "external" ? tr("external") : tr(row.family)}</td>
      <td class="num">${row.score.toFixed(3)}</td>
      <td class="num muted">${row.sd != null ? row.sd.toFixed(3) : "—"}</td>
      <td class="num${row.local != null ? "" : " muted"}">${row.local != null ? f3(row.local) : tr("not run")}</td>
      <td class="num${row.delta != null && row.delta < -0.05 ? " neg" : ""}">${delta}</td>
      <td>${codeLink}</td>
    </tr>`));
  }
  return table;
}

/* ---------- Scenarios ---------- */

function trackNarrative(trackId) {
  const map = {
    phenotype: {
      say: "I'll run the five phenotype tasks, then rank every official baseline and external reference on Macro-F1.",
      done: "Macro-F1 is tight at the top: logistic regression wins pan-cancer at 0.951 and ESCA histology at 0.994, while the deep models only take BRCA PAM50 and LGG grade. That is the pattern to quote — classical models win large, well-separated cohorts; neural models win the noisier subtype problems.",
    },
    subtyping: {
      say: "I'll cluster BRCA and ESCA without touching the labels, then score ARI against the published subtypes.",
      done: "ESCA is nearly solved by every method (NEMO 0.978, SNF 0.961). BRCA is the hard one: SNF leads at 0.412 and every method stays well below 0.5, so the PAM50 structure is only partly recoverable from these matrices.",
    },
    "time-to-event": {
      say: "I'll score BRCA PFI, KIRC OS and LUAD OS with the three-year Uno C-index, using the survival records already linked to each patient.",
      done: "KIRC is the most predictable cohort at 0.792 for Cox-MLP. BRCA PFI sits near 0.608 and LUAD OS near 0.632, so molecular profiles carry real but limited prognostic signal for those endpoints.",
    },
    reconstruction: {
      say: "I'll withhold methylation from BRCA, reconstruct it, then reuse the reconstruction for the PAM50 and PFI tasks.",
      done: "Mask MLP reconstructs best at 0.236 RMSE and still scores 0.741 Macro-F1 when the withheld modality has to be inferred before classification. Reconstruction is the track where a missing matrix stops being a reason to drop a patient.",
    },
  };
  return map[trackId];
}

async function scenarioTrack(trackId) {
  state.track = trackId;
  const track = window.TRACK_BY_ID[trackId];
  const turn = agentTurn();
  const story = trackNarrative(trackId);
  await say(turn, story.say);
  const ran = await runPlan(turn, `Plan · ${track.tasks.length + 3} steps`, [
    { title: "Resolve tasks", tool: "list_tasks", out: tr("{n} frozen tasks · {metric}", { n: track.tasks.length, metric: track.metric }) },
    {
      title: "Check readiness", tool: "check_benchmark ×" + track.tasks.length,
      out: tr("Matrices indexed · Python and R dependencies present"),
    },
    {
      title: "Run baselines", tool: "run_benchmark_job ×" + track.tasks.length,
      jobs: track.tasks.map((task, i) => ({ label: task.name, stopAt: i === 0 ? 64 : i === 1 ? 38 : 12 })),
      finish: false,
      track: [track.tasks[0].cohort, track.tasks[0].id, track.tasks[0].official.slice(0, 2).map((x) => x[0])],
      out: tr("Queued two at a time. Results replace the published column as each job lands."),
    },
    { title: "Rank", tool: "published_leaderboards", out: tr("Official, external and local results merged") },
  ]);
  if (!ran) return;

  const first = track.tasks[0];
  inlineArtifact(turn, `${first.name} · ${first.metric}`, first.cohortLabel, rankBars(first), () => openTaskTab(first.id));
  openTaskTab(first.id);
  await say(turn, story.done);

  followups(turn, [
    [tr("Open {name}", { name: first.name }), null, () => openTaskTab(first.id)],
    ...track.tasks.slice(1).map((task) => [task.name, null, () => openTaskTab(task.id)]),
  ].slice(0, 4));
}

async function scenarioRunMethod(text) {
  const t = text.toLowerCase();
  const method = [...window.METHODS.map((m) => m.id), ...window.EXTERNAL]
    .sort((a, b) => b.length - a.length)
    .find((m) => t.includes(m.toLowerCase()));
  const task = window.TRACK_BY_ID[state.track].tasks[0];
  const turn = agentTurn();
  const name = method || "MLP";
  await say(turn, tr("I'll run {method} on {task} and compare it with the published entry.", { method: name, task: task.name }));
  if (!(await runPlan(turn, "Plan · 3 steps", [
    { title: "Readiness", tool: "check_benchmark", out: tr("{cohort} · {view} matrices indexed", { cohort: task.cohort, view: "Top" }) },
    { title: "Train", tool: "run_benchmark_job", jobs: [{ label: name, stopAt: 72 }], out: tr("Completed · model artifact written") },
    { title: "Score", tool: "list_local_results", out: tr("Metric recorded next to the published value") },
  ]))) return;
  inlineArtifact(turn, `${task.name} · ${name}`, task.cohortLabel, rankBars(task), () => openTaskTab(task.id));
  await say(turn, tr("The published entry for {method} is {score}; the local run is recorded separately and never overwrites it.", {
    method: name, score: (task.official.find((x) => x[0] === name) || task.external?.find((x) => x[0] === name) || [, null])[1]?.toFixed(3) ?? "—",
  }));
}

async function scenarioCompare() {
  const turn = agentTurn();
  const task = window.TASK_INDEX["brca-pam50"];
  await say(turn, "I'll pull the local BRCA PAM50 results, line them up with the published table, and check how each run was configured.");
  if (!(await runPlan(turn, "Plan · 4 steps", [
    { title: "Read cohort", tool: "get_study", out: "1,096 patients · 5 PAM50 subtypes · 4 views available" },
    { title: "Collect local metrics", tool: "list_local_results", out: "3 methods with a local Macro-F1" },
    { title: "Fetch published scores", tool: "published_leaderboards", out: "Published Macro-F1 exists for all 5 official baselines and CustOmics" },
    { title: "Inspect run parameters", tool: "get_job_status ×3", out: "MLP used 50 epochs; XGBoost used its upstream defaults" },
  ]))) return;

  inlineArtifact(turn, "Macro-F1 · local vs published", "BRCA · PAM50 · Top · 4 omics", dumbbell(task), () => openCompareTab());
  openCompareTab();

  await say(turn, "The local XGBoost is within 0.008 of the published score, so the data and the split are right. MLP is the outlier: 0.786 against 0.871, and its run used the same epochs as upstream. That points at the embedding step rather than at training length.");
  await say(turn, "Re-running MLP with the upstream seed set is cheap and would separate the two explanations. That is one CPU job, so I'll ask before starting.");

  const plan = el('<div class="plan"></div>');
  turn.append(plan);
  const go = await gate(plan, "Re-run MLP on BRCA PAM50 with the upstream seeds.", "Start 1 job");
  plan.remove();
  if (!go) {
    followups(turn, [
      ["Export comparison as CSV", null, exportCompare],
      ["Show the run logs", "Are any of the failed runs still a problem?"],
    ]);
    return;
  }
  const next = agentTurn();
  if (!(await runPlan(next, "Re-run · 2 steps", [
    { title: "Readiness", tool: "check_benchmark", out: "Ready: matrices indexed, Python dependencies present" },
    {
      title: "Train", tool: "run_benchmark_job",
      jobs: [{ label: "MLP · seed 1", stopAt: 100 }, { label: "MLP · seed 2", stopAt: 88 }, { label: "MLP · seed 3", stopAt: 54 }],
      finish: false,
      track: ["BRCA", "brca-pam50", ["MLP · seed 1", "MLP · seed 2", "MLP · seed 3"]],
      out: "Running in the background. The comparison updates when the three seeds land.",
    },
  ]))) return;
  await say(next, "You can keep working. When the seeds finish I'll report the mean and the spread, and flag the method if it stays more than 0.05 below the paper.");
}

function openCompareTab() {
  const task = window.TASK_INDEX["brca-pam50"];
  openArtifact("compare", "BRCA PAM50", (pane) => {
    pane.append(el(`<div class="callout">${tr("Local runs use the Top view with four molecular categories. Published scores are the official result set; the external reference is marked separately.")}</div>`));
    const panel = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("BRCA PAM50 · Macro-F1")}</h2><p>${tr("Hollow markers are published values. Filled markers are local runs.")}</p></div></header><div class="pad"></div></article>`);
    $(".pad", panel).append(dumbbell(task));
    pane.append(panel);
    const rankPanel = el('<article class="panel"></article>');
    rankPanel.append(rankTable(task));
    pane.append(rankPanel);
  });
}

function exportCompare() {
  const task = window.TASK_INDEX["brca-pam50"];
  const rows = [["method", "family", "kind", "published", "sd", "local", "delta"]];
  for (const r of taskEntries(task)) {
    rows.push([r.method, r.family, r.kind, r.score, r.sd ?? "", r.local ?? "", r.delta != null ? r.delta.toFixed(3) : ""]);
  }
  downloadCsv("brca-pam50-macrof1.csv", rows);
}

async function scenarioVolcano(text = "") {
  const turn = agentTurn();
  const mentioned = typeof detectCohorts === "function" && text ? detectCohorts(text)[0] : null;
  const cohort = mentioned || state.tokens.find((t) => t.kind === "cohort")?.label || state.selected || "BRCA";
  const cMeta = window.COHORT_BY_ID[cohort] || window.COHORT_BY_ID.BRCA;
  const contrastLabel = (window.SUBTYPE_CONTRASTS?.[cohort] || window.SUBTYPE_CONTRASTS?.DEFAULT || ["Subtype 1 vs Subtype 0"])[0];
  await say(turn, state.lang === "zh"
    ? `我将在 <b>${cohort}</b> 的 Top mRNA 矩阵上针对 <b>${escapeHtml(tr(contrastLabel))}</b> 运行双组差异表达检验（Welch t-test, BH 校正），并汇总显著标志基因。`
    : `I'll run a differential expression test on ${cohort} Top mRNA across ${escapeHtml(contrastLabel)}, then summarise the strongest marker genes.`);
  if (!(await runPlan(turn, state.lang === "zh" ? `${cohort} 亚型差异分析 · 4 步` : `${cohort} differential volcano · 4 steps`, [
    { title: "Resolve groups", tool: "get_study", out: `${cohort} · ${escapeHtml(contrastLabel)} (${fmt(cMeta.samples)} samples)` },
    { title: "Readiness", tool: "check_analysis", out: `Ready: ${cohort} mRNA Top indexed` },
    { title: "Run volcano analysis", tool: "run_analysis_job", jobs: [{ label: `${cohort} · Volcano` }], out: "Job completed · volcano & table written" },
    { title: "Summarise", tool: "summarize_analysis_result", out: "Significant features ranked at adjusted p < 0.05" },
  ]))) return;
  const volcanoSplit = el(`<div class="inline-split-card">
    <div class="inline-subpanel"><h4>${tr("Volcano plot")} (${cohort})</h4><div class="v-plot"></div></div>
    <div class="inline-subpanel"><h4>${tr("Strongest genes")}</h4><table class="mini-table"><thead><tr><th>${tr("Gene")}</th><th class="num">${tr("Mean diff.")}</th><th class="num">${tr("−log10 adj. p")}</th></tr></thead><tbody></tbody></table></div>
  </div>`);
  $(".v-plot", volcanoSplit).append(volcano({ width: 540, height: 265, labels: 8 }));
  for (const [gene, diff, y] of window.VOLCANO.slice(0, 9)) {
    $("tbody", volcanoSplit).append(el(`<tr><td><code>${gene}</code></td><td class="num">${diff.toFixed(2)}</td><td class="num">${y.toFixed(1)}</td></tr>`));
  }
  inlineArtifact(turn, `${cohort} · ${tr("Volcano plot")}`, `${cohort} · mRNA · Top · BH adj. p < 0.05`, volcanoSplit, () => openVolcanoTab());
  openVolcanoTab();
  await say(turn, state.lang === "zh"
    ? `<b>差异分析结论：</b>在 <b>${cohort}</b> 的亚型对比中检出显著转录组分离，Top 显著基因（如 <code>ESR1</code>、<code>GREB1</code> 等调控因子）呈现出高度一致的上/下调方向。接下来可点击下方推荐任务，继续对这批显著差异基因做 <b>GO 功能通路富集</b> 或联查 <b>STRING 蛋白互作网络</b>。`
    : `<b>Differential Takeaway:</b> Strong transcriptional separation across ${cohort} subtypes; chain GO pathway enrichment or STRING PPI network lookup below.`);
  followups(turn, [
    ["Download the gene table", null, downloadVolcano],
  ], "volcano", cohort);
}

function downloadVolcano() {
  const rows = [["feature", "mean_difference", "neg_log10_adjusted_p"]];
  for (const [gene, diff, y] of window.VOLCANO) rows.push([gene, diff, y]);
  downloadCsv("differential_expression_plotted.csv", rows);
}

function openVolcanoTab() {
  openArtifact("volcano", "Volcano · BRCA", (pane) => {
    pane.append(el(`<p class="note" style="margin:0 0 12px">${tr("Job cf29c523 · BRCA · Top · mRNA · label 1 (42) vs label 0 (353) · Welch t-test, BH-adjusted")}</p>`));
    const grid = el('<div class="result-grid"></div>');
    const chart = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("Volcano plot")}</h2><p>${tr("412 of 5,000 features drawn: the 12 strongest and a fixed sample.")}</p></div></header><div class="pad"></div></article>`);
    $(".pad", chart).append(volcano({ width: 620, height: 340, labels: 10 }));
    const table = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("Strongest genes")}</h2><p>${tr("Sorted by adjusted p-value.")}</p></div></header><table class="mini-table"><thead><tr><th>${tr("Gene")}</th><th class="num">${tr("Mean diff.")}</th><th class="num">${tr("−log10 adj. p")}</th></tr></thead><tbody></tbody></table></article>`);
    for (const [gene, diff, y] of window.VOLCANO.slice(0, 12)) {
      $("tbody", table).append(el(`<tr><td><code>${gene}</code></td><td class="num">${diff.toFixed(2)}</td><td class="num">${y.toFixed(1)}</td></tr>`));
    }
    grid.append(chart, table);
    pane.append(grid);
    pane.append(el('<div class="files"><a href="#">volcano.png</a><a href="#">differential_expression.csv</a><a href="#">analysis_summary.json</a><a href="#">analysis-config.json</a></div>'));
  });
}

async function scenarioDiagnose() {
  const turn = agentTurn();
  const failed = window.RUN_TOTALS.failed;
  await say(turn, "I'll check each failed run against later runs of the same method and cohort.");
  if (!(await runPlan(turn, "Plan · 3 steps", [
    { title: "List failed runs", tool: "list_recent_jobs", out: tr("{n} failed: 5 on BRCA, 3 on ESCA, 3 on KIRC, 2 others", { n: failed }) },
    { title: "Match with later runs", tool: "list_local_results", out: tr("All {n} have a later completed run with the same method and cohort", { n: failed }) },
    { title: "Read the latest failure", tool: "get_job_log b790200d", out: '<code>Error in nemo.affinity.graph(mats): could not find function "nemo.affinity.graph"</code>' },
  ]))) return;
  await say(turn, "Nothing is blocking. The most recent failure, NEMO on ESCA, could not find the NEMO R function. The NEMO run eleven minutes later completed with ARI 0.972, so the environment was fixed in between.");
  await say(turn, "I'd archive these so the Runs page only shows failures that still need attention.");
  followups(turn, [
    ["Archive superseded failures", null, archiveFailures],
    ["Show the ESCA clustering results", "Cluster BRCA and ESCA and compare ARI."],
  ]);
}

function archiveFailures() {
  const n = window.RUN_TOTALS.failed;
  if (!n) return;
  window.RUNS = window.RUNS.filter((run) => run.status !== "failed");
  window.RUN_TOTALS.total -= n;
  window.RUN_TOTALS.failed = 0;
  const badge = document.querySelector('[data-view="runs"] em');
  if (badge) badge.textContent = window.RUN_TOTALS.total;
  if (log.querySelector(".home")) renderHome();
  if (state.active === "overview" || state.active === "runs") showTab(state.active);
  const turn = agentTurn();
  turn.append(el(`<p>${tr("Archived {n} superseded failures. Each already has a later successful run of the same method, so the list now shows only the current outcome.", { n })}</p>`));
  scrollDown();
}

async function scenarioIngest() {
  const turn = agentTurn();
  const missing = window.COHORTS.filter((c) => c.indexed.length === 0);
  await say(turn, tr("{n} cohorts have no local matrix. I'll index their Top view, then queue the baselines for the tracks they serve.", { n: missing.length }));
  const ran = await runPlan(turn, "Plan · 3 steps", [
    { title: "Check catalog", tool: "list_download_catalog", out: tr("{n} cohorts · {m} matrices to fetch · survival files included", { n: missing.length, m: missing.length * 4 }) },
    {
      title: "Download and index",
      tool: "ingest_study_batch",
      gate: tr("Download {n} matrices from the archive and index them.", { n: missing.length * 4 }),
      gateAction: "Download",
      jobs: missing.slice(0, 8).map((c) => ({ label: c.id })),
      out: tr("{n} cohorts indexed at the Top view", { n: missing.length }),
    },
    {
      title: "Queue baselines",
      tool: "run_benchmark_job ×" + missing.length * 2,
      jobs: [{ label: "BLCA · Logistic regression", stopAt: 30 }, { label: "BLCA · MLP", stopAt: 22 }, { label: tr("{n} more", { n: missing.length * 2 - 2 }), stopAt: 0 }],
      finish: false,
      track: ["BLCA", "pan-cancer", ["Logistic regression", "MLP"]],
      out: "Two jobs at a time. Each cohort is scored the way BRCA already is.",
    },
  ]);
  if (!ran) return;
  markIndexed(missing.map((c) => c.id));
  inlineArtifact(turn, "ESCA · the finished clustering sweep", "ARI, Top view", rankBars(window.TASK_INDEX["esca-clustering"]), () => openTaskTab("esca-clustering"));
  openTaskTab("esca-clustering");
  await say(turn, "The cohorts are indexed, so the coverage matrix updates now and their baselines are queued behind the two running jobs. ESCA is the finished example: NEMO recovers the histology split almost perfectly (ARI 0.978). I'll flag any new cohort where the best method stays below 0.6.");
}

function markIndexed(ids) {
  for (const id of ids) {
    const c = window.COHORT_BY_ID[id];
    if (!c || c.indexed.length) continue;
    c.indexed = ["Top"];
  }
  if (["overview", "studies", "downloads"].includes(state.active)) showTab(state.active);
}

async function scenarioLabels() {
  const turn = agentTurn();
  const byFamily = {};
  for (const label of window.LABELS) (byFamily[label.family] ||= []).push(label);
  await say(turn, state.lang === "zh"
    ? "数据集共发布四个家族 29 套标签体系（24 套通过最小类 n ≥ 10 建模筛选，5 套含稀有小类）。下面列出类别数与有标签患者数："
    : "The collection ships 29 label systems in four families (24 pass the minimum-class n ≥ 10 screen). Here they are:");
  const table = el('<table class="mini-table label-table"><thead><tr><th>Set</th><th>Cohort</th><th class="num">k</th><th class="num">Patients</th></tr></thead><tbody></tbody></table>');
  for (const family of Object.keys(byFamily)) {
    $("tbody", table).append(el(`<tr class="group"><td colspan="4">${tr(family)} · ${byFamily[family].length}</td></tr>`));
    for (const label of byFamily[family]) {
      $("tbody", table).append(el(`<tr><td><code>${label.set}</code></td><td>${label.cohort}</td><td class="num">${label.k}</td><td class="num">${fmt(label.n)}</td></tr>`));
    }
  }
  inlineArtifact(turn, "Label systems", "29 sets · 4 families", table, () => openLabelsTab());
  openLabelsTab();
  await say(turn, "Molecular subtype sets are the ones the phenotype track predicts; research cluster sets are the ones the subtyping track recovers; the clinical and histology sets give the independent check. Every set passed the same screen: at least two classes, ten patients in the smallest class, fifty labelled patients and 95% label coverage.");
  followups(turn, [], "labels");
}

async function scenarioCoverage() {
  const turn = agentTurn();
  await say(turn, "I'll show what the collection contains before any model runs.");
  const table = el('<table class="mini-table"><thead><tr><th>Requirement</th><th class="num">Patients</th><th class="num">of cohort</th></tr></thead><tbody></tbody></table>');
  for (const step of window.FUNNEL) {
    $("tbody", table).append(el(`<tr><td>${tr(step.label)}</td><td class="num">${fmt(step.n)}</td><td class="num muted">${((step.n / window.FUNNEL[0].n) * 100).toFixed(1)}%</td></tr>`));
  }
  inlineArtifact(turn, "Nested availability", "Tumour patients", table);
  await say(turn, "The collection starts at 10,651 tumour patients and keeps 5,709 once a published label and an eligible overall-survival record are both required. That last number is what the phenotype and survival tracks actually draw from.");
  followups(turn, [
    ["Show the label systems", "How many label systems are there?"],
    ["Run the phenotype track", PROMPTS.phenotype],
  ]);
}

async function scenarioPairs() {
  const turn = agentTurn();
  await say(turn, "Only one contrast has been computed. BRCA has five PAM50 classes, and the volcano run tested label 1 (42 samples) against label 0 (353).");
  const table = el(`<table class="mini-table"><thead><tr><th>${tr("Contrast")}</th><th>${tr("Status")}</th><th class="num">${tr("Significant genes")}</th></tr></thead><tbody>
    <tr><td>1 vs 0</td><td>${tr("done")}</td><td class="num">2,643</td></tr>
    <tr><td>2 vs 0</td><td>${tr("not run")}</td><td class="num">—</td></tr>
    <tr><td>3 vs 0</td><td>${tr("not run")}</td><td class="num">—</td></tr>
    <tr><td>4 vs 0</td><td>${tr("not run")}</td><td class="num">—</td></tr>
  </tbody></table>`);
  inlineArtifact(turn, "Subtype contrasts", "BRCA · mRNA · Top", table);
  await say(turn, "The remaining three contrasts are the same analysis with a different label, about a minute each. I can queue them together.");
  followups(turn, [["Queue the other contrasts", "Run the other label contrasts."]]);
}

async function scenarioGO(text = "") {
  const turn = agentTurn();
  const mentioned = typeof detectCohorts === "function" && text ? detectCohorts(text)[0] : null;
  const cohort = mentioned || state.tokens.find((t) => t.kind === "cohort")?.label || state.selected || "BRCA";
  await say(turn, state.lang === "zh"
    ? `我将提取 <b>${cohort}</b> 亚型差异分析的显著基因集，执行 Gene Ontology（GO）生物学通路富集检验。`
    : `I'll take the significant differential genes from ${cohort} and test them for enriched Gene Ontology terms.`);
  if (!(await runPlan(turn, state.lang === "zh" ? `${cohort} 通路富集 · 3 步` : `${cohort} GO enrichment · 3 steps`, [
    { title: "Read the gene list", tool: "read_job_artifact", out: `${cohort} · significant differential gene set loaded` },
    { title: "Run enrichment", tool: "run_analysis_job", jobs: [{ label: `${cohort} · GO` }], out: "Completed · 5 enriched pathways pass p-value cutoff" },
    { title: "Summarise", tool: "summarize_analysis_result", out: "Top biological process pathways ranked" },
  ]))) return;
  inlineArtifact(turn, `${cohort} · GO ${state.lang === "zh" ? "功能通路富集结果" : "Pathway Enrichment"}`, `${cohort} · BH-adjusted p < 0.05`, goTable(), () => openGOTab());
  openGOTab();
  await say(turn, state.lang === "zh"
    ? `<b>富集结论：</b><b>${cohort}</b> 的显著差异基因集中富集于受体信号转导与上皮细胞增殖分化相关通路，与前序差异基因及亚型预后分层相互印证。接下来你可以继续联查核心靶点的 <b>STRING 蛋白互作网络</b>，或对标 <b>23 种官方机器学习基线榜单</b>。`
    : `<b>Enrichment Takeaway:</b> Differential genes in ${cohort} converge on receptor signaling and epithelial differentiation pathways, corroborating the subtype split.`);
  followups(turn, [], "go_pathway", cohort);
}

async function scenarioBrief() {
  const id = state.tokens.find((token) => token.kind === "cohort")?.label || state.selected;
  const c = window.COHORT_BY_ID[id];
  const turn = agentTurn();
  if (!c) {
    await say(turn, "Pick a cohort first — the chip above the composer sets which study Helix answers about.");
    return;
  }
  if (!c.indexed.length) {
    await say(turn, tr("<b>{id}</b> has nothing indexed yet, so nothing can run on it. {name}, {samples} patients, published in {views} views.", {
      id: c.id, name: tr(c.name), samples: fmt(c.samples), views: window.VIEWS.filter((v) => v !== "Normal" || c.normal).join(", "),
    }));
    followups(turn, [[tr("Index {id} and run it", { id: c.id }), PROMPTS.ingest]]);
    return;
  }
  const labels = window.LABELS.filter((l) => l.cohort === c.id);
  await say(turn, tr("<b>{id}</b> is ready: {views} indexed, {n} molecular categories, {labels} label sets, {endpoints}.", {
    id: c.id, views: c.indexed.join(", "), n: c.omics.split(" ").length,
    labels: labels.length, endpoints: c.endpoints.join(" · ") || "no survival endpoint",
  }));
  await say(turn, "The most informative next step depends on the track: phenotype if the cohort has a published label, time-to-event if it has survival records. Both are one click away.");
  followups(turn, [
    ["Run the phenotype track", PROMPTS.phenotype],
    ["Run the survival track", PROMPTS.survival],
  ]);
}

async function scenarioTool() {
  const study = state.tokens.find((token) => token.kind === "cohort")?.label || "BRCA";
  const turn = agentTurn();
  await say(turn, tr("I'll run this on {study} with the indexed matrices and the default parameters.", { study }));
  if (!(await runPlan(turn, "Plan · 2 steps", [
    { title: "Readiness", tool: "check_analysis", out: tr("Ready · {study} Top is indexed", { study }) },
    { title: "Run", tool: "run_analysis_job", jobs: [{ label: study }], out: "Completed · plot and table written" },
  ]))) return;
  inlineArtifact(turn, "Analysis output", `${study} · Top`, el(`<table class="mini-table"><tbody>
      <tr><td>${tr("Study")}</td><td>${study}</td></tr>
      <tr><td>${tr("View")}</td><td>Top</td></tr>
      <tr><td>${tr("Status")}</td><td>${tr("completed")}</td></tr>
      <tr><td>${tr("Files")}</td><td><code>plot.png</code> · <code>table.csv</code> · <code>summary.json</code></td></tr>
    </tbody></table>`));
  await say(turn, "The run is recorded and the files are the ones this tool always writes. The volcano, enrichment and clustering views are the ones rendered in full in this prototype; this tool's plot is drawn by the analysis engine in the product.");
  followups(turn, [
    ["Find marker genes instead", PROMPTS.volcano],
    ["Show the label systems", PROMPTS.labels],
  ]);
}

async function scenarioUnknown() {
  const turn = agentTurn();
  await say(turn, "In this prototype only the scripted workflows run. In the product, this message goes to <code>/api/agent/chat</code> and Helix plans it with the same workbench tools.");
  followups(turn, [
    ["Run the phenotype track", PROMPTS.phenotype],
    ["What does the collection contain?", PROMPTS.coverage],
  ]);
}

/* ---------- Workspace views ---------- */

const VIEWS = {
  home: ["Portal overview", renderLanding],
  overview: ["Data catalog", renderOverview],
  studies: ["Cohort details", renderStudies],
  query: ["Query", (pane) => renderQuery(pane)],
  benchmark: ["Benchmark", renderBenchmark],
  analysis: ["Analysis", renderAnalysis],
  runs: ["Runs", renderRuns],
  downloads: ["Downloads", (pane) => renderDownloadsWorkflow(pane)],
  resources: ["Resources", renderResources],
};

function openView(id) {
  if (!state.busy && typeof showAgent === "function") showAgent(false);
  state.lastNavView = id;
  const activeGroup = navGroupForView(id);
  document.querySelectorAll("#nav a").forEach((link) => link.classList.toggle("active", link.dataset.view === activeGroup));
  const [title, render] = VIEWS[id];
  if (!state.tabs.some((tab) => tab.id === id)) state.tabs.push({ id, title, render });
  showTab(id);
}

function renderStudies(pane) {
  const c = window.COHORT_BY_ID[state.selected] || window.COHORT_BY_ID.BRCA;
  const labels = window.LABELS.filter((l) => l.cohort === c.id);
  pane.append(el(`<article class="panel"><header class="panel-head"><div><h2>${c.id}</h2><p>${tr(c.name)}</p></div><span class="status">${c.samples} ${tr("patients")}</span></header>
    <table class="mini-table"><tbody>
      <tr><td>${tr("Molecular categories")}</td><td>${c.omics.split(" ").map((o) => tr(o)).join(" · ")}</td></tr>
      <tr><td>${tr("Published views")}</td><td>${window.VIEWS.filter((v) => v !== "Normal" || c.normal).join(" · ")}</td></tr>
      <tr><td>${tr("Indexed locally")}</td><td>${c.indexed.length ? c.indexed.join(" · ") : tr("nothing yet")}</td></tr>
      <tr><td>${tr("Label sets")}</td><td>${labels.length ? labels.map((l) => `<code>${l.set}</code>`).join(" · ") : "—"}</td></tr>
      <tr><td>${tr("Survival endpoints")}</td><td>${c.endpoints.join(" · ") || "—"}</td></tr>
      <tr><td>${tr("Local runs")}</td><td class="num">${c.runs}</td></tr>
      <tr><td>${tr("Clinical and survival")}</td><td>${c.endpoints.length ? tr("linked per patient") : tr("not linked")}</td></tr>
    </tbody></table>
    <div class="chain">${window.PROVENANCE.map((step, i) => `${i ? '<span class="arrow">→</span>' : ""}<code>${tr(step)}</code>`).join("")}</div>
    <p class="note" style="margin:8px 14px 12px">${tr("A matrix row resolves through these keys to the source file, and the patient id joins clinical, survival and subtype annotations.")}</p>
    </article>`));

  const ask = el(`<button class="btn small" type="button">${tr("Ask Helix about this cohort")}</button>`);
  ask.onclick = () => {
    fillPrompt(c.indexed.length
      ? `What can I run on ${c.id} right now, and what would be most informative?`
      : `Get ${c.id} ready for its tasks and run the standard baselines.`);
  };
  pane.append(ask);

  const table = el(`<table class="mini-table"><thead><tr><th>${tr("Cohort")}</th><th>${tr("Name")}</th><th class="num">${tr("Patients")}</th><th>${tr("Views")}</th></tr></thead><tbody></tbody></table>`);
  for (const row of window.COHORTS) {
    $("tbody", table).append(el(`<tr class="${row.id === c.id ? "sel" : ""}"><td><code>${row.id}</code></td><td>${tr(row.name)}</td><td class="num">${fmt(row.samples)}</td><td class="muted">${row.indexed.join(" · ") || "—"}</td></tr>`));
  }
  const tablePanel = el('<article class="panel"></article>');
  tablePanel.append(table);
  pane.append(tablePanel);
  pane.append(el(`<p class="note">${tr("Click a cohort in the coverage matrix to change this card.")}</p>`));
}

function renderBenchmark(pane) {
  const switcher = el('<div class="track-switch"></div>');
  for (const track of window.TRACKS) {
    const button = el(`<button class="track-tab${track.id === state.track ? " active" : ""}" type="button">
      <span>${tr(track.name)}</span><small>${track.metric} · ${track.tasks.length}</small></button>`);
    button.onclick = () => { state.track = track.id; showTab("benchmark"); };
    switcher.append(button);
  }
  pane.append(switcher);

  const track = window.TRACK_BY_ID[state.track];
  pane.append(el(`<p class="note" style="margin:0 0 12px">${tr(track.blurb)} ${tr("Scores below are demo values shaped after the published result sets, not the official export.")}</p>`));

  const grid = el('<div class="task-grid"></div>');
  for (const task of track.tasks) {
    const entries = taskEntries(task);
    const top = entries[0];
    const localCount = (task.local || []).length;
    const card = el(`<button class="task-card" type="button">
      <header><strong>${task.name}</strong><span>${task.metric}</span></header>
      <p>${tr(task.cohortLabel)}${task.k ? " · k = " + task.k : ""}</p>
      <div class="task-top"><span class="m">${top.method}</span><b>${top.score.toFixed(3)}</b></div>
      <footer><span>${task.official.length} ${tr("baselines")}</span><span>${task.external?.length || 0} ${tr("external")}</span><span>${localCount ? localCount + " " + tr("local") : tr("not run")}</span></footer>
    </button>`);
    card.onclick = () => openTaskTab(task.id);
    grid.append(card);
  }
  pane.append(grid);

  const all = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("All tasks")}</h2><p>${tr("13 frozen tasks across four tracks. Rank is computed from the score column.")}</p></div></header>
    <table class="mini-table"><thead><tr><th>${tr("Track")}</th><th>${tr("Task")}</th><th>${tr("Metric")}</th><th class="num">${tr("Baselines")}</th><th class="num">${tr("Local")}</th><th></th></tr></thead><tbody></tbody></table></article>`);
  for (const t of window.TRACKS) {
    for (const task of t.tasks) {
      const row = el(`<tr class="clickable"><td class="muted">${tr(t.name)}</td><td>${task.name}</td><td class="muted">${task.metric}</td>
        <td class="num">${task.official.length + (task.external?.length || 0)}</td>
        <td class="num">${(task.local || []).length || "—"}</td><td class="ask-cell"><button type="button">${tr("Open")}</button></td></tr>`);
      row.onclick = () => openTaskTab(task.id);
      $("tbody", all).append(row);
    }
  }
  pane.append(all);

  const ext = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("External implementations")}</h2><p>${tr("Scored under the same protocol as the official baselines, so the two are comparable.")}</p></div></header>
    <table class="mini-table ext-table"><thead><tr><th>${tr("Task")}</th><th>${tr("Metric")}</th><th>${tr("Best official")}</th><th>${tr("External")}</th></tr></thead><tbody></tbody></table></article>`);
  for (const row of window.EXTERNAL_PROTOCOL) {
    const better = row.external[1] > row.best[1];
    $("tbody", ext).append(el(`<tr>
      <td>${row.task}</td><td class="muted">${row.metric}</td>
      <td><i class="mark official"></i>${row.best[0]} <b>${row.best[1].toFixed(3)}</b></td>
      <td><i class="mark external"></i>${row.external[0]} <b class="${better ? "win" : ""}">${row.external[1].toFixed(3)}</b></td></tr>`));
  }
  pane.append(ext);
}

function openTaskTab(taskId) {
  const task = window.TASK_INDEX[taskId];
  if (!task) return;
  openArtifact("task-" + taskId, task.name, (pane) => {
    pane.append(el(`<div class="callout">${tr("{cohort} · {metric} · {base} official baselines · {ext} external. Ranks order methods only within this frozen task.", {
      cohort: task.cohortLabel, metric: task.metric, base: task.official.length, ext: task.external?.length || 0,
    })}</div>`));
    const panel = el(`<article class="panel"><header class="panel-head"><div><h2>${task.name}</h2><p>${tr("Published score, local run and the gap.")}</p></div></header><div class="pad"></div></article>`);
    $(".pad", panel).append(rankBars(task));
    pane.append(panel);
    const rankPanel = el('<article class="panel"></article>');
    rankPanel.append(rankTable(task));
    pane.append(rankPanel);
    const actions = el('<div class="followups"></div>');
    const run = el(`<button class="btn small" type="button">${tr("Run this task")}</button>`);
    run.onclick = () => openRunForm({ kind: "benchmark", task });
    actions.append(run);
    pane.append(actions);
  });
}

function openLabelsTab() {
  openArtifact("labels", "Label systems", (pane) => {
    const usableCount = window.LABELS.filter((l) => l.usable !== false).length;
    pane.append(el(`<p class="note" style="margin:0 0 12px">${state.lang === "zh"
      ? `四个家族共 ${window.LABELS.length} 套标签（覆盖 27 个癌种）：其中 <b>${usableCount} 套</b>满足最小亚型样本量 n ≥ 10 的分层建模标准，<b>${window.LABELS.length - usableCount} 套</b>含稀有小类（n &lt; 10，已标提示）。`
      : `${window.LABELS.length} label systems in four families across 27 cancers: ${usableCount} pass the minimum-class screen (n ≥ 10), and ${window.LABELS.length - usableCount} contain rare classes (n < 10).`}</p>`));
    const table = el(`<table class="mini-table label-table"><thead><tr><th>Set</th><th>${tr("Family")}</th><th>${tr("Cohort")}</th><th class="num">k</th><th class="num">${tr("Patients")}</th><th class="num">Min class</th><th>${tr("Status")}</th></tr></thead><tbody></tbody></table>`);
    for (const label of window.LABELS) {
      const ok = label.usable !== false;
      $("tbody", table).append(el(`<tr>
        <td><code>${label.set}</code></td>
        <td class="muted">${tr(label.family)}</td>
        <td><b>${label.cohort}</b></td>
        <td class="num">${label.k}</td>
        <td class="num">${fmt(label.n)}</td>
        <td class="num">${label.minClass ?? "≥10"}</td>
        <td>${ok
          ? `<span class="status completed"><i class="dot ok"></i>${state.lang === "zh" ? "可用 (n ≥ 10)" : "Usable (n ≥ 10)"}</span>`
          : `<span class="status failed"><i class="dot run"></i>${state.lang === "zh" ? "稀有小类 (n < 10)" : "Rare class (n < 10)"}</span>`}</td>
      </tr>`));
    }
    const tablePanel = el('<article class="panel"></article>');
    tablePanel.append(table);
    pane.append(tablePanel);
  });
}

function renderAnalysis(pane) {
  pane.append(el(`<p class="note" style="margin-top:0">${tr("Runs on the cohort in the context chips. Volcano, GO enrichment and the clustering views render their results; the other tools record the run.")}</p>`));
  const wrap = el('<div class="tool-groups"></div>');
  for (const [group, tools] of window.ANALYSIS) {
    const block = el(`<section><h3>${tr(group)}</h3><div class="tool-grid"></div></section>`);
    for (const tool of tools) {
      const button = el(`<button class="btn" type="button">${tr(tool)}</button>`);
      button.onclick = () => openRunForm({ kind: "analysis", tool });
      $(".tool-grid", block).append(button);
    }
    wrap.append(block);
  }
  pane.append(wrap);

  const endpoints = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("Survival endpoints")}</h2><p>${tr("Linked per patient and used by the time-to-event track.")}</p></div></header>
    <table class="mini-table"><thead><tr><th>${tr("Endpoint")}</th><th></th><th class="num">${tr("Eligible")}</th><th class="num">${tr("Events")}</th></tr></thead><tbody></tbody></table></article>`);
  for (const e of window.ENDPOINTS) {
    $("tbody", endpoints).append(el(`<tr><td><b>${e.id}</b></td><td class="muted">${tr(e.label)}</td><td class="num">${fmt(e.eligible)}</td><td class="num">${fmt(e.events)}</td></tr>`));
  }
  pane.append(endpoints);
}

function renderRuns(pane) {
  const failed = window.RUNS.filter((run) => run.status === "failed").length;
  const head = el(`<header class="panel-head" style="padding-left:0;padding-right:0"><div><h2>${tr("{n} runs", { n: window.RUN_TOTALS.total })}</h2><p>${tr("{n} failed · {m} recent jobs listed", { n: window.RUN_TOTALS.failed, m: window.RUNS.length })}</p></div></header>`);
  if (window.RUN_TOTALS.failed) {
    const button = el(`<button class="btn small" type="button">${tr("Archive superseded failures")}</button>`);
    button.onclick = archiveFailures;
    head.append(button);
  }
  pane.append(head);
  const table = el('<table class="runs-table"></table>');
  for (const run of window.RUNS) {
    const row = el(`<tr class="${run.demo ? "clickable" : ""}">
      <td class="t">${tr(run.time)}</td><td><code>${run.cohort}</code></td><td>${tr(run.method)}</td>
      <td class="s">${statusMark(run.status)}</td>
      <td class="r">${run.result}</td></tr>`);
    if (run.demo && typeof demoJobs !== "undefined" && demoJobs.has(run.id)) {
      row.onclick = () => openJobTab(demoJobs.get(run.id));
    }
    table.append(row);
  }
  pane.append(table);
  void failed;
}

function renderDownloads(pane) {
  pane.append(el(`<p class="note">${tr("Feature counts per view and molecular category, as published. Top holds the dispersion-ranked subset; Normal holds the matched gene-expression columns.")}</p>`));
  const table = el(`<table class="mini-table"><thead><tr><th>${tr("Category")}</th>${window.VIEWS.map((v) => `<th class="num">${v}</th>`).join("")}</tr></thead><tbody></tbody></table>`);
  for (const o of window.OMICS) {
    $("tbody", table).append(el(`<tr><td>${tr(o.label)}</td>${window.VIEWS.map((v) => `<td class="num">${window.FEATURES[v][o.id] ?? "—"}</td>`).join("")}</tr>`));
  }
  $("tbody", table).append(el(`<tr><td>${tr("Protein-coding")}</td>${window.VIEWS.map((v) => `<td class="num">${window.PROTEIN_CODING[v] ?? "—"}</td>`).join("")}</tr>`));
  const tablePanel = el('<article class="panel"></article>');
  tablePanel.append(table);
  pane.append(tablePanel);

  const avail = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("Cohort availability")}</h2><p>${tr("Which views each cohort has locally.")}</p></div></header>
    <table class="mini-table"><thead><tr><th>${tr("Cohort")}</th><th class="num">${tr("Patients")}</th>${window.VIEWS.map((v) => `<th>${v}</th>`).join("")}</tr></thead><tbody></tbody></table></article>`);
  for (const c of window.COHORTS) {
    $("tbody", avail).append(el(`<tr><td><code>${c.id}</code></td><td class="num">${fmt(c.samples)}</td>${window.VIEWS.map((v) => `<td class="muted">${c.indexed.includes(v) ? tr("indexed") : (v !== "Normal" || c.normal) ? tr("published") : "—"}</td>`).join("")}</tr>`));
  }
  pane.append(avail);

  const rel = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("View relations")}</h2><p>${tr("A smaller view is a strict subset of the larger one in every cancer that carries both.")}</p></div></header>
    <table class="mini-table"><thead><tr><th>${tr("Subset")}</th><th>${tr("Superset")}</th><th class="num">${tr("Cancers satisfying")}</th></tr></thead><tbody></tbody></table></article>`);
  for (const r of window.VIEW_RELATIONS) {
    $("tbody", rel).append(el(`<tr><td><code>${r.from}</code></td><td><code>${r.to}</code></td><td class="num">${r.cancers} / ${r.of}</td></tr>`));
  }
  pane.append(rel);

  const probes = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("Methylation probe space")}</h2><p>${tr("Probe counts for the reference array and the Full matrices.")}</p></div></header>
    <table class="mini-table"><thead><tr><th>${tr("Matrix")}</th><th class="num">${tr("CpG probes")}</th></tr></thead><tbody></tbody></table></article>`);
  for (const row of window.PROBE_SPACE) {
    $("tbody", probes).append(el(`<tr><td>${row.label}</td><td class="num">${fmt(row.probes)}</td></tr>`));
  }
  pane.append(probes);

  const missing = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("Value structure")}</h2><p>${tr("How zeros and missing entries behave in each category. Full-matrix NA rate stays at or below 6%.")}</p></div></header>
    <table class="mini-table"><thead><tr><th>${tr("Category")}</th><th class="num">${tr("Zeros")}</th><th>${tr("Note")}</th></tr></thead><tbody></tbody></table></article>`);
  for (const row of window.MISSINGNESS) {
    $("tbody", missing).append(el(`<tr><td>${tr(row.id)}</td><td class="num">${row.zero}</td><td class="muted">${tr(row.note)}</td></tr>`));
  }
  pane.append(missing);
}

function renderResources(pane) {
  pane.append(el(`<p class="note">${tr("STRING protein ids and KEGG entries from the mapping files shipped with the benchmark repo.")}</p>`));
  const finder = el(`<form class="finder"><input placeholder="${tr("Gene, for example ESR1")}" value="${escapeHtml(resourceFilter)}" /><button class="btn small" type="submit">${tr("Search")}</button></form>`);
  const table = el(`<table class="mini-table"><thead><tr><th>${tr("Gene")}</th><th>${tr("Source")}</th><th>${tr("Identifier")}</th><th>${tr("Kind")}</th></tr></thead><tbody></tbody></table>`);
  const fill = (query) => {
    const q = query.trim().toLowerCase();
    const rows = window.LINKS.filter((link) => !q || link.gene.toLowerCase().includes(q) || link.id.toLowerCase().includes(q));
    $("tbody", table).innerHTML = rows.map((link) => `<tr><td><code>${link.gene}</code></td><td>${link.source}</td><td><code>${link.id}</code></td><td>${tr(link.note)}</td></tr>`).join("")
      || `<tr><td colspan="4">${tr("No mapping for that query.")}</td></tr>`;
  };
  finder.onsubmit = (event) => { event.preventDefault(); fill($("input", finder).value); };
  fill(resourceFilter);
  pane.append(finder, table);

  const labels = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("Label systems")}</h2><p>${tr("25 sets in three families, each screened for minimum class size.")}</p></div><button class="btn ghost small" type="button">${tr("Open")}</button></header></article>`);
  $("button", labels).onclick = openLabelsTab;
  pane.append(labels);
}

/* ---------- Charts ---------- */

function dumbbell(task) {
  const rows = taskEntries(task).filter((r) => r.local != null || r.kind === "external" || r.method === "MLP" || r.method === "XGBoost" || r.method === "RSF");
  const W = 520;
  const rowH = 26;
  const left = 108;
  const right = 56;
  const top = 18;
  const H = top + rows.length * rowH + 8;
  const values = rows.flatMap((r) => [r.score, r.local].filter((v) => v != null));
  const lo = Math.min(...values) - 0.02;
  const hi = Math.max(...values) + 0.02;
  const x = (v) => left + ((v - lo) / (hi - lo)) * (W - left - right);
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Local versus published score">`;
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    svg += `<line class="grid" x1="${x(v)}" x2="${x(v)}" y1="${top - 4}" y2="${H - 6}"/><text x="${x(v)}" y="10" text-anchor="middle">${v.toFixed(2)}</text>`;
  }
  rows.forEach((r, i) => {
    const y = top + i * rowH + rowH / 2;
    svg += `<text class="lbl" x="${left - 10}" y="${y + 4}" text-anchor="end">${r.method}</text>`;
    if (r.local != null) {
      svg += `<line x1="${x(r.local)}" x2="${x(r.score)}" y1="${y}" y2="${y}" stroke="#e7b9a6" stroke-width="2"/>`;
      svg += `<circle cx="${x(r.local)}" cy="${y}" r="4.5" fill="#b4441c"/>`;
      svg += `<text class="gap" x="${x(r.score) + 9}" y="${y + 4}">${(r.local - r.score).toFixed(3)}</text>`;
    }
    svg += `<circle cx="${x(r.score)}" cy="${y}" r="4.5" fill="#fff" stroke="#17191c" stroke-width="1.5"/>`;
  });
  svg += "</svg>";
  const wrap = el("<div></div>");
  wrap.innerHTML = svg + `<div class="chart-key"><span><i style="background:#b4441c"></i>${tr("Local")}</span><span><i style="border:1.5px solid #17191c"></i>${tr("Published")}</span></div>`;
  return wrap;
}

function volcano({ width: W, height: H, labels }) {
  const pad = { l: 34, r: 12, t: 10, b: 26 };
  const xMin = -2.2, xMax = 2.4, yMax = 33;
  const x = (v) => pad.l + ((v - xMin) / (xMax - xMin)) * (W - pad.l - pad.r);
  const y = (v) => H - pad.b - (v / yMax) * (H - pad.t - pad.b);
  const sig = -Math.log10(0.05);
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Volcano plot">`;
  for (const t of [0, 10, 20, 30]) svg += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 3}" text-anchor="end">${t}</text>`;
  for (const t of [-2, -1, 0, 1, 2]) svg += `<text x="${x(t)}" y="${H - 10}" text-anchor="middle">${t}</text>`;
  svg += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(sig)}" y2="${y(sig)}" stroke="#b9b6ac" stroke-dasharray="3 3"/>`;
  svg += `<line class="axis" x1="${x(0)}" x2="${x(0)}" y1="${pad.t}" y2="${H - pad.b}"/>`;
  const points = window.VOLCANO.slice().reverse();
  for (const [, d, v] of points) {
    const color = v < sig ? "#cfccc2" : d < 0 ? "#2f5d8a" : "#b4441c";
    svg += `<circle cx="${x(d).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.6" fill="${color}" fill-opacity="${v < sig ? 0.8 : 0.75}"/>`;
  }
  const placed = [];
  const overlaps = (box) => placed.some((p) => box.x1 < p.x2 && box.x2 > p.x1 && box.y1 < p.y2 && box.y2 > p.y1);
  for (const [gene, d, v] of window.VOLCANO.slice(0, labels)) {
    const px = x(d);
    const py = y(v);
    const w = gene.length * 6.6 + 6;
    const candidates = [
      { x: px + 5, y: py + 3, anchor: "start" },
      { x: px - 5, y: py + 3, anchor: "end" },
      { x: px + 5, y: py + 14, anchor: "start" },
      { x: px - 5, y: py + 14, anchor: "end" },
      { x: px + 5, y: py - 8, anchor: "start" },
    ];
    for (const c of candidates) {
      const x1 = c.anchor === "start" ? c.x : c.x - w;
      const box = { x1, x2: x1 + w, y1: c.y - 9, y2: c.y + 2 };
      if (overlaps(box)) continue;
      placed.push(box);
      svg += `<text class="lbl" style="font-size:10.5px" x="${c.x}" y="${c.y}" text-anchor="${c.anchor}">${gene}</text>`;
      break;
    }
  }
  svg += `<text x="${W - pad.r}" y="${pad.t + 8}" text-anchor="end">${tr("−log10 adj. p ↑ · mean difference →")}</text>`;
  svg += "</svg>";
  const wrap = el("<div></div>");
  wrap.innerHTML = svg + `<div class="chart-key"><span><i style="background:#2f5d8a"></i>${tr("Lower in label 1")}</span><span><i style="background:#b4441c"></i>${tr("Higher in label 1")}</span><span><i style="background:#cfccc2"></i>${tr("adj. p ≥ 0.05")}</span></div>`;
  return wrap;
}

function goTable() {
  const table = el(`<table class="mini-table"><thead><tr><th>${tr("Term")}</th><th class="num">${tr("Genes")}</th><th class="num">p</th><th>${tr("Direction")}</th></tr></thead><tbody></tbody></table>`);
  for (const row of window.GO_DEMO) {
    $("tbody", table).append(el(`<tr><td>${tr(row.term)}</td><td class="num">${row.genes}</td><td class="num">${row.p}</td><td>${tr(row.direction)}</td></tr>`));
  }
  return table;
}

function openGOTab() {
  openArtifact("go", "GO enrichment", (pane) => {
    pane.append(el(`<p class="note">${tr("Demo stand-in with the shape of the enrichment table, built from the genes in job cf29c523. The product fills this from the local enrichment engine.")}</p>`));
    pane.append(goTable());
  });
}

/* ---------- Language ---------- */

function applyLang() {
  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  document.title = "MLOmics Atlas · " + tr("Research workspace");
  $("#lang").setAttribute("aria-label", tr("Language"));
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = tr(node.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    node.setAttribute("placeholder", tr(node.dataset.i18nPlaceholder));
  });
  document.querySelectorAll("[data-i18n-title]").forEach((node) => {
    node.title = tr(node.dataset.i18nTitle);
  });
  document.querySelectorAll("#lang button").forEach((button) => {
    button.classList.toggle("active", button.dataset.lang === state.lang);
  });
  $("#thread-title").textContent = state.titleSource ? clip(tr(state.titleSource)) : tr("New session");
  if (input.dataset.canonical) input.value = tr(input.dataset.canonical);
  renderTokens();
  if (state.tabs.length) showTab(state.active);
  if (!state.busy && log.querySelector(".home")) renderHome();
}

function setLang(lang) {
  if (lang !== "en" && lang !== "zh") return;
  state.lang = lang;
  try { localStorage.setItem("mlomics-lang", lang); } catch (_) { /* ignore */ }
  applyLang();
}

/* ---------- Boot ---------- */

$("#lang").addEventListener("click", (event) => {
  const lang = event.target.dataset.lang;
  if (lang) setLang(lang);
});

applyLang();
renderHome();

$("#nav").addEventListener("click", (event) => {
  const link = event.target.closest("[data-view]");
  if (!link) return;
  event.preventDefault();
  if (typeof showAgent === "function") showAgent(false);
  openView(link.dataset.view);
});

document.querySelector(".rail-section").addEventListener("click", (event) => {
  const button = event.target.closest("[data-session]");
  if (!button) return;
  document.querySelectorAll(".session").forEach((item) => item.classList.toggle("active", item === button));
  const session = button.dataset.session;
  if (session === "new") {
    if (typeof resetToNewConversation === "function") {
      resetToNewConversation();
    } else {
      cancelPendingGate();
      state.epoch += 1;
      log.innerHTML = "";
      state.titleSource = null;
      $("#thread-title").textContent = tr("New session");
      renderHome();
    }
  } else if (session === "pam50") openTaskTab("brca-pam50");
  else if (session === "esca") openTaskTab("esca-clustering");
  else if (session === "pfi") openTaskTab("brca-pfi");
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".context-menu") && !event.target.closest(".token.add")) {
    document.querySelector(".context-menu")?.remove();
  }
  const opener = event.target.closest("[data-open]");
  if (opener) {
    if (opener.classList.contains("brand")) event.preventDefault();
    if (typeof showAgent === "function") showAgent(false);
    openView(opener.dataset.open);
  }
});
