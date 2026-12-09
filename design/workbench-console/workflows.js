// Workflow views for the prototype: gene query, download cart, parameterised runs.
// Every number on these screens is generated from a fixed seed so a demo is repeatable;
// none of it is a computation. In the product these panels call the same backend
// endpoints the live portal uses (/api/query, /api/data/download, /api/jobs).

/* ---------- Deterministic demo values ---------- */

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function randomFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function gaussianFrom(rnd) {
  const u = Math.max(rnd(), 1e-12);
  const v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const QUERY_GENES = ["ESR1", "GREB1", "TP53", "PIK3CA", "BRCA1", "GATA3", "DBNDD2", "KRT8P41", "EGFR", "KRAS", "VHL", "IDH1", "ERBB2", "PTEN", "MYC", "STK11"];

function geneProfile(gene) {
  const hit = window.VOLCANO.find((row) => row[0] === gene);
  const seed = hashSeed(gene);
  return {
    base: 6.4 + (seed % 90) / 24,
    diff: hit ? hit[1] : ((seed % 200) - 100) / 120,
  };
}

const _sampleCache = new Map();

function cohortSamples(cohortId) {
  if (_sampleCache.has(cohortId)) return _sampleCache.get(cohortId);
  const cohort = window.COHORT_BY_ID[cohortId] || window.COHORT_BY_ID.BRCA;
  const n = cohort.samples;
  const labelSet = window.LABELS.find((item) => item.cohort === cohort.id);
  const k = Math.max(2, Math.min(6, labelSet ? labelSet.k : 2));
  const shares = [0.53, 0.06, 0.18, 0.13, 0.1, 0.06].slice(0, k);
  const total = shares.reduce((sum, x) => sum + x, 0);
  const counts = shares.map((x) => Math.round((x / total) * n));
  counts[0] += n - counts.reduce((sum, x) => sum + x, 0);

  const samples = [];
  let label = 0;
  for (let i = 0; i < n; i++) {
    while (counts[label] === 0) label = (label + 1) % k;
    counts[label] -= 1;
    samples.push({
      id: cohort.id + "-" + String(i + 1).padStart(4, "0"),
      label,
    });
  }
  _sampleCache.set(cohortId, samples);
  return samples;
}

function sampleValue(cohortId, gene, sampleIndex, label) {
  const profile = geneProfile(gene);
  const rnd = randomFrom(hashSeed(cohortId + "|" + gene + "|" + sampleIndex));
  return profile.base + (label === 1 ? profile.diff : 0) + gaussianFrom(rnd) * 0.85;
}

function featureStats(values) {
  const n = values.length;
  const mean = values.reduce((sum, v) => sum + v, 0) / n;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / Math.max(1, n - 1);
  const sorted = [...values].sort((a, b) => a - b);
  return {
    n,
    mean,
    sd: Math.sqrt(variance),
    min: sorted[0],
    max: sorted[n - 1],
    q1: sorted[Math.floor(n * 0.25)],
    median: sorted[Math.floor(n * 0.5)],
    q3: sorted[Math.floor(n * 0.75)],
  };
}

function pearson(pairs) {
  const n = pairs.length;
  const mx = pairs.reduce((s, p) => s + p[0], 0) / n;
  const my = pairs.reduce((s, p) => s + p[1], 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (const [x, y] of pairs) {
    num += (x - mx) * (y - my);
    dx += (x - mx) ** 2;
    dy += (y - my) ** 2;
  }
  return num / Math.sqrt(dx * dy || 1);
}

function histogram(values, bins = 16) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const width = (hi - lo) / bins || 1;
  const counts = new Array(bins).fill(0);
  for (const v of values) {
    const index = Math.min(bins - 1, Math.floor((v - lo) / width));
    counts[index] += 1;
  }
  return { lo, hi, width, counts, max: Math.max(...counts) };
}

/* ---------- Gene query ---------- */

const queryState = { cohort: "BRCA", view: "Top", category: "Gene", gene: "ESR1", gene2: "GREB1" };

function renderQuery(pane) {
  pane.append(el(`<p class="note" style="margin-top:0">${tr("Pick a cohort, a view and a category, then read one feature across every sample. Values here are generated for the demo.")}</p>`));

  const form = el(`
    <article class="panel query-form">
      <header class="panel-head"><div><h2>${tr("Feature query")}</h2><p>${tr("Same scope as the live Explore page: cohort, view, category, feature.")}</p></div></header>
      <div class="query-row">
        <label>${tr("Cohort")}<select id="q-cohort"></select></label>
        <label>${tr("View")}<select id="q-view"></select></label>
        <label>${tr("Category")}<select id="q-category"></select></label>
        <label class="wide">${tr("Feature")}<input id="q-gene" list="q-gene-list" value="${queryState.gene}" /><datalist id="q-gene-list"></datalist></label>
        <button class="btn solid small" type="button" id="q-run">${tr("Query")}</button>
      </div>
      <div class="query-row second">
        <label class="wide">${tr("Second feature, for correlation")}<input id="q-gene2" list="q-gene-list" value="${queryState.gene2}" /></label>
        <label class="wide">${state.lang === "zh" ? "RNA 定量与基因集规格 (Fig. 2a)" : "RNA variant & feature key (Fig. 2a)"}
          <select id="q-rna-variant">
            <option value="tpm_all">${state.lang === "zh" ? "全基因 (59,427) · log2(TPM+1) [默认]" : "All genes (59,427) · log2(TPM+1) [default]"}</option>
            <option value="tpm_pc">${state.lang === "zh" ? "蛋白编码 Gene PC (19,938) · log2(TPM+1)" : "Protein-coding Gene PC (19,938) · log2(TPM+1)"}</option>
            <option value="fpkm_all">${state.lang === "zh" ? "全基因 (59,427) · log2(FPKM+1) [可选]" : "All genes (59,427) · log2(FPKM+1) [optional]"}</option>
          </select>
        </label>
      </div>
    </article>`);

  const cohorts = $("select#q-cohort", form);
  for (const c of window.COHORTS) cohorts.append(el(`<option value="${c.id}">${c.id} · ${tr(c.name)}</option>`));
  cohorts.value = queryState.cohort;

  const views = $("select#q-view", form);
  for (const v of window.VIEWS) views.append(el(`<option value="${v}">${v}</option>`));
  views.value = queryState.view;

  const categories = $("select#q-category", form);
  for (const o of window.OMICS) categories.append(el(`<option value="${o.id}">${tr(o.label)}</option>`));
  categories.value = queryState.category;

  const list = $("#q-gene-list", form);
  for (const gene of QUERY_GENES) list.append(el(`<option value="${gene}">`));

  const results = el('<div class="query-results"></div>');
  pane.append(form, results);

  const run = () => {
    queryState.cohort = cohorts.value;
    queryState.view = views.value;
    queryState.category = categories.value;
    queryState.gene = ($("#q-gene", form).value.trim().toUpperCase().match(/^[A-Z0-9_.-]{1,40}$/) || ["ESR1"])[0];
    queryState.gene2 = ($("#q-gene2", form).value.trim().toUpperCase().match(/^[A-Z0-9_.-]{1,40}$/) || ["GREB1"])[0];
    results.innerHTML = "";
    results.append(queryResults(queryState));
  };
  $("#q-run", form).onclick = run;
  form.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.tagName === "INPUT") { event.preventDefault(); run(); }
  });

  results.append(queryResults(queryState));
}

let lastQuery = null;

function queryValues(state) {
  const samples = cohortSamples(state.cohort);
  const key = state.cohort + "|" + state.view + "|" + state.category + "|" + state.gene + "|" + state.gene2;
  if (lastQuery && lastQuery.key === key) return lastQuery.data;
  const primary = samples.map((s, i) => sampleValue(state.cohort, state.gene, i, s.label));
  const secondary = samples.map((s, i) => sampleValue(state.cohort, state.gene2, i, s.label));
  const data = { samples, primary, secondary };
  lastQuery = { key, data };
  return data;
}

function queryResults(state) {
  const { samples, primary, secondary } = queryValues(state);
  const stats = featureStats(primary);
  const second = featureStats(secondary);
  const r = pearson(samples.map((_, i) => [primary[i], secondary[i]]));
  const cohort = window.COHORT_BY_ID[state.cohort];
  const wrap = el('<div class="query-output"></div>');

  wrap.append(el(`
    <article class="panel">
      <header class="panel-head">
        <div><h2>${tr("{gene} · {cohort}", { gene: state.gene, cohort: state.cohort })}</h2>
          <p>${tr("{view} view · {category} · {n} samples · generated values, not a calculation", { view: state.view, category: tr(state.category), n: fmt(stats.n) })}</p></div>
        <div class="query-actions">
          <button class="btn ghost small" type="button" data-export="samples">${tr("Export sample values")}</button>
          <button class="btn ghost small" type="button" data-export="correlation">${tr("Export pairs")}</button>
        </div>
      </header>
      <div class="stat-row">
        <div><span>${tr("Mean")}</span><b>${stats.mean.toFixed(2)}</b></div>
        <div><span>${tr("SD")}</span><b>${stats.sd.toFixed(2)}</b></div>
        <div><span>${tr("Median")}</span><b>${stats.median.toFixed(2)}</b></div>
        <div><span>${tr("Range")}</span><b>${stats.min.toFixed(2)} – ${stats.max.toFixed(2)}</b></div>
        <div><span>${tr("Missing")}</span><b>0</b></div>
      </div>
    </article>`));

  const chart = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("Distribution")}</h2><p>${tr("All {n} samples, 16 bins.", { n: fmt(stats.n) })}</p></div></header>
      <div class="chart-box"></div>
    </article>`);
  $(".chart-box", chart).append(histogramChart(primary, state.gene));
  wrap.append(chart);

  const table = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("Per-sample values")}</h2><p>${tr("First 40 of {n} samples, ordered by sample id.", { n: fmt(stats.n) })}</p></div></header>
      <table class="mini-table sample-table"><thead><tr>
        <th>${tr("Sample")}</th><th class="num">${tr("Label")}</th><th class="num">${escapeHtml(state.gene)}</th><th class="num">${escapeHtml(state.gene2)}</th>
      </tr></thead><tbody></tbody></table>
    </article>`);
  for (let i = 0; i < Math.min(40, samples.length); i++) {
    $("tbody", table).append(el(`<tr>
      <td><code>${samples[i].id}</code></td>
      <td class="num">${samples[i].label}</td>
      <td class="num">${primary[i].toFixed(2)}</td>
      <td class="num">${secondary[i].toFixed(2)}</td></tr>`));
  }
  wrap.append(table);

  const corr = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("{a} against {b}", { a: state.gene, b: state.gene2 })}</h2><p>${tr("Pearson r = {r} over {n} samples.", { r: r.toFixed(3), n: fmt(stats.n) })}</p></div></header>
      <div class="chart-box"></div>
    </article>`);
  $(".chart-box", corr).append(scatterChart(primary, secondary, state.gene, state.gene2));
  wrap.append(corr);

  wrap.querySelectorAll("[data-export]").forEach((button) => {
    button.onclick = () => {
      if (button.dataset.export === "samples") {
        const rows = [["sample", "label", state.gene, state.gene2]];
        samples.forEach((s, i) => rows.push([s.id, s.label, primary[i].toFixed(4), secondary[i].toFixed(4)]));
        downloadCsv(`${state.cohort}_${state.gene}_${state.view}.csv`, rows);
      } else {
        const rows = [["x", "y"]];
        samples.forEach((_, i) => rows.push([primary[i].toFixed(4), secondary[i].toFixed(4)]));
        downloadCsv(`${state.cohort}_${state.gene}_${state.gene2}_pairs.csv`, rows);
      }
    };
  });

  void cohort;
  void second;
  return wrap;
}

function histogramChart(values, gene) {
  const W = 620;
  const H = 190;
  const pad = { l: 34, r: 12, t: 12, b: 26 };
  const h = histogram(values);
  const x = (i) => pad.l + (i / h.counts.length) * (W - pad.l - pad.r);
  const bw = (W - pad.l - pad.r) / h.counts.length;
  const y = (v) => H - pad.b - (v / h.max) * (H - pad.t - pad.b);
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(gene)} distribution">`;
  for (const bar of [0, Math.round(h.max / 2), h.max]) {
    svg += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(bar)}" y2="${y(bar)}"/><text x="${pad.l - 6}" y="${y(bar) + 3}" text-anchor="end">${bar}</text>`;
  }
  h.counts.forEach((count, i) => {
    svg += `<rect x="${(x(i) + 1).toFixed(1)}" y="${y(count).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(H - pad.b - y(count)).toFixed(1)}" fill="#9aa6b2" />`;
  });
  for (let i = 0; i <= 4; i++) {
    const value = h.lo + (h.hi - h.lo) * (i / 4);
    svg += `<text x="${x((i / 4) * h.counts.length)}" y="${H - 10}" text-anchor="middle">${value.toFixed(1)}</text>`;
  }
  svg += "</svg>";
  const wrap = el("<div></div>");
  wrap.innerHTML = svg;
  return wrap;
}

function scatterChart(xs, ys, geneA, geneB) {
  const W = 620;
  const H = 240;
  const pad = { l: 40, r: 14, t: 12, b: 30 };
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const yMin = Math.min(...ys), yMax = Math.max(...ys);
  const x = (v) => pad.l + ((v - xMin) / (xMax - xMin || 1)) * (W - pad.l - pad.r);
  const y = (v) => H - pad.b - ((v - yMin) / (yMax - yMin || 1)) * (H - pad.t - pad.b);
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="correlation">`;
  for (let i = 0; i <= 3; i++) {
    const v = xMin + ((xMax - xMin) * i) / 3;
    svg += `<text x="${x(v)}" y="${H - 10}" text-anchor="middle">${v.toFixed(1)}</text>`;
  }
  for (let i = 0; i <= 3; i++) {
    const v = yMin + ((yMax - yMin) * i) / 3;
    svg += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${pad.l - 6}" y="${y(v) + 3}" text-anchor="end">${v.toFixed(1)}</text>`;
  }
  const step = Math.max(1, Math.floor(xs.length / 400));
  for (let i = 0; i < xs.length; i += step) {
    svg += `<circle cx="${x(xs[i]).toFixed(1)}" cy="${y(ys[i]).toFixed(1)}" r="2.2" fill="#2f5d8a" fill-opacity="0.45"/>`;
  }
  svg += `<text x="${W - pad.r - 6}" y="${pad.t + 10}" text-anchor="end">${escapeHtml(geneA)} → · ${escapeHtml(geneB)} ↑</text>`;
  svg += "</svg>";
  const wrap = el("<div></div>");
  wrap.innerHTML = svg;
  return wrap;
}

/* ---------- Download cart ---------- */

let fileCache = null;
const cart = new Set();
const downloadFilter = { cohort: "all", view: "all", category: "all", search: "" };
let listLimit = 60;

function featureCount(value) {
  if (!value) return null;
  const match = String(value).match(/[\d,]+/);
  return match ? parseInt(match[0].replace(/,/g, ""), 10) : null;
}

function publishedFiles() {
  if (fileCache) return fileCache;
  const files = [];
  for (const cohort of window.COHORTS) {
    const categories = cohort.omics.split(" ");
    for (const view of window.VIEWS) {
      if (view === "Normal" && !cohort.normal) continue;
      const list = view === "Normal" ? (cohort.normalOmics || ["Gene"]) : categories;
      for (const category of list) {
        const features = featureCount(view === "Normal" ? window.FEATURES.Full[category] : window.FEATURES[view][category]);
        if (!features) continue;
        files.push({
          id: cohort.id + "|" + view + "|" + category,
          cohort: cohort.id,
          view,
          category,
          features,
          samples: cohort.samples,
          bytes: Math.round(features * cohort.samples * 4.2),
        });
      }
    }
  }
  fileCache = files;
  return files;
}

function formatBytes(bytes) {
  if (bytes >= 1e9) return (bytes / 1e9).toFixed(2) + " GB";
  if (bytes >= 1e6) return (bytes / 1e6).toFixed(1) + " MB";
  return (bytes / 1e3).toFixed(0) + " KB";
}

function visibleFiles() {
  const raw = downloadFilter.search.trim().toLowerCase();
  const aliasCohort = Object.entries(COHORT_ALIASES).find(([k]) => k.toLowerCase() === raw)?.[1]?.toLowerCase();
  const q = aliasCohort || (raw === "original" ? "full" : raw === "methy" ? "methyl" : raw === "mrna" ? "gene" : raw);
  return publishedFiles().filter((file) => {
    const paperTags = (window.PAPER_DATASETS?.[file.cohort] || []).join(" ").toLowerCase();
    return (downloadFilter.cohort === "all" || file.cohort === downloadFilter.cohort) &&
      (!downloadFilter.cohorts || downloadFilter.cohorts.includes(file.cohort)) &&
      (downloadFilter.view === "all" || file.view === downloadFilter.view) &&
      (downloadFilter.category === "all" || file.category === downloadFilter.category) &&
      (!q || file.id.toLowerCase().includes(q) || paperTags.includes(raw));
  });
}

function renderDownloadsWorkflow(pane) {
  pane.append(el(`<p class="note" style="margin-top:0">${tr("Filter the published matrices, add them to the list, then start the batch. In the product each row is one CSV served by /api/data/download.")}</p>`));

  const controls = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("File selection")}</h2><p>${tr("One row per cohort, view and category. Sizes are estimated from the published feature counts.")}</p></div></header>
      <div class="preset-bundles" id="d-presets"></div>
      <div class="filter-row">
        <label>${tr("Cohort")}<select id="d-cohort"></select></label>
        <label>${tr("View")}<select id="d-view"></select></label>
        <label>${tr("Category")}<select id="d-category"></select></label>
        <label class="wide">${tr("Search")}<input id="d-search" placeholder="${tr("BRCA, GS-BRCA, Imp-LGG, Original or Methyl")}" value="${escapeHtml(downloadFilter.search)}" /></label>
        <button class="btn ghost small" type="button" id="d-select">${tr("Select visible")}</button>
        <button class="btn ghost small" type="button" id="d-clear">${tr("Clear")}</button>
      </div>
    </article>`);

  const cohortSelect = $("select#d-cohort", controls);
  cohortSelect.append(el(`<option value="all">${tr("All cohorts")}</option>`));
  for (const c of window.COHORTS) cohortSelect.append(el(`<option value="${c.id}">${c.id}</option>`));
  cohortSelect.value = downloadFilter.cohort;

  const viewSelect = $("select#d-view", controls);
  viewSelect.append(el(`<option value="all">${tr("All views")}</option>`));
  for (const v of window.VIEWS) viewSelect.append(el(`<option value="${v}">${v}</option>`));
  viewSelect.value = downloadFilter.view;

  const categorySelect = $("select#d-category", controls);
  categorySelect.append(el(`<option value="all">${tr("All categories")}</option>`));
  for (const o of window.OMICS) categorySelect.append(el(`<option value="${o.id}">${tr(o.label)}</option>`));
  categorySelect.value = downloadFilter.category;

  const cartPanel = el('<article class="panel cart-panel"></article>');
  const listPanel = el('<article class="panel file-panel"></article>');

  const refreshCart = () => {
    const chosen = publishedFiles().filter((file) => cart.has(file.id));
    const bytes = chosen.reduce((sum, file) => sum + file.bytes, 0);
    cartPanel.innerHTML = `
      <header class="panel-head">
        <div><h2>${tr("Download list")}</h2><p>${tr("{n} files · {size}", { n: chosen.length, size: formatBytes(bytes) })}</p></div>
        <button class="btn solid small" type="button" id="d-start"${chosen.length ? "" : " disabled"}>${tr("Start batch")}</button>
      </header>
      <div class="cart-body"></div>`;
    const body = $(".cart-body", cartPanel);
    if (!chosen.length) {
      body.append(el(`<p class="empty">${tr("Nothing selected yet. Tick rows below, or use Select visible.")}</p>`));
    } else {
      chosen.slice(0, 12).forEach((file) => body.append(el(`<div class="cart-row"><code>${file.id}</code><span>${formatBytes(file.bytes)}</span></div>`)));
      if (chosen.length > 12) body.append(el(`<p class="empty">${tr("{n} more", { n: chosen.length - 12 })}</p>`));
    }
    const start = $("#d-start", cartPanel);
    if (start) start.onclick = () => startBatch(chosen, body, start);
  };

  const refreshList = () => {
    const files = visibleFiles();
    listPanel.innerHTML = `
      <header class="panel-head"><div><h2>${tr("Published matrices")}</h2><p>${tr("{n} files match. Showing {shown}.", { n: files.length, shown: Math.min(listLimit, files.length) })}</p></div></header>
      <table class="mini-table file-table"><thead><tr>
        <th class="tick"></th><th>${tr("File")}</th><th>${tr("Cohort")}</th><th>${tr("View")}</th><th>${tr("Category")}</th>
        <th class="num">${tr("Features")}</th><th class="num">${tr("Samples")}</th><th class="num">${tr("Size")}</th>
      </tr></thead><tbody></tbody></table>`;
    const body = $("tbody", listPanel);
    files.slice(0, listLimit).forEach((file) => {
      const row = el(`<tr class="${cart.has(file.id) ? "picked" : ""}">
        <td class="tick"><input type="checkbox" ${cart.has(file.id) ? "checked" : ""} aria-label="${file.id}" /></td>
        <td><code>${file.cohort}_${file.category}_${file.view}.csv</code></td>
        <td>${file.cohort}</td><td>${file.view}</td><td class="muted">${tr(file.category)}</td>
        <td class="num">${fmt(file.features)}</td><td class="num">${fmt(file.samples)}</td><td class="num">${formatBytes(file.bytes)}</td></tr>`);
      const toggle = () => {
        if (cart.has(file.id)) cart.delete(file.id); else cart.add(file.id);
        refreshList();
        refreshCart();
      };
      $("input", row).onchange = toggle;
      row.onclick = (event) => {
        if (event.target.tagName === "INPUT") return;
        toggle();
      };
      body.append(row);
    });
    if (files.length > listLimit) {
      const more = el(`<button class="btn ghost small" type="button">${tr("Load {n} more", { n: Math.min(60, files.length - listLimit) })}</button>`);
      more.onclick = () => { listLimit += 60; refreshList(); };
      const holder = el('<div class="load-more"></div>');
      holder.append(more);
      listPanel.append(holder);
    }
  };

  const apply = () => {
    downloadFilter.cohorts = null;
    downloadFilter.cohort = cohortSelect.value;
    downloadFilter.view = viewSelect.value;
    downloadFilter.category = categorySelect.value;
    downloadFilter.search = $("#d-search", controls).value;
    listLimit = 60;
    refreshList();
  };
  cohortSelect.onchange = apply;
  viewSelect.onchange = apply;
  categorySelect.onchange = apply;
  $("#d-search", controls).oninput = apply;
  $("#d-select", controls).onclick = () => {
    visibleFiles().forEach((file) => cart.add(file.id));
    refreshList();
    refreshCart();
  };
  $("#d-clear", controls).onclick = () => {
    cart.clear();
    refreshList();
    refreshCart();
  };

  pane.append(controls, cartPanel, listPanel);
  if (typeof mountDownloadPresets === "function") {
    mountDownloadPresets($("#d-presets", controls), () => {
      cohortSelect.value = downloadFilter.cohort;
      viewSelect.value = downloadFilter.view;
      categorySelect.value = downloadFilter.category;
      $("#d-search", controls).value = downloadFilter.search;
      refreshList();
      refreshCart();
    });
  }
  refreshCart();
  refreshList();

  const coverage = el('<div class="coverage-block"></div>');
  pane.append(coverage);
  renderDownloads(coverage);
}

function startBatch(files, body, button) {
  if (!files.length) return;
  button.disabled = true;
  body.innerHTML = "";
  const rows = files.slice(0, 8).map((file) => {
    const row = el(`<div class="cart-row"><code>${file.id}</code><span>${tr("queued")}</span></div>`);
    body.append(row);
    return row;
  });
  if (files.length > 8) body.append(el(`<p class="empty">${tr("{n} more", { n: files.length - 8 })}</p>`));
  let done = 0;
  const timer = setInterval(() => {
    const row = rows[done];
    if (row) $("span", row).textContent = tr("ready");
    done += 1;
    if (done >= rows.length) {
      clearInterval(timer);
      const manifest = [["file", "cohort", "view", "category", "features", "samples", "bytes"]];
      files.forEach((file) => manifest.push([`${file.cohort}_${file.category}_${file.view}.csv`, file.cohort, file.view, file.category, file.features, file.samples, file.bytes]));
      downloadCsv("download-manifest.csv", manifest);
      body.append(el(`<p class="empty">${tr("Prepared {n} files. The manifest CSV lists what the batch would fetch.", { n: files.length })}</p>`));
      button.disabled = false;
    }
  }, 180);
}

/* ---------- Parameterised runs ---------- */

const GENE_TOOLS = new Set(window.ANALYSIS.filter(([group]) => group !== "Clustering").flatMap(([, tools]) => tools));
const CLUSTER_TOOLS = new Set(["Consensus clustering", "Cluster tracking"]);

function openRunForm(spec) {
  const id = "run-" + (spec.kind === "analysis" ? spec.tool : spec.task ? spec.task.id : "benchmark");
  openArtifact(id, spec.kind === "analysis" ? tr("Run {tool}", { tool: spec.tool }) : tr("Run {task}", { task: spec.task ? spec.task.name : "" }), (pane) => {
    if (spec.kind === "analysis") renderAnalysisForm(pane, spec.tool);
    else renderBenchmarkForm(pane, spec.task);
  });
}

function renderAnalysisForm(pane, toolId) {
  const tool = window.ANALYSIS.flatMap(([, tools]) => tools).find((name) => name === toolId) || toolId;
  const cohort = state.tokens.find((t) => t.kind === "cohort")?.label || state.selected;

  pane.append(el(`<div class="callout">${tr("The live portal submits these parameters to the analysis engine. This prototype records the run and produces the same artifact set from demo values.")}</div>`));

  const panel = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr(tool)}</h2><p>${tr("Parameters")}</p></div></header>
      <div class="param-grid">
        <label>${tr("Cohort")}<select id="a-cohort"></select></label>
        <label>${tr("View")}<select id="a-view"></select></label>
        <label>${tr("Category")}<select id="a-category"></select></label>
        ${GENE_TOOLS.has(toolId) ? `<label class="wide">${tr("Genes")}<input id="a-genes" value="ESR1, GREB1, TP53" /></label>` : ""}
        ${toolId === "Volcano plot" || toolId === "KEGG enrichment" || toolId === "GO enrichment" || toolId === "GSEA" || toolId === "Pathway analysis" ? `<label class="wide">${tr("Subtype contrast")}<select id="a-contrast"></select></label>` : ""}
        ${GENE_TOOLS.has(toolId) ? `<label>${tr("Adjusted p")}<input id="a-p" value="0.05" /></label>` : ""}
        ${CLUSTER_TOOLS.has(toolId) ? `<label>${tr("Clusters")}<input id="a-k" value="3" /></label>` : ""}
      </div>
      <div class="param-actions">
        <button class="btn solid small" type="button" id="a-run">${tr("Submit run")}</button>
        <button class="btn small" type="button" id="a-helix">${tr("Let Helix run & interpret")}</button>
        <span class="muted small-note">${tr("Renders interactive chart, summary and downloadable artifacts.")}</span>
      </div>
    </article>`);

  const cohortSelect = $("select#a-cohort", panel);
  for (const c of window.COHORTS) cohortSelect.append(el(`<option value="${c.id}">${c.id} · ${tr(c.name)}</option>`));
  cohortSelect.value = window.COHORT_BY_ID[cohort] ? cohort : "BRCA";

  const viewLabels = {
    Top: tr("Top · High-variance subset (fast, recommended)"),
    Aligned: tr("Aligned · Cross-cancer shared features"),
    Full: tr("Full (Original) · Complete raw features"),
    Normal: tr("Normal · Matched normal tissue"),
  };
  const viewSelect = $("select#a-view", panel);
  for (const v of window.VIEWS) viewSelect.append(el(`<option value="${v}">${viewLabels[v] || v}</option>`));

  const fillContrasts = () => {
    const contrastSelect = $("select#a-contrast", panel);
    if (!contrastSelect) return;
    contrastSelect.replaceChildren();
    const list = window.SUBTYPE_CONTRASTS?.[cohortSelect.value] || window.SUBTYPE_CONTRASTS?.DEFAULT || ["Subtype A vs Subtype B"];
    for (const item of list) contrastSelect.add(new Option(tr(item), item));
  };
  fillContrasts();
  cohortSelect.onchange = fillContrasts;

  const categorySelect = $("select#a-category", panel);
  for (const o of window.OMICS) categorySelect.append(el(`<option value="${o.id}">${tr(o.label)}</option>`));
  categorySelect.value = "Gene";

  pane.append(panel);

  const helixBtn = $("#a-helix", panel);
  if (helixBtn) {
    helixBtn.onclick = () => {
      selectCohort(cohortSelect.value);
      send(`在 ${cohortSelect.value} 上运行 ${tr(tool)}`);
    };
  }

  $("#a-run", panel).onclick = () => {
    const params = {
      view: viewSelect.value,
      category: categorySelect.value,
      genes: $("#a-genes", panel) ? $("#a-genes", panel).value : "",
      contrast: $("#a-contrast", panel) ? $("#a-contrast", panel).value : "",
      p: $("#a-p", panel) ? $("#a-p", panel).value : "",
      k: $("#a-k", panel) ? $("#a-k", panel).value : "",
    };
    const job = createDemoJob({
      kind: "analysis",
      cohort: cohortSelect.value,
      name: tool,
      params,
      metric: toolId === "Volcano plot" ? "2,643 significant features" : "",
    });
    openJobTab(job);
  };
}

function renderBenchmarkForm(pane, task) {
  pane.append(el(`<div class="callout">${tr("The live portal submits this to the benchmark runner. The prototype records the job, its log and its artifacts.")}</div>`));

  const isImpute = task.track === "reconstruction";
  const isCluster = task.track === "subtyping";
  const panel = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr(task.name)}</h2><p>${task.cohortLabel} · ${task.metric}</p></div></header>
      <div class="param-grid">
        <label>${tr("Cohort")}<select id="b-cohort"></select></label>
        <label>${tr("View")}<select id="b-view"></select></label>
        <label>${tr("Category")}<select id="b-category"></select></label>
        <label>${tr("Method")}<select id="b-method"></select></label>
        ${isImpute ? `<label>${tr("Missing rate")}<select id="b-missing"><option value="30%">30%</option><option value="50%" selected>50%</option><option value="70%">70%</option></select></label>` : ""}
        ${isCluster ? `<label>${tr("Clusters")}<input id="b-k" value="${task.k || 3}" /></label>` : ""}
        <label>${tr("Epochs")}<input id="b-epochs" value="50" /></label>
        <label>${tr("Seed")}<input id="b-seed" value="2026" /></label>
      </div>
      <div class="param-actions">
        <button class="btn solid small" type="button" id="b-run">${tr("Submit run")}</button>
        <span class="muted small-note">${tr("A job appears in Runs with its log and artifacts.")}</span>
      </div>
    </article>`);

  const cohortSelect = $("select#b-cohort", panel);
  for (const c of window.COHORTS) cohortSelect.append(el(`<option value="${c.id}">${c.id} · ${tr(c.name)}</option>`));
  cohortSelect.value = task.cohort && window.COHORT_BY_ID[task.cohort] ? task.cohort : "BRCA";

  const viewSelect = $("select#b-view", panel);
  for (const v of window.VIEWS) viewSelect.append(el(`<option value="${v}">${v === "Full" ? "Full (Original)" : v}</option>`));
  viewSelect.value = "Top";

  const categorySelect = $("select#b-category", panel);
  for (const o of window.OMICS) categorySelect.append(el(`<option value="${o.id}">${tr(o.label)}</option>`));
  categorySelect.value = "Gene";

  const methodSelect = $("select#b-method", panel);
  const upstreamGroup = isImpute ? "imputation" : isCluster ? "clustering" : task.track === "phenotype" ? "classification" : null;
  const methodNames = new Set([
    ...task.official.map(([name]) => name),
    ...(task.external || []).map(([name]) => name),
    ...window.METHODS.filter((m) => upstreamGroup && m.upstream === upstreamGroup).map((m) => m.id),
  ]);
  for (const name of methodNames) methodSelect.append(el(`<option value="${name}">${name}</option>`));

  pane.append(panel);

  $("#b-run", panel).onclick = () => {
    const method = methodSelect.value;
    const published = (task.official.find((x) => x[0] === method) || (task.external || []).find((x) => x[0] === method) || [null, null])[1];
    const job = createDemoJob({
      kind: task.track,
      cohort: cohortSelect.value,
      name: method + " · " + task.name,
      metric: task.metric,
      published,
      params: {
        view: viewSelect.value,
        category: categorySelect.value,
        missing_rate: $("#b-missing", panel)?.value || "",
        k: $("#b-k", panel)?.value || "",
        epochs: $("#b-epochs", panel).value,
        seed: $("#b-seed", panel).value,
        task: task.name,
      },
    });
    openJobTab(job);
  };
}

/* ---------- Demo jobs, logs and artifacts ---------- */

let demoJobSeq = 0;
const demoJobs = new Map();

function createDemoJob(spec) {
  demoJobSeq += 1;
  const id = "dm" + (0x1000 + demoJobSeq).toString(16);
  const started = new Date();
  const job = Object.assign({
    id,
    started,
    status: "running",
    progress: 0,
    log: [],
  }, spec);
  demoJobs.set(id, job);
  window.RUNS.unshift({
    id,
    time: "just now",
    kind: job.kind,
    cohort: job.cohort,
    method: job.name,
    status: "running",
    result: "—",
    demo: true,
  });
  window.RUN_TOTALS.total += 1;
  const badge = document.querySelector('[data-view="runs"] em');
  if (badge) badge.textContent = window.RUN_TOTALS.total;

  const stamp = (offset) => {
    const d = new Date(started.getTime() + offset);
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
  };
  job.log.push(`[${stamp(0)}] resolve ${job.cohort} · ${job.params.view || "Top"} · ${job.params.category || "Gene"}`);
  job.log.push(`[${stamp(0)}] readiness ok: matrices indexed, runtime present`);
  job.log.push(`[${stamp(0)}] submit ${job.name}`);

  setTimeout(() => {
    job.log.push(`[${stamp(1200)}] loading matrix ${job.cohort}_${job.params.category || "Gene"}_${job.params.view || "Top"}.csv`);
    job.progress = 0.35;
    syncRunRow(job);
  }, 1200);
  setTimeout(() => {
    job.log.push(`[${stamp(2400)}] running ${job.name} ${job.params.epochs ? "epochs=" + job.params.epochs + " " : ""}seed=${job.params.seed || "2026"}`);
    job.progress = 0.7;
    syncRunRow(job);
  }, 2400);
  setTimeout(() => {
    job.status = "completed";
    job.progress = 1;
    job.log.push(`[${stamp(3600)}] metrics written: metrics.csv predictions.csv`);
    job.log.push(`[${stamp(3600)}] completed in 3.6s`);
    syncRunRow(job, job.metric ? job.metric : "completed");
    if (state.active && state.active.startsWith("job-")) showTab(state.active);
  }, 3600);
  return job;
}

function syncRunRow(job, result) {
  const row = window.RUNS.find((item) => item.id === job.id);
  if (!row) return;
  row.status = job.status;
  row.result = result || (job.status === "running" ? Math.round(job.progress * 100) + "%" : "—");
  if (["runs", "overview"].includes(state.active)) showTab(state.active);
  if (state.active === "job-" + job.id) showTab(state.active);
}

function openJobTab(job) {
  openArtifact("job-" + job.id, tr("Job {id}", { id: job.id }), (pane) => renderJob(pane, job));
}

function renderJob(pane, job) {
  const params = Object.entries(job.params || {})
    .filter(([, value]) => value !== "" && value != null)
    .map(([key, value]) => `<tr><td>${tr(key)}</td><td><code>${escapeHtml(String(value))}</code></td></tr>`)
    .join("");

  pane.append(el(`
    <article class="panel">
      <header class="panel-head">
        <div><h2>${escapeHtml(job.name)}</h2><p>${job.id} · ${job.cohort} · ${tr(job.kind)}</p></div>
        <span class="status ${job.status}"><i class="dot ${job.status === "completed" ? "ok" : job.status === "failed" ? "fail" : "run"}"></i>${tr(job.status)}</span>
      </header>
      <table class="mini-table param-table"><tbody>${params}</tbody></table>
    </article>`));

  if (typeof renderJobVisualPreview === "function") {
    renderJobVisualPreview(pane, job);
  }

  const logPanel = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("Log")}</h2><p>${tr("Tail of {id}.log", { id: job.id })}</p></div></header>
      <pre class="log-box"></pre>
    </article>`);
  $(".log-box", logPanel).textContent = job.log.join("\n") || "…";
  pane.append(logPanel);

  const artifacts = el(`
    <article class="panel">
      <header class="panel-head"><div><h2>${tr("Artifacts")}</h2><p>${tr("Written by the run. Each button produces the file in this browser.")}</p></div></header>
      <div class="artifact-list"></div>
    </article>`);
  const list = $(".artifact-list", artifacts);
  const addArtifact = (name, produce) => {
    const button = el(`<button class="btn ghost small" type="button">${name}</button>`);
    button.onclick = produce;
    list.append(button);
  };
  addArtifact("metrics.csv", () => {
    const rows = [["job", "cohort", "method", "metric", "value"]];
    rows.push([job.id, job.cohort, job.name, job.metric || "status", job.status === "completed" ? "ok" : job.status]);
    if (job.published != null) rows.push([job.id, job.cohort, job.name, "published", job.published]);
    downloadCsv(`${job.id}_metrics.csv`, rows);
  });
  addArtifact("analysis_summary.json", () => {
    downloadText(`${job.id}_summary.json`, JSON.stringify({
      job: job.id,
      cohort: job.cohort,
      method: job.name,
      status: job.status,
      params: job.params,
      metric: job.metric || null,
      published: job.published ?? null,
      note: "demo values",
    }, null, 2));
  });
  addArtifact("predictions.csv", () => {
    const rows = [["sample", "label", "predicted"]];
    cohortSamples(job.cohort).slice(0, 120).forEach((sample, i) => {
      rows.push([sample.id, sample.label, (sample.label + (i % 7 === 0 ? 1 : 0)) % 5]);
    });
    downloadCsv(`${job.id}_predictions.csv`, rows);
  });
  pane.append(artifacts);

  if (job.status !== "completed") {
    const note = el(`<p class="note">${tr("This job is still running; the log and artifacts update as it progresses.")}</p>`);
    pane.append(note);
  }
}

function downloadText(name, text) {
  const blob = new Blob([text], { type: "application/json" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Chat-driven intents ---------- */

const COHORT_ALIASES = {
  "GS-BRCA": "BRCA", "GS-COAD": "COAD", "GS-GBM": "GBM", "GS-LGG": "LGG", "GS-OV": "OV",
  "IMP-BRCA": "BRCA", "IMP-COAD": "COAD", "IMP-GBM": "GBM", "IMP-LGG": "LGG", "IMP-OV": "OV",
};

function detectCohorts(text) {
  const upper = text.toUpperCase();
  const found = [];
  for (const cohort of window.COHORTS) {
    const pattern = new RegExp("(^|[^A-Z0-9])" + cohort.id + "($|[^A-Z0-9])");
    if (pattern.test(upper) && !found.includes(cohort.id)) found.push(cohort.id);
  }
  for (const [alias, id] of Object.entries(COHORT_ALIASES)) {
    const pattern = new RegExp("(^|[^A-Z0-9])" + alias + "($|[^A-Z0-9])");
    if (pattern.test(upper) && !found.includes(id)) found.push(id);
  }
  return found;
}

function detectView(text) {
  const t = text.toLowerCase();
  if (/正常|normal/.test(t)) return "Normal";
  if (/aligned/.test(t)) return "Aligned";
  if (/full|完整/.test(t)) return "Full";
  if (/top|精简/.test(t)) return "Top";
  if (/original|原始/.test(t)) return "Full";
  return null;
}

function detectCategory(text) {
  const t = text.toLowerCase();
  if (/甲基化|methyl/.test(t)) return "Methyl";
  if (/isoform/.test(t)) return "Isoform";
  if (/mirna|microrna/.test(t)) return "miRNA";
  if (/cnv|拷贝数|copy number/.test(t)) return "CNV";
  if (/rppa|蛋白组|proteome/.test(t)) return "RPPA";
  if (/mrna|基因表达|gene expression|expression|表达/.test(t)) return "Gene";
  return null;
}

const GENE_VOCAB = new Set([...QUERY_GENES, ...window.VOLCANO.map((row) => row[0])]);
const NOT_A_GENE = new Set(["BRCA", "COAD", "GBM", "LGG", "OV", "ACC", "KIRC", "KIRP", "LIHC", "LUAD", "LUSC", "PRAD", "THCA", "THYM", "ESCA", "BLCA", "CESC", "CHOL", "DLBC", "HNSC", "KICH", "LAML", "MESO", "PAAD", "PCPG", "READ", "SARC", "SKCM", "STAD", "TGCT", "UCEC", "UCS", "UVM", "TOP", "FULL", "NORMAL", "ALIGNED", "GO", "GSEA", "KEGG", "CNV", "RPPA", "KM", "OS", "PFI", "DFS", "DSS", "DFI", "ARI", "SIL", "LPS", "MLP", "RSF", "SNF", "NEMO", "MICE", "SVD", "GAIN", "GRAPE", "XGBOOST"]);

function detectGenes(text) {
  const upper = text.toUpperCase();
  const tokens = upper.match(/\b[A-Z][A-Z0-9]{1,9}\b/g) || [];
  const out = [];
  for (const token of tokens) {
    if (GENE_VOCAB.has(token) && !NOT_A_GENE.has(token) && !out.includes(token)) out.push(token);
  }
  return out;
}

function detectMethod(text) {
  const t = text.toLowerCase();
  const names = [...window.METHODS.map((m) => m.id), ...window.EXTERNAL];
  return names
    .sort((a, b) => b.length - a.length)
    .find((name) => t.includes(name.toLowerCase())) || null;
}

const TASK_ALIASES = [
  [/pam50|分子分型|subtype class/, "BRCA PAM50"],
  [/esca.*histolog|histolog|组织学/, "ESCA histology"],
  [/holdout|留出中心|site/, "ESCA site holdout"],
  [/lgg.*grade|grade|分级/, "LGG grade"],
  [/pan[- ]?cancer|泛癌/, "Pan-cancer"],
  [/brca.*cluster|乳腺癌.*聚类/, "BRCA clustering"],
  [/esca.*cluster/, "ESCA clustering"],
  [/brca.*pfi|\bpfi\b/, "BRCA PFI"],
  [/kirc.*os/, "KIRC OS"],
  [/luad.*os/, "LUAD OS"],
  [/brca.*reconstruct|重建|reconstruct/, "BRCA reconstruction"],
  [/pam50.*missing|缺失.*pam50/, "BRCA PAM50 missing"],
  [/pfi.*missing/, "BRCA PFI missing"],
];

function detectTask(text) {
  const exact = Object.values(window.TASK_INDEX).sort((a,b) => b.name.length-a.name.length).find(task => text.toLowerCase().includes(task.name.toLowerCase()));
  if (exact) return exact;
  const t = text.toLowerCase();
  for (const [pattern, name] of TASK_ALIASES) {
    if (pattern.test(t)) return window.TASK_INDEX[Object.keys(window.TASK_INDEX).find((id) => window.TASK_INDEX[id].name === name)] || null;
  }
  return null;
}

const TOOL_SYNONYMS = [
  [/扩展.*go|extended go/, "Extended GO enrichment"],
  [/go 富集|go enrichment|go富集/, "GO enrichment"],
  [/gsea/, "GSEA"],
  [/kegg/, "KEGG enrichment"],
  [/通路|pathway/, "Pathway analysis"],
  [/分组热图|grouped heatmap/, "Grouped heatmap"],
  [/热图|heatmap/, "Multi-omics heatmap"],
  [/箱线|box ?plot/, "Expression box plot"],
  [/点图|dot ?plot/, "Expression dot plot"],
  [/单基因|single gene/, "Pan-cancer single gene"],
  [/一致性聚类|consensus/, "Consensus clustering"],
  [/聚类追踪|cluster tracking/, "Cluster tracking"],
  [/火山|volcano/, "Volcano plot"],
  [/kaplan|\bkm\b|生存曲线/, "Kaplan–Meier"],
  [/cox regression|cox 回归|\bcox\b(?!net)/, "Cox regression"],
];

function detectTool(text) {
  const t = text.toLowerCase();
  const exact = window.ANALYSIS.flatMap(([, tools]) => tools).sort((a,b)=>b.length-a.length).find(tool => t.includes(tool.toLowerCase()) || t.includes((window.ZH[tool] || tool).toLowerCase()));
  if (exact) return exact;
  for (const [pattern, name] of TOOL_SYNONYMS) {
    if (pattern.test(t)) return name;
  }
  return null;
}

function wantsQuery(text) {
  const t = text.toLowerCase();
  if (/差异|火山|differential|volcano|标志基因|marker gene|热点/.test(t)) return false;
  if (!/查询|查一下|查查|查看|query|表达|表达量|样本值|逐样本|分布|相关性|correlat|read out/.test(t)) return false;
  return detectGenes(text).length > 0 || /特征|feature/.test(t);
}

function wantsDownload(text) {
  const t = text.toLowerCase();
  if (/索引|ingest|导入|install|初始化/.test(t)) return false;
  return /下载|download|批量|清单|cart|取数/.test(t);
}

function wantsAnalysis(text) {
  return detectTool(text) !== null;
}

function wantsRun(text) {
  const t = text.toLowerCase();
  if (!/跑|运行|执行|训练|train|\brun\b|start|提交/.test(t)) return false;
  return Boolean(detectMethod(text) || detectTask(text) || /基准|benchmark|模型|model|任务/.test(t));
}

function wantsJobs(text) {
  return /打开任务|查看任务|最近的任务|任务记录|任务日志|job\s+[a-z0-9]{4}/.test(text.toLowerCase());
}

function wantsResources(text) {
  return /string|kegg 编号|kegg id|映射|mapping|标识符|identifier/.test(text.toLowerCase());
}

function wantsList(text) {
  return /列出|清单|有哪些队列|all cohorts|list cohorts|看看有哪些/.test(text.toLowerCase());
}

function pickTask(cohort, text) {
  const named = detectTask(text);
  if (named) return named;
  const track = /生存|survival|\bpfi\b|\bos\b|c-index/.test(text.toLowerCase()) ? "time-to-event"
    : /重建|填补|reconstruct|imput/.test(text.toLowerCase()) ? "reconstruction"
    : /聚类|亚型|cluster|ari/.test(text.toLowerCase()) ? "subtyping"
    : "phenotype";
  const inTrack = window.TRACK_BY_ID[track].tasks;
  return inTrack.find((task) => task.cohort === cohort) || inTrack[0];
}

function openQueryWith(next) {
  Object.assign(queryState, next);
  selectCohort(next.cohort);
  lastQuery = null;
  openView("query");
}

function selectDownloadFiles(files, scope) {
  cart.clear();
  files.forEach((file) => cart.add(file.id));
  downloadFilter.cohort = scope.cohorts && scope.cohorts.length === 1 ? scope.cohorts[0] : "all";
  downloadFilter.cohorts = scope.cohorts && scope.cohorts.length > 1 ? scope.cohorts : null;
  downloadFilter.view = scope.view || "all";
  downloadFilter.category = scope.category || "all";
  downloadFilter.search = "";
  listLimit = 120;
}

/* ---------- Chat scenarios for the new views ---------- */

async function scenarioQueryIntent(text) {
  const turn = agentTurn();
  const genes = detectGenes(text);
  const cohorts = detectCohorts(text);
  const cohort = cohorts[0] || state.tokens.find((t) => t.kind === "cohort")?.label || state.selected;
  const view = detectView(text) || "Top";
  const category = detectCategory(text) || "Gene";
  const gene = genes[0] || "ESR1";
  const gene2 = genes[1] || (gene === "ESR1" ? "GREB1" : "ESR1");

  const solved = { cohort, view, category, gene, gene2 };
  await say(turn, tr("I'll read {gene} across every {cohort} sample on the {view} {category} matrix, then summarise it and line it up against {gene2}.", {
    gene, cohort, view, category: tr(category), gene2,
  }));
  const n = window.COHORT_BY_ID[cohort].samples;
  if (!(await runPlan(turn, "Plan · 3 steps", [
    { title: "Resolve cohort", tool: "get_study", out: tr("{cohort} · {n} samples · {view} indexed", { cohort, n: fmt(n), view }) },
    { title: "Read the feature", tool: "query_study_features", out: tr("{gene} and {gene2} across {n} samples", { gene, gene2, n: fmt(n) }) },
    { title: "Summarise", tool: "summarize_feature", out: tr("mean, spread, distribution and correlation") },
  ]))) return;

  const data = queryValues(solved);
  const stats = featureStats(data.primary);
  const r = pearson(data.samples.map((_, i) => [data.primary[i], data.secondary[i]]));
  inlineArtifact(turn, tr("{gene} · {cohort}", { gene, cohort }), tr("{view} view · {n} samples", { view, n: fmt(n) }), queryPeek(solved), () => openQueryWith(solved));
  openQueryWith(solved);
  await say(turn, tr("Mean {mean}, spread {sd}, range {lo}–{hi}. {gene} and {gene2} correlate at r = {r}. Open the Query tab for the full sample table and the two exports.", {
    mean: stats.mean.toFixed(2), sd: stats.sd.toFixed(2), lo: stats.min.toFixed(1), hi: stats.max.toFixed(1), gene, gene2, r: r.toFixed(3),
  }));
  followups(turn, [
    [tr("Open the full table"), null, () => openView("query")],
    [tr("Download the sample values"), null, () => downloadSampleCsv(solved)],
    [tr("Find marker genes instead"), "BRCA 里哪些基因区分标签 1 和 0？"],
  ]);
}

function queryPeek(qState) {
  const { samples, primary, secondary } = queryValues(qState);
  const stats = featureStats(primary);
  const r = pearson(samples.map((_, i) => [primary[i], secondary[i]]));
  const wrap = el('<div class="peek"></div>');
  wrap.append(el(`<div class="inline-kpi-strip">
    <span>${escapeHtml(qState.gene)} ${tr("Mean")}: <b>${stats.mean.toFixed(2)}</b></span>
    <span>${tr("SD")}: <b>${stats.sd.toFixed(2)}</b></span>
    <span>${tr("Median")}: <b>${stats.median.toFixed(2)}</b></span>
    <span>${tr("Range")}: <b>${stats.min.toFixed(1)} – ${stats.max.toFixed(1)}</b></span>
    <span>${escapeHtml(qState.gene)} × ${escapeHtml(qState.gene2)} Pearson r: <b>${r.toFixed(3)}</b></span>
    <span>${tr("Samples")}: <b>${fmt(samples.length)}</b></span>
  </div>`));
  const split = el(`<div class="inline-split-card">
    <div class="inline-subpanel"><h4>${escapeHtml(qState.gene)} · ${tr("Distribution")}</h4><div class="q-hist"></div></div>
    <div class="inline-subpanel"><h4>${escapeHtml(qState.gene)} vs ${escapeHtml(qState.gene2)} (r = ${r.toFixed(3)})</h4><div class="q-scat"></div></div>
  </div>`);
  $(".q-hist", split).append(histogramChart(primary, qState.gene));
  $(".q-scat", split).append(scatterChart(primary, secondary, qState.gene, qState.gene2));
  wrap.append(split);
  return wrap;
}

function downloadSampleCsv(state) {
  const { samples, primary, secondary } = queryValues(state);
  const rows = [["sample", "label", state.gene, state.gene2]];
  samples.forEach((sample, i) => rows.push([sample.id, sample.label, primary[i].toFixed(4), secondary[i].toFixed(4)]));
  downloadCsv(`${state.cohort}_${state.gene}_${state.view}.csv`, rows);
}

async function scenarioDownloadIntent(text) {
  const turn = agentTurn();
  const cohorts = detectCohorts(text);
  const scopeCohorts = cohorts.length ? cohorts : [state.tokens.find((t) => t.kind === "cohort")?.label || state.selected];
  const view = detectView(text);
  const category = detectCategory(text);
  const files = publishedFiles().filter((file) =>
    scopeCohorts.includes(file.cohort) &&
    (!view || file.view === view) &&
    (!category || file.category === category));
  const bytes = files.reduce((sum, file) => sum + file.bytes, 0);

  await say(turn, tr("I'll pull the matching matrices into the download list: {scope}{view}{category}.", {
    scope: scopeCohorts.join(", "),
    view: view ? " · " + view : "",
    category: category ? " · " + tr(category) : "",
  }));
  if (!(await runPlan(turn, "Plan · 3 steps", [
    { title: "Filter the catalog", tool: "list_download_catalog", out: tr("{n} files match", { n: files.length }) },
    { title: "Size the batch", tool: "list_download_catalog", out: formatBytes(bytes) },
    { title: "Build the list", tool: "cart", out: tr("{n} files ready to fetch", { n: files.length }) },
  ]))) return;

  selectDownloadFiles(files, { cohorts: scopeCohorts, view, category });
  openView("downloads");

  const box = el(`<div class="peek">
    <div class="peek-stats">
      <span><b>${files.length}</b>${tr("files")}</span>
      <span><b>${formatBytes(bytes)}</b>${tr("total")}</span>
      <span><b>${scopeCohorts.join(", ")}</b>${tr("cohorts")}</span>
    </div>
    <div class="artifact-actions"></div>
  </div>`);
  const start = el(`<button class="btn solid small" type="button">${tr("Start batch")}</button>`);
  start.onclick = () => startBatch(files, $(".peek-stats", box).parentElement, start);
  $(".artifact-actions", box).append(start);
  inlineArtifact(turn, tr("Download list"), tr("{n} files", { n: files.length }), box, () => openView("downloads"));

  await say(turn, tr("The list holds {n} files, {size} in total. The Downloads tab is filtered to the same set; press Start batch there or here to fetch them.", {
    n: files.length, size: formatBytes(bytes),
  }));
  followups(turn, [
    [tr("Start batch"), null, () => openView("downloads")],
    [tr("Narrow to methylation"), "下载 BRCA 的甲基化数据"],
    [tr("What else is in the collection?"), "这个集合包含什么？"],
  ]);
}

async function scenarioRunIntent(text) {
  const turn = agentTurn();
  const cohorts = detectCohorts(text);
  const cohort = cohorts[0] || state.selected;
  const method = detectMethod(text) || "MLP";
  const task = pickTask(cohort, text);
  const view = detectView(text) || "Top";
  const category = detectCategory(text) || "Gene";
  const published = (task.official.find((row) => row[0] === method) || (task.external || []).find((row) => row[0] === method) || [null, null])[1];

  await say(turn, tr("I'll run {method} on {task} with the {view} {category} matrices.", { method, task: task.name, view, category: tr(category) }));
  if (!(await runPlan(turn, "Plan · 3 steps", [
    { title: "Readiness", tool: "check_benchmark", out: tr("{cohort} · {view} indexed · runtime present", { cohort, view }) },
    { title: "Submit", tool: "run_benchmark_job", out: tr("job queued") },
    { title: "Score", tool: "list_local_results", out: tr("metrics written next to the published value") },
  ]))) return;

  selectCohort(cohort);
  const job = createDemoJob({
    kind: task.track,
    cohort,
    name: method + " · " + task.name,
    metric: task.metric,
    published,
    params: { view, category, task: task.name, epochs: text.match(/(?:epochs?|轮数)\s*[=:：]?\s*(\d+)/i)?.[1] || "50", seed: text.match(/(?:seed|种子)\s*[=:：]?\s*(\d+)/i)?.[1] || "2026" },
  });
  openJobTab(job);
  inlineArtifact(turn, `${task.name} · ${method}`, `${cohort} · ${view} · ${task.metric}`, rankBars(task), () => openJobTab(job));
  await say(turn, tr("Job {id} is running. Its log and artifacts fill in as it finishes; the published {metric} for {method} is {published}.", {
    id: job.id, metric: task.metric, method,
    published: published != null ? published.toFixed(3) : tr("not reported"),
  }));
  followups(turn, [
    [tr("Open the job"), null, () => openJobTab(job)],
    [tr("Open the task ranking"), null, () => openTaskTab(Object.keys(window.TASK_INDEX).find((id) => window.TASK_INDEX[id].name === task.name))],
  ]);
}

async function scenarioAnalysisIntent(text) {
  const turn = agentTurn();
  const tool = detectTool(text) || "Volcano plot";
  const cohorts = detectCohorts(text);
  const cohort = cohorts[0] || state.tokens.find((t) => t.kind === "cohort")?.label || state.selected;
  const view = detectView(text) || "Top";
  const category = detectCategory(text) || "Gene";
  const genes = detectGenes(text);

  await say(turn, tr("I'll run {tool} on {cohort} with the {view} {category} matrices.", { tool: tr(tool), cohort, view, category: tr(category) }));
  if (!(await runPlan(turn, "Plan · 3 steps", [
    { title: "Readiness", tool: "check_analysis", out: tr("{cohort} · {view} indexed", { cohort, view }) },
    { title: "Run", tool: "run_analysis_job", out: tr("job queued") },
    { title: "Collect artifacts", tool: "summarize_analysis_result", out: tr("summary, table and figure written") },
  ]))) return;

  selectCohort(cohort);
  const job = createDemoJob({
    kind: "analysis",
    cohort,
    name: tool,
    metric: tool === "Volcano plot" ? "2,643 significant features" : "",
    params: { view, category, genes: genes.join(", "), p: text.match(/(?:\bp|阈值)\s*[=：:<]\s*([.\d]+)/i)?.[1] || "0.05", k: text.match(/(?:\bk|簇数)\s*[=：:]?\s*(\d+)/i)?.[1] || "", contrast: text.match(/(\d+)\s*(?:vs\.?|对比)\s*(\d+)/i)?.[0] || "" },
  });
  openJobTab(job);
  let inlinePlot;
  if (/kaplan|cox|survival/i.test(tool) && typeof kmSurvivalChart === "function") {
    inlinePlot = kmSurvivalChart(cohort, tool, { lps: "3.42", p: "3.8e-4", hr: "2.18" });
  } else if (/volcano/i.test(tool)) {
    inlinePlot = volcano({ width: 580, height: 265, labels: 8 });
  } else if (/go|gsea|kegg|pathway/i.test(tool)) {
    inlinePlot = goTable();
  } else if (typeof multiOmicsHeatmapChart === "function") {
    inlinePlot = multiOmicsHeatmapChart(cohort, genes.join(", ") || "ESR1, GREB1, TP53, ERBB2");
  }
  if (inlinePlot) {
    inlineArtifact(turn, `${tr(tool)} · ${cohort}`, `${view} · ${tr(category)} · ${job.id}`, inlinePlot, () => openJobTab(job));
  }
  await say(turn, tr("Job {id} is running. Its log and three artifacts are on the job page; the parameters are the ones you would submit on the live portal.", { id: job.id }));
  followups(turn, [
    [tr("Open the job"), null, () => openJobTab(job)],
    [tr("Adjust the parameters"), null, () => openRunForm({ kind: "analysis", tool })],
  ]);
}

async function scenarioJobsIntent(text) {
  const turn = agentTurn();
  const match = text.toLowerCase().match(/\b(dm[0-9a-f]{4}|[0-9a-f]{8})\b/);
  if (match && demoJobs.has(match[1])) {
    const job = demoJobs.get(match[1]);
    await say(turn, tr("Opening job {id}. It is {status}.", { id: job.id, status: tr(job.status) }));
    openJobTab(job);
    return;
  }
  await say(turn, tr("I'll list what ran on this machine and open the most recent job."));
  if (!(await runPlan(turn, "Plan · 2 steps", [
    { title: "Read the job table", tool: "list_recent_jobs", out: tr("{n} jobs · {m} failed", { n: window.RUN_TOTALS.total, m: window.RUN_TOTALS.failed }) },
    { title: "Pick the latest", tool: "get_job_status", out: window.RUNS[0] ? tr("{method} on {cohort}", { method: window.RUNS[0].method, cohort: window.RUNS[0].cohort }) : tr("nothing yet") },
  ]))) return;
  openView("runs");
  const latest = window.RUNS.find((run) => demoJobs.has(run.id)) || window.RUNS[0];
  followups(turn, [
    [tr("Open {id}", { id: latest ? latest.id : "—" }), null, () => {
      if (latest && demoJobs.has(latest.id)) openJobTab(demoJobs.get(latest.id));
    }],
    [tr("Why did runs fail?"), "还有失败的运行吗？"],
  ]);
}

async function scenarioResourcesIntent(text) {
  const turn = agentTurn();
  const genes = detectGenes(text);
  const identifier = window.LINKS.find(link => text.toLowerCase().includes(link.id.toLowerCase()));
  const query = identifier?.id || genes[0] || "ESR1";
  await say(turn, tr("I'll look up {gene} in the mapping files shipped with the repository.", { gene: query }));
  if (!(await runPlan(turn, "Plan · 2 steps", [
    { title: "Search STRING and KEGG", tool: "search_knowledge", out: tr("matches for {gene}", { gene: query }) },
    { title: "Open resources", tool: "search_knowledge", out: tr("filtered to {gene}", { gene: query }) },
  ]))) return;
  resourceFilter = query;
  openView("resources");
  const rows = window.LINKS.filter((link) => [link.gene, link.id].some(value => value.toLowerCase().includes(query.toLowerCase())));
  const table = el(`<table class="mini-table"><thead><tr><th>${tr("Gene")}</th><th>${tr("Source")}</th><th>${tr("Identifier")}</th><th>${state.lang === "zh" ? "互作伙伴 / 所属通路" : "Interaction / Pathway"}</th></tr></thead><tbody></tbody></table>`);
  rows.forEach((link) => $("tbody", table).append(el(`<tr><td><code>${link.gene}</code></td><td><b>${link.source}</b></td><td><code>${link.id}</code></td><td>${escapeHtml(link.partner || tr(link.note))}</td></tr>`)));
  inlineArtifact(turn, tr("Mappings for {gene}", { gene: query }), tr("{n} entries", { n: rows.length }), table, () => openView("resources"));
  await say(turn, rows.length
    ? tr("{gene} has {n} entries here. The Resources tab is filtered to the same query.", { gene: query, n: rows.length })
    : tr("No mapping for {gene} in the shipped files.", { gene: query }));
  followups(turn, [], "string_net");
}

async function scenarioListIntent() {
  const turn = agentTurn();
  await say(turn, tr("The collection holds {n} cohorts. Here they are, grouped by what they support.", { n: window.COHORTS.length }));
  const table = el(`<table class="mini-table"><thead><tr><th>${tr("Cohort")}</th><th>${tr("Name")}</th><th class="num">${tr("Patients")}</th><th>${tr("Label sets")}</th></tr></thead><tbody></tbody></table>`);
  for (const cohort of window.COHORTS) {
    const labels = window.LABELS.filter((item) => item.cohort === cohort.id);
    $("tbody", table).append(el(`<tr><td><code>${cohort.id}</code></td><td>${tr(cohort.name)}</td><td class="num">${fmt(cohort.samples)}</td><td class="muted">${labels.map((l) => l.set).join(" · ") || "—"}</td></tr>`));
  }
  inlineArtifact(turn, tr("All cohorts"), tr("{n} cohorts", { n: window.COHORTS.length }), table, () => openView("studies"));
  followups(turn, [
    [tr("Open the cohort table"), null, () => openView("studies")],
    [tr("What does the collection contain?"), "这个集合包含什么？"],
  ]);
}

/* ---------- Capability tour ---------- */

const TOUR = [
  {
    group: "Data at a glance",
    items: [
      { title: "Matrix coverage", desc: "33 cohorts, four views, six categories, one square per matrix.", run: () => openView("overview") },
      { title: "Cohort detail", desc: "Patients, labels, survival endpoints and the path back to the source file.", run: () => { openView("studies"); } },
      { title: "Label systems", desc: "25 label sets in three families, each with its minimum-class screen.", run: () => openLabelsTab() },
      { title: "Collection composition", desc: "Nested availability from 10,651 patients down to 5,709.", run: () => send("这个集合包含什么？") },
      { title: "All cohorts", desc: "The full cohort table with patients and label sets.", run: () => send("看看有哪些队列") },
    ],
  },
  {
    group: "Query a feature",
    items: [
      { title: "Read one gene", desc: "Values across every sample, with mean, spread and distribution.", run: () => send("查 ESR1 在 BRCA 里的表达") },
      { title: "Compare two genes", desc: "Scatter and Pearson r between two features.", run: () => send("查 ESR1 和 GREB1 的相关性") },
      { title: "Export sample values", desc: "Download the per-sample table as CSV.", run: () => send("查 TP53 在 BRCA 里的表达") },
    ],
  },
  {
    group: "Benchmark",
    items: [
      { title: "Four tracks, 13 tasks", desc: "Phenotype, subtyping, time-to-event and reconstruction.", run: () => openView("benchmark") },
      { title: "Phenotype ranking", desc: "Macro-F1 across five tasks, official and external.", run: () => send("跑表型轨道，按 Macro-F1 排名") },
      { title: "Subtyping", desc: "ARI without labels, BRCA and ESCA.", run: () => send("对 BRCA 和 ESCA 聚类，比较 ARI") },
      { title: "Survival", desc: "Three-year Uno C-index on BRCA PFI, KIRC OS, LUAD OS.", run: () => send("BRCA PFI 用三年 C-index 评分") },
      { title: "Reconstruction", desc: "Withhold a modality, rebuild it, then reuse it.", run: () => send("遮住 BRCA 的甲基化再重建") },
      { title: "Against the paper", desc: "Local score, published score and the gap per method.", run: () => send("为什么本地 PAM50 模型比论文低？") },
    ],
  },
  {
    group: "Run something",
    items: [
      { title: "Run a model", desc: "Pick method, view and category, then submit.", run: () => send("在 BRCA 上跑 XGBoost") },
      { title: "Downstream analysis", desc: "15 tools with parameters, logs and artifacts.", run: () => openView("analysis") },
      { title: "GO enrichment", desc: "Enrichment over the significant genes.", run: () => send("跑 GO 富集") },
      { title: "Watch a job", desc: "Status, log tail and downloadable artifacts.", run: () => openView("runs") },
    ],
  },
  {
    group: "Download and ingest",
    items: [
      { title: "Filter and select", desc: "615 matrices by cohort, view and category, sized before fetching.", run: () => openView("downloads") },
      { title: "Assemble a list", desc: "Put a batch in the cart and produce its manifest.", run: () => send("下载 BRCA 的 Top 甲基化数据") },
      { title: "Index a cohort", desc: "Fetch and index matrices that are not local yet.", run: () => send("把还没有本地矩阵的队列索引好") },
    ],
  },
  {
    group: "Find and fix",
    items: [
      { title: "Failed runs", desc: "Which failures still matter, and which are superseded.", run: () => send("还有失败的运行吗？") },
      { title: "Gene mappings", desc: "STRING and KEGG identifiers from the shipped files.", run: () => send("ESR1 的 STRING 编号") },
      { title: "Source validation", desc: "2.35 billion derived entries compared, no mismatch.", run: () => openView("overview") },
    ],
  },
];

let tourReturnFocus = null;

function openTour() {
  if (document.querySelector(".tour-overlay")) return;
  tourReturnFocus = document.activeElement;

  const overlay = el(`
    <div class="tour-overlay" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div class="tour-sheet">
        <header class="tour-head">
          <div>
            <p class="tour-eyebrow">${tr("Capabilities")}</p>
            <h2 id="tour-title">${tr("What the workbench can do")}</h2>
            <p class="tour-sub">${tr("Every item below runs from this window. Pick one and watch the workspace answer.")}</p>
          </div>
          <button class="tour-close" type="button" aria-label="${tr("Close")}">×</button>
        </header>
        <div class="tour-body"></div>
        <footer class="tour-foot">
          <span>${tr("Or type in the composer — try /query, /run, /download.")}</span>
          <button class="btn ghost small" type="button" data-tour-chat>${tr("Back to the conversation")}</button>
        </footer>
      </div>
    </div>`);

  const body = $(".tour-body", overlay);
  for (const group of TOUR) {
    const section = el(`<section class="tour-group"><h3>${tr(group.group)}</h3><div class="tour-items"></div></section>`);
    for (const item of group.items) {
      const button = el(`<button class="tour-item" type="button">
        <strong>${tr(item.title)}</strong>
        <span>${tr(item.desc)}</span>
      </button>`);
      button.onclick = () => {
        closeTour();
        item.run();
      };
      $(".tour-items", section).append(button);
    }
    body.append(section);
  }

  const close = () => closeTour();
  $(".tour-close", overlay).onclick = close;
  $("[data-tour-chat]", overlay).onclick = close;
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });

  document.body.append(overlay);
  document.body.classList.add("tour-open");
  $(".tour-close", overlay).focus();
}

function closeTour() {
  const overlay = document.querySelector(".tour-overlay");
  if (!overlay) return;
  overlay.remove();
  document.body.classList.remove("tour-open");
  if (tourReturnFocus && tourReturnFocus.isConnected) tourReturnFocus.focus();
  tourReturnFocus = null;
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.querySelector(".tour-overlay")) {
    event.preventDefault();
    closeTour();
  }
});

const tourButton = document.getElementById("tour");
if (tourButton) tourButton.addEventListener("click", openTour);
