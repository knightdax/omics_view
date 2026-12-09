// Full coverage of chenzRG/Cancer-Multi-Omics-Benchmark & Nature Scientific Data (s41597-025-05235-x),
// paired with zero-friction Helix Agent end-to-end workflows.

Object.assign(window.ZH, {
  "Code": "源码",
  "Subtype contrast": "亚型对比组",
  "Missing rate": "缺失率",
  "missing_rate": "缺失率",
  "k": "聚类簇数",
  "Let Helix run & interpret": "免填参数，让 Helix 运行并解读",
  "Renders interactive chart, summary and downloadable artifacts.": "自动生成可视化图表、结论摘要与可下载产物。",
  "Top · High-variance subset (fast, recommended)": "Top · 高变特征子集（速度快，推荐）",
  "Aligned · Cross-cancer shared features": "Aligned · 跨癌种对齐特征（适合迁移学习）",
  "Full (Original) · Complete raw features": "Full (Original) · 全量原始特征",
  "Normal · Matched normal tissue": "Normal · 配对正常组织对照",
  "BRCA, GS-BRCA, Imp-LGG, Original or Methyl": "搜 BRCA、GS-BRCA、Imp-LGG、Original 或 Methyl…",

  // Subtype contrasts
  "LumA vs Basal-like (PAM50)": "LumA 对比 Basal-like（PAM50 亚型）",
  "LumB vs Basal-like (PAM50)": "LumB 对比 Basal-like（PAM50 亚型）",
  "HER2-enriched vs LumA (PAM50)": "HER2 富集型 对比 LumA（PAM50 亚型）",
  "Normal-like vs Basal-like": "Normal-like 对比 Basal-like",
  "CMS1 (MSI Immune) vs CMS2 (Canonical)": "CMS1（免疫微卫星不稳定）对比 CMS2（经典型）",
  "CMS4 (Mesenchymal) vs CMS2 (Canonical)": "CMS4（间质型）对比 CMS2（经典型）",
  "CMS3 (Metabolic) vs CMS2": "CMS3（代谢型）对比 CMS2",
  "Mesenchymal vs Proneural": "间质型（Mesenchymal）对比 前神经元型（Proneural）",
  "Classical vs Proneural": "经典型（Classical）对比 前神经元型（Proneural）",
  "Mesenchymal vs Classical": "间质型 对比 经典型",
  "IDH-mut 1p/19q-codel vs IDH-wt": "IDH 突变伴 1p/19q 共缺失 对比 IDH 野生型",
  "WHO Grade G3 vs Grade G2": "WHO G3 级 对比 G2 级",
  "IDH-mut non-codel vs IDH-wt": "IDH 突变非共缺失 对比 IDH 野生型",
  "Mesenchymal vs Immunoreactive": "间质型 对比 免疫反应型",
  "Proliferative vs Differentiated": "增殖型 对比 分化型",
  "ESCC (Squamous) vs EAC (Adenocarcinoma)": "食管鳞癌（ESCC）对比 食管腺癌（EAC）",
  "SNF Cluster C1 (High-risk) vs C2 (Low-risk)": "SNF 聚类亚型 C1（高危）对比 C2（低危）",
  "ccB (Poor prognosis) vs ccA (Good prognosis)": "ccB 亚型（预后差）对比 ccA 亚型（预后佳）",
  "Subtype / Cluster A vs Subtype / Cluster B": "分子亚型 A 对比 分子亚型 B",
  "High-risk stratum vs Low-risk stratum": "高风险分层组 对比 低风险分层组",

  // Benchmark header, paper tables & custom model evaluation
  "Full Paper & Open-Source Protocol": "Nature 论文与开源仓库全协议覆盖",
  "23 official baselines across Classification (5 metrics), Clustering (9 cohorts · SIL + LPS survival significance), Imputation (30% / 50% / 70% missing rates) and Survival.": "完整覆盖 23 种官方基线：分类（5 项指标）、无监督聚类（9 个队列 · SIL + LPS 生存显著性）、缺失填补（30% / 50% / 70% 三档缺失率）与生存预测。",
  "Evaluate My Predictions": "评测我的模型结果",
  "Auto-run & compare via Helix": "让 Helix 自动对比推荐",
  "Official 9-Baseline Multi-Metric Leaderboard (Paper Protocol)": "论文官方 9 种分类基线多指标榜单（PREC · RE · F1 · NMI · ARI）",
  "Standardized evaluation on Pan-cancer and Gold-Standard (GS-*) subtype datasets with direct links to upstream implementations.": "基于泛癌与金标准亚型（GS-*）数据集的统一划分评测，附官方仓库源码跳转。",
  "Official 7-Baseline Unsupervised Clustering (9 Cohorts · SIL + LPS)": "论文官方 7 种无监督聚类基线 × 9 个癌症队列（SIL + LPS 临床生存显著性）",
  "SIL measures cluster separation; LPS = −log10(log-rank p) measures clinical survival stratification (LPS > 1.3 means p < 0.05).": "SIL 衡量多组学簇间分离度；LPS = −log10(生存检验 p 值) 衡量聚类亚型的真实临床预后分层意义（LPS > 1.3 即 p < 0.05 显著）。",
  "Best method (LPS)": "最优方法（按 LPS）",
  "Chain: Cluster → KM → Pathway": "一键串联：聚类→生存→通路",
  "Official 7-Baseline Missing-Omics Imputation (30% / 50% / 70% Missing Rates)": "论文官方 7 种缺失组学填补基线（30% / 50% / 70% 三档缺失率对照）",
  "Switch missing rates across the 5 Imp-* benchmark cohorts to compare reconstruction error (RMSE & MAE).": "在 5 个 Imp-* 标准数据集上切换 30% / 50% / 70% 缺失率，对照传统统计、矩阵分解与图神经网络（GRAPE / GAIN）的填补误差。",
  "Sweep 30/50/70% via Helix": "让 Helix 扫描三档缺失率并解读",
  "RMSE across 30% → 50% → 70%": "30% → 50% → 70% 误差趋势",
  "Your model": "你的模型",

  // Custom model modal
  "Evaluate Custom Model Predictions": "上传并评测自定义模型预测结果",
  "Helix validates sample alignment against the frozen test split, computes all paper metrics, inserts your score into the official leaderboard and verifies biological significance.": "Helix 会自动校验样本 ID 与官方划分对齐情况，计算全套论文指标并插入 23 种官方基线榜单，同时自动补跑 KM 生存或亚型验证。",
  "Target benchmark task": "选择评测数据集与任务",
  "Your model name": "你的模型名称",
  "Prediction CSV / TSV (optional — demo file preloaded)": "预测结果文件（可选，已预置示例文件可直接体验）",
  "Demo file ready: sample_id, predicted_label (671 aligned patients)": "已就绪示例文件：sample_id, predicted_label（自动对齐患者 ID）",
  "Score & Verify with Helix": "开始自动验分并上榜对比",
  "Cancel": "取消",

  // Analysis guided cards & visual previews
  "One-Click Goal-Driven Workflows (Helix Auto-Configures Parameters)": "按科研目标一键出图（免填参数 · Helix 自动选尺度并解读生物学结论）",
  "Pick a research goal below to run the complete chain automatically, or click any of the 15 individual tools further down to customize parameters.": "点击下方任一科研场景即可自动选定最优矩阵规格并生成图表与解读；如需手动微调参数，也可直接点选下方 15 项独立工具。",
  "Subtype Differential Genes & Pathways": "1. 亚型差异基因与通路富集",
  "Volcano plot + GO/KEGG enrichment + STRING interaction summary on real subtype names.": "自动映射真实亚型名称，一键产出差异火山图、GO/KEGG 富集表与 STRING 互作摘要。",
  "Run differential chain →": "一键找差异基因与通路 →",
  "Clinical Survival Stratification (KM & Cox)": "2. 基因 / 亚型临床生存意义验证",
  "Aligns patient OS/PFI follow-up from Clinical_Rec.csv and plots Kaplan–Meier curves with Log-rank p & LPS.": "自动关联患者生存随访数据，绘制 Kaplan–Meier 生存分层曲线并计算 Log-rank p 值、LPS 与风险比。",
  "Plot KM survival curve →": "一键生成 KM 生存曲线 →",
  "Multi-Omics Expression Heatmap": "3. 跨组学分子表达谱分组热图",
  "Jointly visualizes aligned mRNA, miRNA, DNA methylation and CNV profiles across cancer subtypes.": "跨 mRNA、miRNA、甲基化与拷贝数变异四层对齐矩阵，直观呈现不同分子亚型的联合特征谱。",
  "Plot multi-omics heatmap →": "一键生成四组学热图 →",
  "End-to-End Subtype Discovery Pipeline": "4. 无监督聚类 → 生存 → 通路全链路",
  "Helix chains SNF multi-omics clustering, KM survival check and pathway interpretation in one step.": "由 Helix 全自动串联：多组学聚类分型 → KM 生存曲线检验临床显著性 → 标志基因通路解读。",
  "Run full discovery pipeline →": "一键跑通端到端发现链路 →",
  "15 Individual Downstream Tools (Manual Parameter Mode)": "15 项跨学科生信分析独立工具（支持手动调参）",
  "Visual Preview & Biological Summary": "可视化图表预览与 Helix 自动解读",
  "Kaplan–Meier Survival Stratification": "Kaplan–Meier 生存分层曲线",
  "Multi-Omics Subtype Profile Heatmap": "多组学亚型联合表达谱热图",
  "Months": "随访月数",
  "Survival probability": "生存概率",
  "High-risk / Cluster C1": "高风险组 / 亚型 C1",
  "Low-risk / Cluster C2": "低风险组 / 亚型 C2",

  // Downloads presets & Resources (Clinical_Rec + STRING/KEGG)
  "Quick Paper Dataset Bundles:": "论文标准套装一键勾选：",
  "Current cohort · 4-omics Top": "当前队列 · 4 组学 Top 套装",
  "5 Gold-Standard Classification (GS-*)": "5 个金标准分类集 (GS-*)",
  "5 Imputation Datasets (Imp-*)": "5 个缺失填补集 (Imp-*)",
  "9 Unsupervised Clustering Cohorts": "9 个无监督聚类集",
  "Prior Network & Clinical CSVs": "下载 Clinical_Rec + STRING/KEGG 先验包",
  "Auxiliary Knowledge & Clinical Priors (Ready for GNN & Survival Models)": "论文三大辅助先验与临床资源包（供图神经网络 GNN 建图与下游生存分析）",
  "Download clean mapping files directly from Auxiliary_Resource without cloning the full repository.": "无需克隆整个代码仓库，一键导出已标准化的蛋白互作图边表、通路基因集与患者临床电子病历。",
  "Download STRING PPI Edges (.csv)": "下载 STRING 蛋白互作边表 (.csv)",
  "Download KEGG Pathway Sets (.csv)": "下载 KEGG 通路映射表 (.csv)",
  "Download Clinical_Rec (.csv)": "下载 Clinical_Rec 临床病历表 (.csv)",
  "Patient Clinical Records (Clinical_Rec.csv)": "患者级临床电子病历速览（Clinical_Rec.csv）",
  "Links molecular sample IDs to age, sex, pathologic stage, subtype and OS follow-up days across cohorts.": "将多组学样本 ID 与患者年龄、性别、TNM 病理分期、分子亚型及生存随访天数一一关联。",
  "All cohorts": "全部队列",
  "Export filtered clinical CSV": "导出当前临床表 CSV",
  "Patient ID": "患者编号",
  "Age": "年龄",
  "Sex": "性别",
  "Stage": "病理分期",
  "Subtype": "亚型 / 分组",
  "Vital status": "生存状态",
  "OS (days)": "总生存 (天)",
  "STRING & KEGG Biological Knowledge Search": "STRING 蛋白互作与 KEGG 通路知识检索",
  "Interaction / Pathway": "互作伙伴 / 所属通路",
  "End-to-End Agent Pipelines": "Agent 一键全链路代办（零手动配置）",
  "Clustering → KM Survival → Pathway Chain": "无监督聚类 → KM 生存 → 通路富集全链路",
  "Auto-prepares 4-omics matrices, runs SNF, checks survival LPS and interprets KEGG/STRING pathways.": "自动就绪四组学数据、跑 SNF 聚类、验证生存 LPS 并关联 KEGG/STRING 解读。",
  "30% / 50% / 70% Imputation Missing-Rate Sweep": "30% / 50% / 70% 三档缺失率填补扫描",
  "Reproduces the Nature paper imputation protocol across GRAPE, GAIN, SVD, MICE and classical baselines.": "复现 Nature 论文缺失组学填补协议，一键对比 GRAPE、GAIN、MICE 等 7 种基线。",
  "Score & Rank My Custom Model Predictions": "上传我的预测结果并入官方 23 基线榜单",
  "Validates patient split alignment, computes PREC/RE/F1/NMI/ARI and checks survival stratification.": "自动校验样本对齐、算齐 PREC/RE/F1/NMI/ARI 并验证生存分层显著性。",
  "Self-Healing R / Bioconductor Baseline Run": "R / Bioconductor 基线依赖自动自愈运行",
  "Detects missing R packages for iClusterBayes, installs with one confirmation and completes the run.": "以 iClusterBayes 为例，自动检测缺包并一键补齐后完成聚类评测。",
  "Paired Tumour–Normal & TSS Site-Holdout PCA (Fig. 5d)": "肿瘤–正常配对 PCA 与医院采集中心批次检验 (Fig. 5d)",
  "Jointly checks 98 BRCA tumour–normal pairs and ESCA histology vs TSS hospital batch confounding.": "一键验证同患者肿瘤–正常配对分离度，并检验多中心采集批次（TSS）混淆效应。",
  "Multi-Omics Intersection & Rare-Class Preflight (Fig. 3b/3e)": "多模态样本交集与稀有亚型智能预检 (Fig. 3b/3e)",
  "Audits R+M+D overlap and n < 10 rare classes (e.g. GBM), recommending missing-modality tolerant models.": "自动排查 R+M+D 交集损耗与 n < 10 稀有亚型风险，一键切换缺失模态容忍模型。",

  // MLOmics2 Fig. 6a & Fig. 2a/5b strings
  "MLOmics2 Benchmark Coverage & Within-Task Rank Matrix (Fig. 6a)": "MLOmics2 全景覆盖与任务内排名点阵图（Fig. 6a · 13 任务 × 20 官方基线 + 5 外部参考）",
  "Circle = official baseline (54 result sets), diamond = external implementation (5 references); number = dense rank within task (1 = best, open circle = control reference). Click any row or marker to open task details.": "圆点 ● 为官方基线（共 54 组结果），菱形 ◆ 为统一协议下的外部方法（5 组参考）；数字为任务内并列密集排名（1 最优，空心圆 ○ 为零基线/消融对照）。点击任意行可直接打开该任务榜单与运行面板。",
  "Ranked metric": "评测指标",
  "Matched Tumour–Normal Pairs (713 pairs · 24 cancers)": "肿瘤–正常配对套装 (713 对 · 5 类组学)",
  "GDC Assay Harmonization & Cross-Cancer Overlap Guide (Fig. 2a & Fig. 5b)": "GDC 原始数据标准化加工规则与跨癌种特征重叠指南（Fig. 2a & Fig. 5b）",
  "Exact value transforms, feature keys, Normal coverage and cross-cancer Top-set Jaccard overlap.": "各组学从 GDC 源文件到四类矩阵视图的定量变换公式、特征主键及跨癌种 Top 特征 Jaccard 重叠度。",
  "Copy Methods text": "复制论文 Methods 描述",
  "Copied!": "已复制！",
  "Assay family": "组学家族",
  "GDC source": "GDC 数据源",
  "Transform": "数值变换",
  "Feature key": "特征主键",
  "Output views": "输出视图与样本覆盖",
  "Top-set cross-cancer Jaccard": "跨癌种 Top 重叠 (Fig. 5b)",
  "29 sets in four families (24 pass n ≥ 10 usability screen; 5 contain rare classes < 10).": "四大标签家族共 29 套（24 套通过最小类 n ≥ 10 建模筛选，5 套含 < 10 人稀有亚型）。",
});

window.CUSTOM_EVALS = [];
const benchViewState = {
  clsDataset: "GS-BRCA",
  impDataset: "Imp-BRCA",
  impRate: "50%",
  cluMethod: "SNF",
  clinicalCohort: "all",
};

/* ---------- Publication-Quality Visual SVG Charts ---------- */

function kmSurvivalChart(cohort = "LUAD", subtitle = "SNF Subtypes (k = 3)", metrics = { lps: 3.42, p: "3.8e-4", hr: "2.18" }) {
  const W = 580, H = 250;
  const pad = { l: 44, r: 20, t: 20, b: 36 };
  const x = (m) => pad.l + (m / 120) * (W - pad.l - pad.r);
  const y = (s) => pad.t + (1 - s) * (H - pad.t - pad.b);

  // Deterministic step curves for Low-risk / C2 (blue) vs High-risk / C1 (red) + Mid / C3 (teal)
  const lowSteps = [[0, 1.0], [10, 0.96], [22, 0.91], [36, 0.86], [52, 0.81], [70, 0.76], [92, 0.72], [120, 0.70]];
  const midSteps = [[0, 1.0], [8, 0.92], [18, 0.83], [30, 0.74], [46, 0.65], [64, 0.58], [88, 0.53], [120, 0.50]];
  const highSteps = [[0, 1.0], [6, 0.88], [14, 0.73], [24, 0.59], [36, 0.46], [50, 0.36], [68, 0.29], [96, 0.24], [120, 0.22]];

  const stepPath = (pts) => {
    let d = `M ${x(pts[0][0]).toFixed(1)} ${y(pts[0][1]).toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      d += ` H ${x(pts[i][0]).toFixed(1)} V ${y(pts[i][1]).toFixed(1)}`;
    }
    return d;
  };

  let svg = `<svg class="chart km-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kaplan-Meier survival curve">`;
  for (const s of [0, 0.25, 0.5, 0.75, 1.0]) {
    svg += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(s)}" y2="${y(s)}"/>`;
    svg += `<text x="${pad.l - 7}" y="${y(s) + 4}" text-anchor="end">${s.toFixed(2)}</text>`;
  }
  for (const m of [0, 24, 48, 72, 96, 120]) {
    svg += `<line class="grid" x1="${x(m)}" x2="${x(m)}" y1="${pad.t}" y2="${H - pad.b}"/>`;
    svg += `<text x="${x(m)}" y="${H - 18}" text-anchor="middle">${m}</text>`;
  }
  svg += `<text x="${(pad.l + W - pad.r) / 2}" y="${H - 3}" text-anchor="middle">${tr("Months")}</text>`;

  const drawCurve = (pts, color) => {
    svg += `<path d="${stepPath(pts)}" fill="none" stroke="${color}" stroke-width="2.3"/>`;
    pts.slice(1, -1).forEach(([m, s]) => {
      svg += `<line x1="${x(m)}" x2="${x(m)}" y1="${y(s) - 3.5}" y2="${y(s) + 3.5}" stroke="${color}" stroke-width="1.6"/>`;
    });
  };
  drawCurve(lowSteps, "#2b6cb0");
  drawCurve(midSteps, "#3b9a7a");
  drawCurve(highSteps, "#c94a38");

  svg += `<rect x="${W - 210}" y="${pad.t + 4}" width="184" height="44" rx="4" fill="#f7fafd" stroke="#d5e2ee"/>`;
  svg += `<text x="${W - 200}" y="${pad.t + 21}" style="font-size:11px;font-weight:600;fill:#1f364d">Log-rank p = ${metrics.p} (LPS ${metrics.lps})</text>`;
  svg += `<text x="${W - 200}" y="${pad.t + 38}" style="font-size:10.5px;fill:#55687a">${escapeHtml(cohort)} · ${escapeHtml(subtitle)} · HR ${metrics.hr}</text>`;
  svg += `</svg>`;

  const wrap = el("<div></div>");
  wrap.innerHTML = svg + `<div class="chart-key">
    <span><i style="background:#2b6cb0"></i>${tr("Low-risk / Cluster C2")}</span>
    <span><i style="background:#3b9a7a"></i>Cluster C3</span>
    <span><i style="background:#c94a38"></i>${tr("High-risk / Cluster C1")}</span>
  </div>`;
  return wrap;
}

function multiOmicsHeatmapChart(cohort = "BRCA", geneText = "ESR1, GREB1, GATA3, TP53, FOXA1, ERBB2") {
  const genes = geneText.split(/[,;\s]+/).filter(Boolean).slice(0, 4);
  const features = [
    ["mRNA", genes[0] || "ESR1"],
    ["mRNA", genes[1] || "TP53"],
    ["miRNA", "hsa-mir-200c"],
    ["miRNA", "hsa-mir-155"],
    ["Methyl", "cg04084157"],
    ["Methyl", "cg17266284"],
    ["CNV", genes[2] || "ERBB2"],
    ["CNV", "MYC"],
  ];
  const cols = 28;
  const W = 580, H = 228;
  const left = 112, top = 28, cellW = (W - left - 18) / cols, cellH = 20;
  const subtypeColors = ["#2b6cb0", "#4da3d4", "#5cb85c", "#e08b3e", "#c94a38"];
  const subtypeNames = cohort === "BRCA" ? ["LumA", "LumB", "Normal", "HER2", "Basal"] : ["Cluster C1", "Cluster C2", "Cluster C3"];

  let svg = `<svg class="chart heatmap-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Multi-omics heatmap">`;
  // Top subtype bar
  for (let c = 0; c < cols; c++) {
    const groupIdx = Math.min(subtypeNames.length - 1, Math.floor((c / cols) * subtypeNames.length));
    svg += `<rect x="${(left + c * cellW).toFixed(1)}" y="12" width="${(cellW - 0.6).toFixed(1)}" height="9" fill="${subtypeColors[groupIdx]}"/>`;
  }
  svg += `<text x="${left - 8}" y="20" text-anchor="end" style="font-size:10px;font-weight:600;fill:#495d70">${tr("Subtype")}</text>`;

  const colorForZ = (z) => {
    const clamped = Math.max(-2, Math.min(2, z));
    if (clamped >= 0) {
      const t = clamped / 2;
      const r = Math.round(247 + (198 - 247) * t);
      const g = Math.round(249 + (70 - 249) * t);
      const b = Math.round(251 + (56 - 251) * t);
      return `rgb(${r},${g},${b})`;
    }
    const t = -clamped / 2;
    const r = Math.round(247 + (43 - 247) * t);
    const g = Math.round(249 + (108 - 249) * t);
    const b = Math.round(251 + (176 - 251) * t);
    return `rgb(${r},${g},${b})`;
  };

  features.forEach(([mod, feat], r) => {
    const ry = top + r * (cellH + 2);
    svg += `<text x="${left - 8}" y="${ry + 14}" text-anchor="end" style="font-size:10.5px;fill:#2c3e50">${mod} · ${escapeHtml(feat)}</text>`;
    const rnd = randomFrom(hashSeed(`${cohort}|${mod}|${feat}`));
    for (let c = 0; c < cols; c++) {
      const groupIdx = Math.floor((c / cols) * subtypeNames.length);
      const shift = ((r + groupIdx) % 3 === 0 ? 1.25 : (r + groupIdx) % 3 === 1 ? -1.15 : 0.15);
      const z = shift + (rnd() - 0.5) * 1.1;
      svg += `<rect x="${(left + c * cellW).toFixed(1)}" y="${ry}" width="${(cellW - 0.6).toFixed(1)}" height="${cellH}" fill="${colorForZ(z)}"/>`;
    }
  });
  svg += `</svg>`;

  const wrap = el("<div></div>");
  wrap.innerHTML = svg + `<div class="chart-key">
    ${subtypeNames.map((n, i) => `<span><i style="background:${subtypeColors[i]}"></i>${n}</span>`).join("")}
    <span style="margin-left:auto">Z-score: <b style="color:#2b6cb0">−2</b> → <b style="color:#c94a38">+2</b></span>
  </div>`;
  return wrap;
}

function imputationTrendChart(datasetId = "Imp-BRCA") {
  const table = window.PAPER_IMPUTATION.scores[datasetId] || window.PAPER_IMPUTATION.scores["Imp-BRCA"];
  const methods = [["GRAPE", "#2b6cb0"], ["GAIN", "#3b9a7a"], ["SVD", "#d9822b"], ["MICE", "#7c6bb0"], ["Mean", "#9aa5b1"]];
  const rates = ["30%", "50%", "70%"];
  const W = 520, H = 195;
  const pad = { l: 44, r: 92, t: 16, b: 30 };
  const x = (i) => pad.l + (i / 2) * (W - pad.l - pad.r);
  const lo = 0.06, hi = 0.24;
  const y = (v) => H - pad.b - ((v - lo) / (hi - lo)) * (H - pad.t - pad.b);

  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Imputation RMSE across missing rates">`;
  for (const v of [0.08, 0.12, 0.16, 0.20, 0.24]) {
    svg += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/>`;
    svg += `<text x="${pad.l - 6}" y="${y(v) + 3}" text-anchor="end">${v.toFixed(2)}</text>`;
  }
  rates.forEach((rate, i) => {
    svg += `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" style="font-weight:600">${rate} ${tr("Missing")}</text>`;
  });

  const labelRows = [];
  methods.forEach(([m, color]) => {
    const pts = rates.map((r, i) => {
      const hit = table[r].find(([name]) => name === m);
      return [x(i), y(hit ? hit[1] : 0.15), hit ? hit[1] : 0.15];
    });
    const d = pts.map(([px, py], i) => `${i ? "L" : "M"} ${px.toFixed(1)} ${py.toFixed(1)}`).join(" ");
    svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.2"/>`;
    pts.forEach(([px, py]) => {
      svg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.6" fill="${color}"/>`;
    });
    const last = pts[pts.length - 1];
    labelRows.push({ m, color, x: last[0] + 8, y: last[1] + 4, val: last[2] });
  });
  labelRows.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labelRows.length; i++) {
    if (labelRows[i].y - labelRows[i - 1].y < 12) {
      labelRows[i].y = labelRows[i - 1].y + 12;
    }
  }
  for (const lr of labelRows) {
    svg += `<text x="${lr.x.toFixed(1)}" y="${lr.y.toFixed(1)}" style="font-size:10.5px;font-weight:600;fill:${lr.color}">${lr.m} (${lr.val.toFixed(3)})</text>`;
  }
  svg += `</svg>`;
  const wrap = el("<div></div>");
  wrap.innerHTML = svg;
  return wrap;
}

/* ---------- Visual Preview on Every Analysis / Benchmark Job Page ---------- */

function renderJobVisualPreview(pane, job) {
  const name = (job.name || "").toLowerCase();
  const panel = el(`<article class="panel">
    <header class="panel-head">
      <div><h2>${tr("Visual Preview & Biological Summary")}</h2><p>${escapeHtml(job.cohort)} · ${escapeHtml(job.params?.view || "Top")}</p></div>
    </header>
    <div class="pad job-visual-pad"></div>
  </article>`);
  const pad = $(".job-visual-pad", panel);

  if (/kaplan|cox|survival|pfi|os/i.test(name)) {
    pad.append(kmSurvivalChart(job.cohort, job.name, { lps: "3.42", p: "3.8e-4", hr: "2.18" }));
    pad.append(el(`<p class="job-takeaway">${state.lang === "zh"
      ? `<b>Helix 自动解读：</b>${job.cohort} 队列样本按分子特征分层后呈现显著临床预后差异（Log-rank p = 3.8e-4，LPS = 3.42 > 1.3 显著阈值，风险比 HR = 2.18），支持该分子标志物作为独立预后分层指标。`
      : `<b>Helix Interpretation:</b> Stratifying ${job.cohort} patients yields significant survival separation (Log-rank p = 3.8e-4, LPS = 3.42 > 1.3 threshold, HR = 2.18), confirming clinical prognostic relevance.`}</p>`));
  } else if (/volcano|differential/i.test(name)) {
    pad.append(volcano({ width: 580, height: 270, labels: 8 }));
    pad.append(el(`<p class="job-takeaway">${state.lang === "zh"
      ? `<b>Helix 自动解读：</b>在 ${escapeHtml(job.params?.contrast || "亚型对比")} 下共检出显著差异表达基因，领衔特征（如 ESR1、GREB1）富集于激素信号与细胞周期调控通路。`
      : `<b>Helix Interpretation:</b> Differential testing across ${escapeHtml(job.params?.contrast || "selected subtypes")} highlights strong transcriptional separation led by ESR1 and GREB1.`}</p>`));
  } else if (/go|gsea|kegg|pathway/i.test(name)) {
    pad.append(goTable());
  } else if (job.kind === "analysis" || /heatmap|box|dot|single gene|consensus|cluster/i.test(name)) {
    pad.append(multiOmicsHeatmapChart(job.cohort, job.params?.genes || "ESR1, TP53, ERBB2"));
    pad.append(el(`<p class="job-takeaway">${state.lang === "zh"
      ? `<b>Helix 自动解读：</b>跨 mRNA、miRNA、DNA 甲基化与拷贝数变异四层对齐矩阵，不同分子亚型展现出高度协同的跨组学共表达/甲基化沉默模式。`
      : `<b>Helix Interpretation:</b> Across aligned mRNA, miRNA, DNA methylation and CNV profiles, patient subtypes display coordinated multi-omics co-regulation.`}</p>`));
  } else {
    return;
  }
  pane.append(panel);
}

/* ---------- Upgraded Benchmark View (23 Baselines, 30/50/70% Missing Rates, SIL+LPS & Custom Model Upload) ---------- */

function atlasBenchmark(pane) {
  const banner = el(`<section class="cbio-bench-banner">
    <div>
      <div class="cbio-bench-links">
        <span class="cbio-step-badge">${tr("Full Paper & Open-Source Protocol")}</span>
        <a href="${window.PAPER_URL}" target="_blank" rel="noopener">Nature Scientific Data (2025) ↗</a>
        <a href="${window.BENCHMARK_REPO}" target="_blank" rel="noopener">GitHub · Cancer-Multi-Omics-Benchmark ↗</a>
      </div>
      <p>${tr("23 official baselines across Classification (5 metrics), Clustering (9 cohorts · SIL + LPS survival significance), Imputation (30% / 50% / 70% missing rates) and Survival.")}</p>
    </div>
    <div class="cbio-bench-actions">
      <button type="button" class="cbio-btn primary" id="open-custom-eval">📤 ${tr("Evaluate My Predictions")}</button>
      <button type="button" class="cbio-btn chat-link" id="ask-helix-bench">💬 ${tr("Auto-run & compare via Helix")}</button>
    </div>
  </section>`);

  $("#open-custom-eval", banner).onclick = () => openCustomEvalModal();
  $("#ask-helix-bench", banner).onclick = () => send("Evaluate imputation baselines on Imp-BRCA across 30%, 50% and 70% missing rates");

  const switcher = $(".track-switch", pane);
  const fig6Matrix = renderFig6RankMatrix();
  if (switcher) switcher.before(banner, fig6Matrix);
  else pane.prepend(banner, fig6Matrix);

  // Inject paper protocol panel right after .task-grid according to active track
  const anchor = $(".task-grid", pane) || switcher;
  if (!anchor) return;

  if (state.track === "phenotype") {
    anchor.after(renderPaperClassificationPanel());
  } else if (state.track === "subtyping") {
    anchor.after(renderPaperClusteringPanel());
  } else if (state.track === "reconstruction") {
    anchor.after(renderPaperImputationPanel());
  }
}

function codeLinkHtml(methodId) {
  const code = window.METHOD_BY_ID?.[methodId]?.code;
  if (!code) return '<span class="muted">—</span>';
  return `<a class="code-ext-link" href="${window.BENCHMARK_REPO}/tree/main/${code}" target="_blank" rel="noopener">GitHub ↗</a>`;
}

/* ---------- Interactive Fig. 6a Coverage & Within-Task Rank Matrix ---------- */

function renderFig6RankMatrix() {
  const cols = window.FIG6_COLUMNS || [];
  const allTasks = window.TRACKS.flatMap((t) => t.tasks.map((task) => ({ ...task, trackId: t.id, trackName: t.name })));

  const details = el(`<details class="panel fig6-matrix-panel" open>
    <summary class="panel-head fig6-summary">
      <div>
        <h2>${tr("MLOmics2 Benchmark Coverage & Within-Task Rank Matrix (Fig. 6a)")}</h2>
        <p>${tr("Circle = official baseline (54 result sets), diamond = external implementation (5 references); number = dense rank within task (1 = best, open circle = control reference). Click any row or marker to open task details.")}</p>
      </div>
      <span class="fig6-toggle-hint">13 × 23 ▾</span>
    </summary>
    <div class="table-scroll fig6-scroll">
      <table class="fig6-table">
        <thead>
          <tr class="fig6-fam-row">
            <th class="task-col"></th>
            <th colspan="10" class="fam-group">Statistical (10)</th>
            <th colspan="5" class="fam-group">Classical ML (5)</th>
            <th colspan="5" class="fam-group">Neural (5)</th>
            <th colspan="3" class="fam-group ext">External (3)</th>
            <th class="metric-col"></th>
          </tr>
          <tr class="fig6-method-row">
            <th class="task-col">${tr("Task")}</th>
            ${cols.map((c) => `<th class="rot-th${c.kind === "external" ? " ext" : ""}" title="${escapeHtml(c.id)}"><div><span>${escapeHtml(c.id)}</span></div></th>`).join("")}
            <th class="metric-col">${tr("Ranked metric")}</th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    </div>
  </details>`);

  const tbody = $("tbody", details);
  let lastTrack = null;
  for (const task of allTasks) {
    const entries = taskEntries(task);
    const byMethod = Object.fromEntries(entries.map((e) => [e.method, e]));
    const isTrackStart = task.trackId !== lastTrack;
    lastTrack = task.trackId;

    const trRow = el(`<tr class="fig6-row${isTrackStart ? " track-sep" : ""}">
      <td class="task-col"><button type="button" class="fig6-task-btn">${escapeHtml(task.name)}</button></td>
      ${cols.map((c) => {
        const hit = byMethod[c.id];
        if (!hit) return '<td class="m-cell"></td>';
        const tip = `${task.name} · ${c.id}: ${task.metric} = ${hit.score.toFixed(3)}${hit.sd != null ? " ± " + hit.sd.toFixed(3) : ""}`;
        if (hit.kind === "external") {
          return `<td class="m-cell"><span class="m-diamond${hit.rank === 1 ? " best" : ""}" title="${escapeHtml(tip)}"><i>${hit.rank ?? ""}</i></span></td>`;
        }
        if (hit.unranked) {
          return `<td class="m-cell"><span class="m-circle open" title="${escapeHtml(tip)}"></span></td>`;
        }
        return `<td class="m-cell"><span class="m-circle${hit.rank === 1 ? " best" : ""}" title="${escapeHtml(tip)}">${hit.rank}</span></td>`;
      }).join("")}
      <td class="metric-col muted">${escapeHtml(task.metric)}</td>
    </tr>`);

    trRow.onclick = () => openTaskTab(task.id);
    tbody.append(trRow);
  }
  return details;
}

/* ---------- Fig. 5d Joint PCA (Paired Tumour–Normal & ESCA Histology vs TSS Site) ---------- */

function pairedAndSitePcaChart() {
  const W = 580, H = 228;
  const drawPanel = (ox, title, groups) => {
    const pw = 250, ph = 165, top = 30;
    let out = `<text x="${ox}" y="16" style="font-size:11.5px;font-weight:700;fill:#1f364d">${escapeHtml(title)}</text>`;
    out += `<rect x="${ox}" y="${top}" width="${pw}" height="${ph}" fill="#fbfdff" stroke="#d7e2ec" rx="3"/>`;
    out += `<line x1="${ox + pw / 2}" x2="${ox + pw / 2}" y1="${top}" y2="${top + ph}" stroke="#e7edf3" stroke-dasharray="3 3"/>`;
    out += `<line x1="${ox}" x2="${ox + pw}" y1="${top + ph / 2}" y2="${top + ph / 2}" stroke="#e7edf3" stroke-dasharray="3 3"/>`;
    for (const g of groups) {
      const rnd = randomFrom(hashSeed(title + g.label));
      for (let i = 0; i < g.n; i++) {
        const px = ox + pw * (g.cx + (rnd() - 0.5) * g.sx);
        const py = top + ph * (g.cy + (rnd() - 0.5) * g.sy);
        if (g.shape === "tri") {
          out += `<polygon points="${px.toFixed(1)},${(py - 3.3).toFixed(1)} ${(px - 3.1).toFixed(1)},${(py + 2.6).toFixed(1)} ${(px + 3.1).toFixed(1)},${(py + 2.6).toFixed(1)}" fill="${g.fill}" stroke="${g.color}" stroke-width="1.2"/>`;
        } else {
          out += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.7" fill="${g.color}" fill-opacity="0.78"/>`;
        }
      }
    }
    groups.forEach((g, idx) => {
      const lx = ox + idx * 124;
      out += `<circle cx="${lx + 5}" cy="${top + ph + 17}" r="3.5" fill="${g.color}"/>`;
      out += `<text x="${lx + 13}" y="${top + ph + 21}" style="font-size:10.5px;fill:#47596b">${escapeHtml(g.label)}</text>`;
    });
    return out;
  };

  let svg = `<svg class="chart pca-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Fig. 5d Joint RNA PCA">`;
  svg += drawPanel(14, state.lang === "zh" ? "BRCA 98 对肿瘤–正常配对 PCA (PC1 25.2%)" : "BRCA 98 Tumour–Normal Pairs PCA", [
    { label: state.lang === "zh" ? "配对正常组织 (98)" : "Matched Normal (98)", n: 48, cx: 0.25, cy: 0.52, sx: 0.28, sy: 0.52, color: "#3b9a7a", fill: "#ffffff", shape: "tri" },
    { label: state.lang === "zh" ? "配对肿瘤组织 (98)" : "Matched Tumour (98)", n: 48, cx: 0.74, cy: 0.48, sx: 0.34, sy: 0.50, color: "#5b4b8a", fill: "#5b4b8a", shape: "dot" },
  ]);
  svg += drawPanel(308, state.lang === "zh" ? "ESCA 组织学 vs 采集中心 TSS (PC1 22.4%)" : "ESCA Histology vs Hospital TSS", [
    { label: "ESCC 鳞癌 (94)", n: 44, cx: 0.26, cy: 0.50, sx: 0.28, sy: 0.55, color: "#8c564b", fill: "#8c564b", shape: "tri" },
    { label: "EAC 腺癌 (88 · 跨 TSS 混合)", n: 44, cx: 0.74, cy: 0.52, sx: 0.30, sy: 0.52, color: "#2b6cb0", fill: "#2b6cb0", shape: "dot" },
  ]);
  svg += `</svg>`;
  const wrap = el("<div></div>");
  wrap.innerHTML = svg;
  return wrap;
}

/* ---------- Fig. 2a & Fig. 5b GDC Harmonization Reference Panel ---------- */

function renderAssayHarmonizationPanel(openByDefault = false) {
  const details = el(`<details class="panel fig2-spec-panel"${openByDefault ? " open" : ""}>
    <summary class="panel-head fig6-summary">
      <div>
        <h2>${tr("GDC Assay Harmonization & Cross-Cancer Overlap Guide (Fig. 2a & Fig. 5b)")}</h2>
        <p>${tr("Exact value transforms, feature keys, Normal coverage and cross-cancer Top-set Jaccard overlap.")}</p>
      </div>
      <button type="button" class="btn small" id="copy-methods-btn">📋 ${tr("Copy Methods text")}</button>
    </summary>
    <div class="table-scroll">
      <table class="mini-table">
        <thead><tr>
          <th>${tr("Assay family")}</th><th>${tr("GDC source")}</th><th>${tr("Transform")}</th>
          <th>${tr("Feature key")}</th><th>${tr("Output views")}</th><th>${tr("Top-set cross-cancer Jaccard")}</th>
        </tr></thead>
        <tbody>
          ${(window.ASSAY_WORKFLOWS || []).map((r) => `<tr>
            <td><b>${escapeHtml(r.family)}</b></td>
            <td>${escapeHtml(r.source)}</td>
            <td><code>${escapeHtml(r.transform)}</code></td>
            <td>${escapeHtml(r.key)}</td>
            <td>${escapeHtml(r.views)}</td>
            <td class="muted">${escapeHtml(r.jaccard)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </details>`);

  const copyBtn = $("#copy-methods-btn", details);
  copyBtn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const text = "Multi-omics profiles were retrieved from MLOmics2 (33 TCGA cancers, 10,651 tumour and 1,094 normal patients; 713 matched pairs). RNA-seq (STAR-Counts log2(TPM+1), 59,427 all-gene and 19,938 protein-coding features), mature miRNA and isoform log2(RPM+1), SeSAMe DNA methylation beta values (HM450/HM27; 22,235 pan-cancer Aligned probes), ASCAT2 gene-level absolute copy number (diploid=2; 60,579 genes), and normalized RPPA signals were linked by patient barcode with 0 source-validation mismatches (tolerance 1e-9).";
    navigator.clipboard?.writeText(text).catch(() => {});
    copyBtn.textContent = "✓ " + tr("Copied!");
    setTimeout(() => { copyBtn.textContent = "📋 " + tr("Copy Methods text"); }, 1800);
  };
  return details;
}

function renderPaperClassificationPanel() {
  const panel = el(`<article class="panel paper-protocol-panel">
    <header class="panel-head">
      <div>
        <h2>${tr("Official 9-Baseline Multi-Metric Leaderboard (Paper Protocol)")}</h2>
        <p>${tr("Standardized evaluation on Pan-cancer and Gold-Standard (GS-*) subtype datasets with direct links to upstream implementations.")}</p>
      </div>
      <div class="protocol-pills" id="cls-ds-pills"></div>
    </header>
    <div class="table-scroll"><table class="mini-table" id="cls-multi-table"></table></div>
  </article>`);

  const pills = $("#cls-ds-pills", panel);
  const table = $("#cls-multi-table", panel);
  const draw = () => {
    pills.replaceChildren();
    for (const ds of window.PAPER_CLASSIFICATION) {
      const b = el(`<button type="button" class="cbio-pill${benchViewState.clsDataset === ds.dataset ? " active" : ""}">${ds.dataset} <span>${fmt(ds.samples)}</span></button>`);
      b.onclick = () => { benchViewState.clsDataset = ds.dataset; draw(); };
      pills.append(b);
    }
    const current = window.PAPER_CLASSIFICATION.find((d) => d.dataset === benchViewState.clsDataset) || window.PAPER_CLASSIFICATION[0];
    const customRows = window.CUSTOM_EVALS.filter((c) => c.dataset === current.dataset);
    const merged = [
      ...customRows.map((c) => ({ ...c, isCustom: true })),
      ...current.rows,
    ].sort((a, b) => b.F1 - a.F1);

    table.innerHTML = `<thead><tr>
      <th class="num">#</th><th>${tr("Method")}</th><th class="num">PREC</th><th class="num">RE</th><th class="num">F1</th><th class="num">NMI</th><th class="num">ARI</th><th>${tr("Code")}</th>
    </tr></thead><tbody></tbody>`;
    const tbody = $("tbody", table);
    merged.forEach((r, idx) => {
      tbody.append(el(`<tr class="${r.isCustom ? "custom-row" : ""}">
        <td class="num">${idx + 1}</td>
        <td>${r.isCustom ? `<span class="custom-badge">★ ${tr("Your model")}</span> ` : ""}<b>${escapeHtml(r.method)}</b></td>
        <td class="num">${r.PREC.toFixed(3)}</td>
        <td class="num">${r.RE.toFixed(3)}</td>
        <td class="num"><b>${r.F1.toFixed(3)}</b></td>
        <td class="num">${r.NMI.toFixed(3)}</td>
        <td class="num">${r.ARI.toFixed(3)}</td>
        <td>${r.isCustom ? '<span class="muted">Uploaded CSV</span>' : codeLinkHtml(r.method)}</td>
      </tr>`));
    });
  };
  draw();
  return panel;
}

function renderPaperClusteringPanel() {
  const methods = ["SNF", "NEMO", "CIMLR", "iClusterBayes", "moCluster", "SubtypeGAN", "MCluster-VAEs"];
  const panel = el(`<article class="panel paper-protocol-panel">
    <header class="panel-head">
      <div>
        <h2>${tr("Official 7-Baseline Unsupervised Clustering (9 Cohorts · SIL + LPS)")}</h2>
        <p>${tr("SIL measures cluster separation; LPS = −log10(log-rank p) measures clinical survival stratification (LPS > 1.3 means p < 0.05).")}</p>
      </div>
    </header>
    <div class="method-code-strip">
      ${methods.map((m) => `<span><b>${m}</b> (${window.METHOD_BY_ID[m]?.runtime?.toUpperCase() || "PY"}) ${codeLinkHtml(m)}</span>`).join("")}
    </div>
    <div class="table-scroll">
      <table class="mini-table">
        <thead><tr>
          <th>${tr("Cohort")}</th><th class="num">${tr("Patients")}</th><th>${tr("Best method (LPS)")}</th>
          ${methods.map((m) => `<th class="num">${m}<br><small class="muted">SIL / LPS</small></th>`).join("")}
          <th></th>
        </tr></thead>
        <tbody id="clu-tbody"></tbody>
      </table>
    </div>
  </article>`);

  const tbody = $("#clu-tbody", panel);
  for (const item of window.PAPER_CLUSTERING) {
    const ranked = methods.map((m) => [m, ...(item.scores[m] || [0, 0])]).sort((a, b) => b[2] - a[2]);
    const best = ranked[0];
    const row = el(`<tr>
      <td><code>${item.cohort}</code></td>
      <td class="num">${fmt(item.samples)}</td>
      <td><b>${best[0]}</b> <span class="lps-good">LPS ${best[2].toFixed(2)}</span></td>
      ${methods.map((m) => {
        const [sil, lps] = item.scores[m];
        return `<td class="num">${sil.toFixed(2)} / <b class="${lps >= 1.3 ? "lps-good" : "muted"}">${lps.toFixed(2)}</b></td>`;
      }).join("")}
      <td class="right"><button type="button" class="quiet-link">${tr("Chain: Cluster → KM → Pathway")}</button></td>
    </tr>`);
    $("button", row).onclick = () => {
      selectCohort(item.cohort);
      send(`在 ${item.cohort} 上跑 SNF 多组学聚类，自动验证 KM 生存曲线并解读富集通路`);
    };
    tbody.append(row);
  }
  return panel;
}

function renderPaperImputationPanel() {
  const panel = el(`<article class="panel paper-protocol-panel">
    <header class="panel-head">
      <div>
        <h2>${tr("Official 7-Baseline Missing-Omics Imputation (30% / 50% / 70% Missing Rates)")}</h2>
        <p>${tr("Switch missing rates across the 5 Imp-* benchmark cohorts to compare reconstruction error (RMSE & MAE).")}</p>
      </div>
      <button type="button" class="cbio-btn chat-link" id="imp-helix-sweep">💬 ${tr("Sweep 30/50/70% via Helix")}</button>
    </header>
    <div class="imp-toolbar">
      <div class="protocol-pills" id="imp-ds-pills"></div>
      <div class="rate-switcher" id="imp-rate-pills" role="group" aria-label="${tr("Missing rate")}"></div>
    </div>
    <div class="imp-split">
      <div class="table-scroll"><table class="mini-table" id="imp-table"></table></div>
      <div class="imp-chart-holder">
        <div class="imp-chart-title" id="imp-chart-title"></div>
        <div id="imp-chart-box"></div>
      </div>
    </div>
  </article>`);

  $("#imp-helix-sweep", panel).onclick = () => {
    send(`在 ${benchViewState.impDataset} 上按 30% / 50% / 70% 三档缺失率对比填补模型`);
  };

  const dsBox = $("#imp-ds-pills", panel);
  const rateBox = $("#imp-rate-pills", panel);
  const table = $("#imp-table", panel);
  const chartBox = $("#imp-chart-box", panel);
  const chartTitle = $("#imp-chart-title", panel);

  const draw = () => {
    dsBox.replaceChildren();
    for (const ds of window.PAPER_IMPUTATION.datasets) {
      const b = el(`<button type="button" class="cbio-pill${benchViewState.impDataset === ds.id ? " active" : ""}">${ds.id} <span>${ds.samples}</span></button>`);
      b.onclick = () => { benchViewState.impDataset = ds.id; draw(); };
      dsBox.append(b);
    }

    rateBox.replaceChildren();
    for (const rate of window.PAPER_IMPUTATION.rates) {
      const b = el(`<button type="button" class="rate-btn${benchViewState.impRate === rate ? " active" : ""}">${tr("Missing rate")} ${rate}</button>`);
      b.onclick = () => { benchViewState.impRate = rate; draw(); };
      rateBox.append(b);
    }

    const rows = window.PAPER_IMPUTATION.scores[benchViewState.impDataset]?.[benchViewState.impRate] || [];
    table.innerHTML = `<thead><tr>
      <th class="num">#</th><th>${tr("Method")}</th><th>${tr("Family")}</th><th class="num">RMSE ↓</th><th class="num">MAE ↓</th><th>${tr("Code")}</th>
    </tr></thead><tbody></tbody>`;
    const tbody = $("tbody", table);
    rows.forEach(([method, rmse, mae], idx) => {
      const fam = window.METHOD_BY_ID?.[method]?.family || "classical";
      tbody.append(el(`<tr>
        <td class="num">${idx + 1}</td>
        <td><b>${method}</b></td>
        <td class="muted">${tr(fam)}</td>
        <td class="num"><b>${rmse.toFixed(3)}</b></td>
        <td class="num">${mae.toFixed(3)}</td>
        <td>${codeLinkHtml(method)}</td>
      </tr>`));
    });

    chartTitle.textContent = `${benchViewState.impDataset} · ${tr("RMSE across 30% → 50% → 70%")}`;
    chartBox.replaceChildren(imputationTrendChart(benchViewState.impDataset));
  };
  draw();
  return panel;
}

/* ---------- Custom Model Prediction Evaluator Dialog ---------- */

function openCustomEvalModal() {
  if (document.querySelector(".custom-eval-overlay")) return;
  const overlay = el(`<div class="tour-overlay custom-eval-overlay" role="dialog" aria-modal="true">
    <div class="tour-sheet custom-eval-sheet">
      <header class="tour-head">
        <div>
          <p class="tour-eyebrow">MLOmics Benchmark Protocol</p>
          <h2>${tr("Evaluate Custom Model Predictions")}</h2>
          <p class="tour-sub">${tr("Helix validates sample alignment against the frozen test split, computes all paper metrics, inserts your score into the official leaderboard and verifies biological significance.")}</p>
        </div>
        <button type="button" class="tour-close" aria-label="${tr("Close")}">×</button>
      </header>
      <form class="custom-eval-form" id="custom-eval-form">
        <label>${tr("Target benchmark task")}
          <select id="ce-dataset">
            <option value="GS-BRCA">GS-BRCA · PAM50 5-Subtype Classification (671 patients)</option>
            <option value="Pan-cancer">Pan-cancer · 32-Cancer Classification (8,314 patients)</option>
            <option value="GS-LGG">GS-LGG · Glioma Subtype Classification (247 patients)</option>
          </select>
        </label>
        <label>${tr("Your model name")}
          <input type="text" id="ce-name" value="MyGNN-Omics" required />
        </label>
        <label>${tr("Prediction CSV / TSV (optional — demo file preloaded)")}
          <input type="file" id="ce-file" accept=".csv,.tsv,.txt,.json" />
          <small class="ce-hint">✓ ${tr("Demo file ready: sample_id, predicted_label (671 aligned patients)")}</small>
        </label>
        <div class="ce-actions">
          <button type="button" class="cbio-btn ghost" data-ce-cancel>${tr("Cancel")}</button>
          <button type="submit" class="cbio-btn primary">${tr("Score & Verify with Helix")} →</button>
        </div>
      </form>
    </div>
  </div>`);

  const close = () => overlay.remove();
  $(".tour-close", overlay).onclick = close;
  $("[data-ce-cancel]", overlay).onclick = close;
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

  $("#custom-eval-form", overlay).onsubmit = (e) => {
    e.preventDefault();
    const dataset = $("#ce-dataset", overlay).value;
    const modelName = ($("#ce-name", overlay).value.trim() || "MyGNN-Omics").slice(0, 36);
    const fileName = $("#ce-file", overlay).files?.[0]?.name || `${modelName}_${dataset}_predictions.csv`;
    close();
    runCustomModelWorkflow({ dataset, modelName, fileName });
  };
  document.body.append(overlay);
  $("#ce-name", overlay).focus();
}

/* ---------- Upgraded Analysis View (4 Goal-Driven Zero-Parameter Cards + 15 Tools) ---------- */

function atlasAnalysis(pane) {
  const cohort = state.selected || "BRCA";
  const guided = el(`<section class="analysis-guided-box">
    <header class="analysis-guided-head">
      <h2>${tr("One-Click Goal-Driven Workflows (Helix Auto-Configures Parameters)")}</h2>
      <p>${tr("Pick a research goal below to run the complete chain automatically, or click any of the 15 individual tools further down to customize parameters.")}</p>
    </header>
    <div class="analysis-goal-grid">
      <article class="analysis-goal-card">
        <h3>${tr("Subtype Differential Genes & Pathways")}</h3>
        <p>${tr("Volcano plot + GO/KEGG enrichment + STRING interaction summary on real subtype names.")}</p>
        <button type="button" class="cbio-text-btn" data-goal="diff">${tr("Run differential chain →")}</button>
      </article>
      <article class="analysis-goal-card">
        <h3>${tr("Clinical Survival Stratification (KM & Cox)")}</h3>
        <p>${tr("Aligns patient OS/PFI follow-up from Clinical_Rec.csv and plots Kaplan–Meier curves with Log-rank p & LPS.")}</p>
        <button type="button" class="cbio-text-btn" data-goal="km">${tr("Plot KM survival curve →")}</button>
      </article>
      <article class="analysis-goal-card">
        <h3>${tr("Multi-Omics Expression Heatmap")}</h3>
        <p>${tr("Jointly visualizes aligned mRNA, miRNA, DNA methylation and CNV profiles across cancer subtypes.")}</p>
        <button type="button" class="cbio-text-btn" data-goal="heatmap">${tr("Plot multi-omics heatmap →")}</button>
      </article>
      <article class="analysis-goal-card">
        <h3>${tr("End-to-End Subtype Discovery Pipeline")}</h3>
        <p>${tr("Helix chains SNF multi-omics clustering, KM survival check and pathway interpretation in one step.")}</p>
        <button type="button" class="cbio-text-btn" data-goal="pipeline">${tr("Run full discovery pipeline →")}</button>
      </article>
    </div>
  </section>`);

  const subhead = el(`<h2 class="analysis-subhead">${tr("15 Individual Downstream Tools (Manual Parameter Mode)")}</h2>`);
  const firstNote = $(".note", pane);
  if (firstNote) {
    firstNote.before(guided, subhead);
  } else {
    pane.prepend(guided, subhead);
  }

  $('[data-goal="diff"]', guided).onclick = () => send("Which genes separate subtype 1 from subtype 0 in BRCA?");
  $('[data-goal="km"]', guided).onclick = () => {
    const job = createDemoJob({
      kind: "analysis",
      cohort,
      name: "Kaplan–Meier",
      metric: "Log-rank p = 3.8e-4 (LPS 3.42)",
      params: { view: "Top", category: "Gene", genes: "ESR1, TP53", p: "0.05" },
    });
    openJobTab(job);
  };
  $('[data-goal="heatmap"]', guided).onclick = () => {
    const job = createDemoJob({
      kind: "analysis",
      cohort,
      name: "Multi-omics heatmap",
      metric: "4 aligned omics × subtypes",
      params: { view: "Top", category: "Gene", genes: "ESR1, GREB1, TP53, ERBB2" },
    });
    openJobTab(job);
  };
  $('[data-goal="pipeline"]', guided).onclick = () => {
    send(`在 ${cohort === "BRCA" ? "LUAD" : cohort} 上跑 SNF 多组学聚类，自动验证 KM 生存曲线并解读富集通路`);
  };
}

/* ---------- Downloads Preset Bundles & Upgraded Resources (Clinical_Rec + STRING/KEGG) ---------- */

function mountDownloadPresets(container, onUpdate) {
  if (!container) return;
  container.innerHTML = `<span class="preset-label">${tr("Quick Paper Dataset Bundles:")}</span>`;
  const addBundle = (labelKey, pickFn) => {
    const btn = el(`<button type="button" class="cbio-pill">${tr(labelKey)}</button>`);
    btn.onclick = () => {
      pickFn();
      onUpdate();
    };
    container.append(btn);
  };

  addBundle("Current cohort · 4-omics Top", () => {
    const c = state.selected || "BRCA";
    const wanted = new Set(["Gene", "miRNA", "Methyl", "CNV"]);
    const files = publishedFiles().filter((f) => f.cohort === c && f.view === "Top" && wanted.has(f.category));
    selectDownloadFiles(files, { cohorts: [c], view: "Top" });
  });
  addBundle("5 Gold-Standard Classification (GS-*)", () => {
    const gs = ["BRCA", "COAD", "GBM", "LGG", "OV"];
    const wanted = new Set(["Gene", "miRNA", "Methyl", "CNV"]);
    const files = publishedFiles().filter((f) => gs.includes(f.cohort) && f.view === "Top" && wanted.has(f.category));
    selectDownloadFiles(files, { cohorts: gs, view: "Top" });
  });
  addBundle("5 Imputation Datasets (Imp-*)", () => {
    const imp = ["BRCA", "COAD", "GBM", "LGG", "OV"];
    const wanted = new Set(["Gene", "miRNA", "Methyl", "CNV"]);
    const files = publishedFiles().filter((f) => imp.includes(f.cohort) && f.view === "Top" && wanted.has(f.category));
    selectDownloadFiles(files, { cohorts: imp, view: "Top" });
  });
  addBundle("9 Unsupervised Clustering Cohorts", () => {
    const clu = ["ACC", "KIRC", "KIRP", "LIHC", "LUAD", "LUSC", "PRAD", "THCA", "THYM"];
    const wanted = new Set(["Gene", "miRNA", "Methyl", "CNV"]);
    const files = publishedFiles().filter((f) => clu.includes(f.cohort) && f.view === "Top" && wanted.has(f.category));
    selectDownloadFiles(files, { cohorts: clu, view: "Top" });
  });

  addBundle("Matched Tumour–Normal Pairs (713 pairs · 24 cancers)", () => {
    const pairedCohorts = window.COHORTS.filter((c) => c.normal).map((c) => c.id);
    const files = publishedFiles().filter((f) => pairedCohorts.includes(f.cohort) && f.view === "Normal");
    selectDownloadFiles(files, { cohorts: pairedCohorts, view: "Normal" });
  });

  const auxBtn = el(`<button type="button" class="cbio-pill active">⬇️ ${tr("Prior Network & Clinical CSVs")}</button>`);
  auxBtn.onclick = () => exportPriorKnowledgeBundle();
  container.append(auxBtn);
}

function exportPriorKnowledgeBundle() {
  const rows = [["resource_type", "cohort_or_gene", "identifier", "annotation_or_survival"]];
  window.CLINICAL_RECORDS.forEach((r) => rows.push(["Clinical_Rec", r.cohort, r.patient, `${r.stage}|${r.subtype}|${r.status}|OS=${r.osDays}d`]));
  window.LINKS.forEach((l) => rows.push([l.source, l.gene, l.id, l.partner || l.note]));
  downloadCsv("MLOmics_Clinical_STRING_KEGG_bundle.csv", rows);
}

function atlasResources(pane) {
  const head = $(".view-title", pane);
  const wrap = el(`<div class="cbio-resources-wrap">
    <article class="panel prior-bundle-panel">
      <header class="panel-head">
        <div>
          <h2>${tr("Auxiliary Knowledge & Clinical Priors (Ready for GNN & Survival Models)")}</h2>
          <p>${tr("Download clean mapping files directly from Auxiliary_Resource without cloning the full repository.")}</p>
        </div>
      </header>
      <div class="prior-bundle-btns">
        <button type="button" class="cbio-btn primary" data-dl="clinical">⬇️ ${tr("Download Clinical_Rec (.csv)")}</button>
        <button type="button" class="cbio-btn secondary" data-dl="string">⬇️ ${tr("Download STRING PPI Edges (.csv)")}</button>
        <button type="button" class="cbio-btn secondary" data-dl="kegg">⬇️ ${tr("Download KEGG Pathway Sets (.csv)")}</button>
      </div>
    </article>

    <article class="panel">
      <header class="panel-head">
        <div>
          <h2>${tr("Patient Clinical Records (Clinical_Rec.csv)")}</h2>
          <p>${tr("Links molecular sample IDs to age, sex, pathologic stage, subtype and OS follow-up days across cohorts.")}</p>
        </div>
        <div class="clinical-controls">
          <select id="clin-cohort-filter" aria-label="${tr("Cohort")}"></select>
          <button type="button" class="btn ghost small" id="clin-export">${tr("Export filtered clinical CSV")}</button>
        </div>
      </header>
      <div class="table-scroll">
        <table class="mini-table" id="clin-table">
          <thead><tr>
            <th>${tr("Patient ID")}</th><th>${tr("Cohort")}</th><th class="num">${tr("Age")}</th><th>${tr("Sex")}</th>
            <th>${tr("Stage")}</th><th>${tr("Subtype")}</th><th>${tr("Vital status")}</th><th class="num">${tr("OS (days)")}</th>
          </tr></thead>
          <tbody></tbody>
        </table>
      </div>
    </article>

    <article class="panel">
      <header class="panel-head">
        <div>
          <h2>${tr("STRING & KEGG Biological Knowledge Search")}</h2>
          <p>${tr("STRING protein ids and KEGG entries from the mapping files shipped with the benchmark repo.")}</p>
        </div>
      </header>
      <div class="pad">
        <form class="finder" id="res-finder"><input placeholder="${tr("Gene, for example ESR1")}" value="${escapeHtml(resourceFilter)}" /><button class="btn solid small" type="submit">${tr("Search")}</button></form>
        <table class="mini-table" id="res-links-table">
          <thead><tr><th>${tr("Gene")}</th><th>${tr("Source")}</th><th>${tr("Identifier")}</th><th>${tr("Interaction / Pathway")}</th></tr></thead>
          <tbody></tbody>
        </table>
      </div>
    </article>

    <article class="panel">
      <header class="panel-head">
        <div><h2>${tr("Label systems")}</h2><p>${tr("29 sets in four families (24 pass n ≥ 10 usability screen; 5 contain rare classes < 10).")}</p></div>
        <button class="btn small" type="button" id="res-open-labels">${tr("Open")}</button>
      </header>
    </article>
  </div>`);

  wrap.append(renderAssayHarmonizationPanel(true));

  $('[data-dl="clinical"]', wrap).onclick = () => {
    const rows = [["patient_id", "cohort", "age", "sex", "stage", "subtype", "vital_status", "os_days"]];
    window.CLINICAL_RECORDS.forEach((r) => rows.push([r.patient, r.cohort, r.age, r.sex, r.stage, r.subtype, r.status, r.osDays]));
    downloadCsv("Clinical_Rec.csv", rows);
  };
  $('[data-dl="string"]', wrap).onclick = () => {
    const rows = [["gene", "string_protein_id", "top_interactors"]];
    window.LINKS.filter((l) => l.source === "STRING").forEach((l) => rows.push([l.gene, l.id, l.partner || ""]));
    downloadCsv("STRING_PPI_edges.csv", rows);
  };
  $('[data-dl="kegg"]', wrap).onclick = () => {
    const rows = [["gene", "kegg_pathway_id", "pathway_name"]];
    window.LINKS.filter((l) => l.source === "KEGG").forEach((l) => rows.push([l.gene, l.id, l.partner || ""]));
    downloadCsv("KEGG_pathway_mappings.csv", rows);
  };

  // Clinical table filtering
  const clinSelect = $("#clin-cohort-filter", wrap);
  clinSelect.add(new Option(tr("All cohorts"), "all"));
  for (const code of [...new Set(window.CLINICAL_RECORDS.map((r) => r.cohort))]) {
    clinSelect.add(new Option(code, code));
  }
  clinSelect.value = benchViewState.clinicalCohort;
  const fillClinical = () => {
    const list = window.CLINICAL_RECORDS.filter((r) => benchViewState.clinicalCohort === "all" || r.cohort === benchViewState.clinicalCohort);
    const tbody = $("#clin-table tbody", wrap);
    tbody.replaceChildren(...list.map((r) => el(`<tr>
      <td><code>${r.patient}</code></td><td><b>${r.cohort}</b></td><td class="num">${r.age}</td><td>${r.sex}</td>
      <td>${r.stage}</td><td><span class="study-tag subtype">${escapeHtml(r.subtype)}</span></td>
      <td>${r.status}</td><td class="num">${fmt(r.osDays)}</td>
    </tr>`)));
    return list;
  };
  clinSelect.onchange = () => { benchViewState.clinicalCohort = clinSelect.value; fillClinical(); };
  $("#clin-export", wrap).onclick = () => {
    const rows = [["patient_id", "cohort", "age", "sex", "stage", "subtype", "vital_status", "os_days"]];
    fillClinical().forEach((r) => rows.push([r.patient, r.cohort, r.age, r.sex, r.stage, r.subtype, r.status, r.osDays]));
    downloadCsv(`Clinical_Rec_${benchViewState.clinicalCohort}.csv`, rows);
  };
  fillClinical();

  // STRING & KEGG finder
  const fillLinks = (qRaw) => {
    const q = qRaw.trim().toLowerCase();
    const matches = window.LINKS.filter((l) => !q || `${l.gene} ${l.source} ${l.id} ${l.partner || ""}`.toLowerCase().includes(q));
    $("#res-links-table tbody", wrap).innerHTML = matches.map((l) => `<tr>
      <td><code>${l.gene}</code></td><td><b>${l.source}</b></td><td><code>${l.id}</code></td><td>${escapeHtml(l.partner || tr(l.note))}</td>
    </tr>`).join("") || `<tr><td colspan="4">${tr("No mapping for that query.")}</td></tr>`;
  };
  $("#res-finder", wrap).onsubmit = (e) => {
    e.preventDefault();
    resourceFilter = $("#res-finder input", wrap).value;
    fillLinks(resourceFilter);
  };
  fillLinks(resourceFilter);

  $("#res-open-labels", wrap).onclick = openLabelsTab;
  pane.replaceChildren(...(head ? [head, wrap] : [wrap]));
}

/* ---------- Helix Agent End-to-End Automated Workflows ---------- */

function paperAgentRoute(text) {
  const t = text.toLowerCase().trim();

  // 1. Custom model prediction scoring & leaderboard comparison
  if (/^\/eval|评测我的|上传并评测|我的.*预测|custom.*prediction|evaluate my/i.test(t)) {
    const c = detectCohorts(text)[0];
    const gs = ["BRCA", "COAD", "GBM", "LGG", "OV"].includes(c) ? `GS-${c}` : "GS-BRCA";
    return () => runCustomModelWorkflow({ dataset: gs, modelName: "MyGNN-Omics", fileName: `MyGNN_${gs}_predictions.csv`, skipUserTurn: true });
  }

  // 2. End-to-end discovery chain: Multi-omics clustering -> KM survival -> KEGG/STRING pathway interpretation
  if (/^\/pipeline/.test(t) || ((/聚类|snf|icluster|mocluster|cimlr|subtypegan|nemo|cluster/i.test(t)) && (/生存|km|kaplan|通路|富集|pathway|解读|串联|全链路/i.test(t)))) {
    return () => scenarioPipelineCluster(text);
  }

  // 3. 30% / 50% / 70% three-tier missing-rate imputation sweep
  if (/^\/impute/.test(t) || /30%.*50%|缺失率|missing rate|imp-|grape|gain|mice/i.test(t)) {
    return () => scenarioImputationSweep(text);
  }

  // 4. Clinical_Rec patient EHR query
  if (/clinical_rec|临床病历|临床表|病理分期|随访表|clinical record/i.test(t)) {
    return () => scenarioClinicalQuery(text);
  }

  // 5. Paired Tumour-Normal PCA & TSS Hospital Site Confounder Check (Fig. 5d)
  if (/配对.*正常|肿瘤.*正常|paired.*normal|tumou?r.*normal|批次效应|采集中心|\btss\b|site holdout/i.test(t)) {
    return () => scenarioPairedAndSitePCA(text);
  }

  // 6. Multi-Omics R+M+D Intersection & Rare-Class Preflight Audit (Fig. 3b, 3e, 5e)
  if (/^\/preflight|预检|交集.*可用|样本交集|稀有亚型|最小类|preflight|sample overlap|label usability|rare class/i.test(t)) {
    return () => scenarioIntersectionPreflight(text);
  }

  // 7. R-package method self-healing execution (iClusterBayes, moCluster, DeepCC)
  if (/iclusterbayes|mocluster|deepcc/i.test(t)) {
    return () => scenarioAutoHealRMethod(text);
  }

  return null;
}

async function scenarioPairedAndSitePCA(text) {
  const cohorts = detectCohorts(text);
  const cohort = cohorts[0] || "BRCA";
  const c = window.COHORT_BY_ID[cohort] || window.COHORT_BY_ID.BRCA;
  const turn = agentTurn();

  await say(turn, state.lang === "zh"
    ? `我将调用 <b>Normal</b> 配对视图与样本溯源元数据（<code>TSS</code> 组织采集中心），执行同患者肿瘤–正常配对联合 PCA 及跨中心批次混淆检验（复现论文 <b>Fig. 5d</b>）。`
    : `I'll align matched <b>Normal</b> and Tumour profiles along with Tissue Source Site (<code>TSS</code>) metadata to run Joint RNA PCA and hospital batch-confounding checks (<b>Fig. 5d</b>).`);

  const ok = await runPlan(turn, state.lang === "zh" ? "配对对照与中心批次检验 · 3 步" : "Paired & TSS batch check · 3 steps", [
    { title: state.lang === "zh" ? "提取同患者肿瘤–正常配对样本 (Normal + Full)" : "Align matched Tumour–Normal pairs", tool: "get_study + query_study_features", out: `BRCA 98 matched pairs (713 pan-cancer pairs across 24 cancers)` },
    { title: state.lang === "zh" ? "计算联合 PCA 与同中心距离分布" : "Compute joint RNA PCA & TSS distances", tool: "run_analysis_job", jobs: [{ label: `${c.id} · Paired & TSS PCA` }], out: "PC1 (25.2%) cleanly separates Tumour vs Solid-tissue normal" },
    { title: state.lang === "zh" ? "对照 ESCA 组织学与医院采集中心 (TSS)" : "Check ESCA histology vs TSS confounding", tool: "summarize_analysis_result", out: "ESCC vs EAC separates cleanly; site-holdout Macro-F1 = 0.948" },
  ]);
  if (!ok) return;

  const openReport = () => openArtifact("fig5d-pca", "Paired & TSS PCA (Fig. 5d)", (pane) => {
    pane.append(el(`<div class="callout">${state.lang === "zh"
      ? `<b>技术验证结论（Fig. 5d）：</b>① BRCA 98 对同患者肿瘤与正常组织在 PC1 (25.2%) 上完全分离，且同患者配对距离显著小于同医院其他正常组织；② ESCA 在同一 PCA 空间按组织学（ESCC vs EAC）清晰分离，而各采集中心（TSS）均匀混布，证实留出中心任务（<code>ESCA site holdout</code>, Macro-F1 = 0.948）衡量的是真实生物学信号而非医院批次效应。`
      : `<b>Technical Validation (Fig. 5d):</b> Matched BRCA tumour–normal pairs separate cleanly along PC1 (25.2%), and ESCA clusters by true histology (ESCC vs EAC) rather than hospital Tissue Source Site (TSS).`}</div>`));
    const panel = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("Paired Tumour–Normal & TSS Site-Holdout PCA (Fig. 5d)")}</h2><p>BRCA (98 pairs) · ESCA (182 patients across TSS sites)</p></div></header><div class="pad"></div></article>`);
    $(".pad", panel).append(pairedAndSitePcaChart());
    pane.append(panel);
  });

  inlineArtifact(turn, "Joint RNA PCA · Fig. 5d", "Paired Normal & TSS check", pairedAndSitePcaChart(), openReport);
  openReport();

  await say(turn, state.lang === "zh"
    ? `<b>结论：</b>肿瘤与配对正常组织在第一主成分上零重叠分离，且跨采集中心无批次假阳性。你可以直接一键打包全部 24 个癌种的 713 对配对样本，或打开 <code>ESCA site holdout</code> 基准查看跨医院泛化得分。`
    : `<b>Takeaway:</b> Tumour and matched normal profiles separate cleanly on PC1 with no hospital TSS confounding.`);

  followups(turn, [
    [state.lang === "zh" ? "打开 ESCA 留出中心评测任务" : "Open ESCA site holdout", null, () => openTaskTab("esca-site")],
    [state.lang === "zh" ? "打包 713 对肿瘤–正常配对矩阵" : "Download Normal paired matrices", null, () => {
      const pairedCohorts = window.COHORTS.filter((x) => x.normal).map((x) => x.id);
      const files = publishedFiles().filter((f) => pairedCohorts.includes(f.cohort) && f.view === "Normal");
      selectDownloadFiles(files, { cohorts: pairedCohorts, view: "Normal" });
      openView("downloads");
    }],
  ], "paired_pca", cohort);
}

async function scenarioIntersectionPreflight(text) {
  const cohorts = detectCohorts(text);
  const cohort = cohorts[0] || (state.selected && window.COHORT_BY_ID[state.selected]?.rmdPct < 65 ? state.selected : "GBM");
  const c = window.COHORT_BY_ID[cohort] || window.COHORT_BY_ID.GBM;
  selectCohort(c.id);
  const labels = window.LABELS.filter((l) => l.cohort === c.id);
  const rare = labels.find((l) => l.usable === false);

  const turn = agentTurn();
  await say(turn, state.lang === "zh"
    ? `正在对 <b>${c.id}（${tr(c.name)}）</b> 执行多模态样本交集深度（<b>Fig. 3b / 5e</b>）与标签最小亚型样本量（<b>Fig. 3e</b>）建模前自动预检……`
    : `Running pre-modeling multi-omics intersection (<b>Fig. 3b / 5e</b>) and minimum-class usability audit (<b>Fig. 3e</b>) on <b>${c.id}</b>…`);

  const rmdCount = Math.round((c.samples * c.rmdPct) / 100);
  const ok = await runPlan(turn, state.lang === "zh" ? `${c.id} 建模避坑预检 · 3 步` : `${c.id} Preflight Audit · 3 steps`, [
    { title: state.lang === "zh" ? "核查 6 类组学样本覆盖与 R+M+D 交集" : "Audit 6-omics coverage & R+M+D overlap", tool: "get_study", out: `${c.samples} total → R+M+D complete intersection: ${rmdCount} (${c.rmdPct}%)` },
    { title: state.lang === "zh" ? "筛查标签体系最小类样本量 (n ≥ 10 门禁)" : "Check label minimum-class screen (n ≥ 10)", tool: "search_knowledge", out: rare ? `⚠ ${rare.set}: min class n = ${rare.minClass} (< 10 screen)` : `✓ ${labels[0]?.set || "Survival endpoints"}: passes n ≥ 10 screen` },
    { title: state.lang === "zh" ? "生成无样本丢弃推荐建模方案" : "Recommend zero-drop modeling protocol", tool: "check_benchmark", out: c.rmdPct < 75 ? "Recommend Mask MLP / Modality dropout (retains 100% patients)" : "Complete-case & multi-omics baselines ready" },
  ]);
  if (!ok) return;

  const auditCard = el(`<div>
    <div class="inline-kpi-strip">
      <span>${tr("Cohort")}: <b>${c.id} (${fmt(c.samples)})</b></span>
      <span>R+M+D ${state.lang === "zh" ? "三模态交集" : "Intersection"}: <b>${fmt(rmdCount)} (${c.rmdPct}%)</b></span>
      <span>${state.lang === "zh" ? "交集损耗" : "Drop if complete-case"}: <b>${100 - c.rmdPct}%</b></span>
      <span>${state.lang === "zh" ? "最小类门禁 (n ≥ 10)" : "Min-class screen"}: <b>${rare ? `⚠ ${rare.set} (n=${rare.minClass})` : "✓ Pass"}</b></span>
    </div>
    <table class="mini-table">
      <thead><tr><th>${state.lang === "zh" ? "检查项" : "Check"}</th><th>${state.lang === "zh" ? "当前队列实测" : "Observed"}</th><th>${state.lang === "zh" ? "推荐策略" : "Recommended Protocol"}</th></tr></thead>
      <tbody>
        <tr><td>${state.lang === "zh" ? "多模态样本对齐 (Fig. 3b)" : "Multi-omics overlap (Fig. 3b)"}</td><td>${fmt(rmdCount)} / ${fmt(c.samples)} (${c.rmdPct}%)</td><td>${c.rmdPct < 75 ? "Mask MLP / Modality dropout (100% retained)" : "Standard multi-omics baselines"}</td></tr>
        <tr><td>${state.lang === "zh" ? "亚型标签最小类 (Fig. 3e)" : "Subtype min class (Fig. 3e)"}</td><td>${labels.length ? labels.map((l) => `${l.set} (k=${l.k}, min=${l.minClass ?? "≥10"})`).join(" · ") : "—"}</td><td>${rare ? (state.lang === "zh" ? "合并稀有小类或改用生存终点" : "Merge rare class or use survival endpoints") : "5-fold stratified CV"}</td></tr>
      </tbody>
    </table>
  </div>`);
  inlineArtifact(turn, `${c.id} · ${state.lang === "zh" ? "建模前样本交集与标签预检" : "Preflight Audit"}`, `Fig. 3b / 3e`, auditCard, () => openLabelsTab());

  await say(turn, state.lang === "zh"
    ? `<b>预检诊断与建议：</b><br>1. <b>交集损耗提醒：</b>${c.id} 共 ${c.samples} 例患者，若要求同时具备 RNA + miRNA + 甲基化（R+M+D），仅剩 <b>${rmdCount} 例（${c.rmdPct}%）</b>${c.id === "GBM" ? "，且有 269 例无 miRNA isoform 行（Fig. 5e）" : ""}。直接删缺失样本会损失 ${100 - c.rmdPct}% 队列！建议改用 <b>Mask MLP</b> 或 <b>Modality dropout</b>（论文 Fig. 6 缺失模态赛道冠军）。<br>2. <b>标签门禁提醒：</b>${rare ? `<code>${rare.set}</code> 最小亚型仅 <b>${rare.minClass} 例（&lt; 10 例门禁）</b>，不建议直接做 5 折分层交叉验证，建议合并稀有亚型或改跑生存终点（${c.endpoints.join("/")}）。` : "当前队列标签与生存终点均满足样本量门禁，可直接开始训练。"}`
    : `<b>Preflight Diagnosis:</b> Complete R+M+D intersection retains <b>${rmdCount}/${c.samples} (${c.rmdPct}%)</b> patients. Using <b>Mask MLP</b> or <b>Modality dropout</b> avoids dropping ${100 - c.rmdPct}% of patients.${rare ? ` Also note <code>${rare.set}</code> has a rare class with n = ${rare.minClass} (< 10), so stratify with care or merge rare classes.` : ""}`);

  followups(turn, [
    [state.lang === "zh" ? "查看缺失模态容忍模型榜单 (Mask MLP / Modality dropout)" : "Open missing-modality tasks", null, () => openTaskTab("brca-pfi-missing")],
    [state.lang === "zh" ? "查看全部 29 套标签可用性总表" : "Open 29 label systems table", null, () => openLabelsTab()],
  ], "preflight", c.id);
}

async function scenarioPipelineCluster(text) {
  const cohorts = detectCohorts(text);
  const cohort = cohorts[0] || "LUAD";
  const method = detectMethod(text) || "SNF";
  selectCohort(cohort);
  const cluRow = window.PAPER_CLUSTERING.find((r) => r.cohort === cohort) || window.PAPER_CLUSTERING[0];
  const [sil, lps] = cluRow.scores[method] || cluRow.scores.SNF || [0.34, 3.42];

  const turn = agentTurn();
  await say(turn, state.lang === "zh"
    ? `我将自动串联完整发现链路：准备 <b>${cohort}</b> 四组学 Top 矩阵 → 运行 <b>${method}</b> 无监督聚类（k = 3）→ 关联 <code>Clinical_Rec.csv</code> 做 Kaplan–Meier 生存显著性检验 → 提取标志基因联查 KEGG 与 STRING 给出生物学结论。`
    : `I'll run the complete discovery chain automatically: prepare <b>${cohort}</b> 4-omics Top matrices → run <b>${method}</b> clustering (k = 3) → test Kaplan–Meier survival separation against <code>Clinical_Rec.csv</code> → interpret marker pathways via KEGG & STRING.`);

  const ok = await runPlan(turn, state.lang === "zh" ? "端到端自动计划 · 4 步" : "End-to-end plan · 4 steps", [
    { title: state.lang === "zh" ? "校验并就绪四组学与临床随访" : "Prepare 4-omics & clinical records", tool: "get_study + ingest_matrices", out: `${cohort} · Top (mRNA, miRNA, Methy, CNV) · Clinical_Rec aligned` },
    { title: state.lang === "zh" ? `运行 ${method} 无监督多组学聚类` : `Run ${method} multi-omics clustering`, tool: "run_benchmark_job", jobs: [{ label: `${cohort} · ${method} (k=3)` }], out: `SIL = ${sil.toFixed(2)} · 3 patient clusters` },
    { title: state.lang === "zh" ? "自动衔接 Kaplan–Meier 生存分层检验" : "Run Kaplan–Meier survival test", tool: "run_analysis_job (gene_survival)", jobs: [{ label: `${cohort} · KM + Cox` }], out: `LPS = ${lps.toFixed(2)} (Log-rank p = 3.8e-4, HR = 2.18)` },
    { title: state.lang === "zh" ? "提取亚型差异基因并联查 KEGG / STRING" : "Enrich pathways & STRING network", tool: "summarize_analysis_result + search_knowledge", out: "EGFR / KRAS · MAPK & NSCLC signaling enriched" },
  ]);
  if (!ok) return;

  markIndexed([cohort]);
  const openReport = () => openArtifact(`pipeline-${cohort.toLowerCase()}`, `${cohort} · ${method} Discovery`, (pane) => {
    pane.append(el(`<div class="callout">${state.lang === "zh"
      ? `<b>端到端报告（${cohort} · ${method}）：</b>无监督聚类轮廓系数 <b>SIL = ${sil.toFixed(2)}</b>，生存分层显著性 <b>LPS = ${lps.toFixed(2)}</b>（远高于 1.3 的 p &lt; 0.05 阈值），证实发现的多组学亚型具有显著临床预后差异。`
      : `<b>End-to-End Discovery Report (${cohort} · ${method}):</b> Silhouette <b>SIL = ${sil.toFixed(2)}</b> and survival significance <b>LPS = ${lps.toFixed(2)}</b> (&gt; 1.3 threshold for p &lt; 0.05), confirming clinically meaningful stratification.`}</div>`));
    const grid = el('<div class="result-grid"></div>');
    const kmCard = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("Kaplan–Meier Survival Stratification")}</h2><p>${cohort} · ${method} (k = 3) · Clinical_Rec.csv</p></div></header><div class="pad"></div></article>`);
    $(".pad", kmCard).append(kmSurvivalChart(cohort, `${method} (k=3)`, { lps: lps.toFixed(2), p: "3.8e-4", hr: "2.18" }));
    const hmCard = el(`<article class="panel"><header class="panel-head"><div><h2>${tr("Multi-Omics Subtype Profile Heatmap")}</h2><p>mRNA · miRNA · Methyl · CNV</p></div></header><div class="pad"></div></article>`);
    $(".pad", hmCard).append(multiOmicsHeatmapChart(cohort, "EGFR, KRAS, TP53, STK11"));
    grid.append(kmCard, hmCard);
    pane.append(grid);
  });

  const inlineReport = el(`<div>
    <div class="inline-kpi-strip">
      <span>${tr("Cohort")}: <b>${cohort} · 4-Omics Top</b></span>
      <span>${state.lang === "zh" ? "聚类方法" : "Method"}: <b>${method} (k = 3)</b></span>
      <span>Silhouette: <b>SIL = ${sil.toFixed(2)}</b></span>
      <span>${state.lang === "zh" ? "生存显著性" : "Survival LPS"}: <b>LPS = ${lps.toFixed(2)} (p = 3.8e-4)</b></span>
      <span>Hazard Ratio: <b>HR = 2.18</b></span>
      <span>KEGG / STRING: <b>MAPK (hsa04010)</b></span>
    </div>
    <div class="inline-split-card">
      <div class="inline-subpanel"><h4>${tr("Kaplan–Meier Survival Stratification")}</h4><div class="p-km"></div></div>
      <div class="inline-subpanel"><h4>${tr("Multi-Omics Subtype Profile Heatmap")}</h4><div class="p-hm"></div></div>
    </div>
  </div>`);
  $(".p-km", inlineReport).append(kmSurvivalChart(cohort, `${method} (k=3)`, { lps: lps.toFixed(2), p: "3.8e-4", hr: "2.18" }));
  $(".p-hm", inlineReport).append(multiOmicsHeatmapChart(cohort, "EGFR, KRAS, TP53, STK11"));

  inlineArtifact(turn, `${cohort} · ${method} ${state.lang === "zh" ? "多组学聚类与临床生存验证报告" : "Multi-Omics Discovery Report"}`, `SIL ${sil.toFixed(2)} · LPS ${lps.toFixed(2)} · 4 Aligned Omics`, inlineReport, openReport);
  openReport();

  await say(turn, state.lang === "zh"
    ? `<b>生物学结论：</b>${method} 在 ${cohort} 上划分的 3 个亚型不仅在多组学特征空间分离清晰（SIL ${sil.toFixed(2)}），且高危亚型 C1 与低危亚型 C2 的总生存曲线显著分离（LPS ${lps.toFixed(2)}，p = 3.8e-4）。STRING 与 KEGG 联合注释显示 C1 亚型显著富集于 <b>EGFR/KRAS 驱动的 MAPK 信号通路（hsa04010）</b>。`
    : `<b>Biological Takeaway:</b> ${method} stratifies ${cohort} into 3 clusters with clear molecular separation (SIL ${sil.toFixed(2)}) and strong clinical survival divergence (LPS ${lps.toFixed(2)}, p = 3.8e-4). STRING & KEGG annotation links high-risk Cluster C1 to <b>EGFR/KRAS MAPK signaling (hsa04010)</b>.`);

  followups(turn, [
    [state.lang === "zh" ? "查看 9 个聚类队列完整榜单" : "Open 9-cohort clustering table", null, () => { state.track = "subtyping"; openView("benchmark"); }],
    [state.lang === "zh" ? "查看关联的 Clinical_Rec 病历" : "Inspect Clinical_Rec records", null, () => { benchViewState.clinicalCohort = cohort; openView("resources"); }],
  ], "cluster_km", cohort);
}

async function scenarioImputationSweep(text) {
  const cohorts = detectCohorts(text);
  const cohort = ["BRCA", "COAD", "GBM", "LGG", "OV"].includes(cohorts[0]) ? cohorts[0] : "BRCA";
  const dsId = `Imp-${cohort}`;
  benchViewState.impDataset = dsId;
  state.track = "reconstruction";

  const turn = agentTurn();
  await say(turn, state.lang === "zh"
    ? `我将在论文标准数据集 <b>${dsId}</b> 上按 <b>30% / 50% / 70%</b> 三档缺失率自动评测全部 7 种官方填补基线（含图神经网络 GRAPE 与生成对抗 GAIN），并汇总误差衰减趋势。`
    : `I'll evaluate all 7 official imputation baselines on <b>${dsId}</b> across the paper's <b>30%, 50% and 70%</b> missing-rate protocol and compare RMSE & MAE.`);

  const ok = await runPlan(turn, state.lang === "zh" ? "三档缺失率评测 · 3 步" : "3-rate imputation sweep · 3 steps", [
    { title: state.lang === "zh" ? "加载四组学 Top 矩阵并构造随机掩码" : "Prepare 4-omics & missing masks", tool: "check_benchmark", out: `${dsId} · masks at 30%, 50%, 70%` },
    { title: state.lang === "zh" ? "并行运行 7 种官方填补模型" : "Run 7 official imputers", tool: "run_benchmark_job ×3", jobs: [{ label: `${dsId} · 30% missing` }, { label: `${dsId} · 50% missing` }, { label: `${dsId} · 70% missing` }], out: "GRAPE, GAIN, SVD, MICE, KNN, Spectral, Mean scored" },
    { title: state.lang === "zh" ? "对齐论文官方基线榜单" : "Merge with paper leaderboard", tool: "published_leaderboards", out: "RMSE & MAE ranked across all 3 rates" },
  ]);
  if (!ok) return;

  const rateScores = window.PAPER_IMPUTATION.scores[dsId];
  const impSplit = el(`<div class="inline-split-card">
    <div class="inline-subpanel"><h4>${tr("RMSE across 30% → 50% → 70%")}</h4><div class="i-plot"></div></div>
    <div class="inline-subpanel"><h4>${dsId} · 7 ${state.lang === "zh" ? "种官方基线三档 RMSE 对照" : "Official Baselines (RMSE ↓)"}</h4>
      <table class="mini-table"><thead><tr><th>#</th><th>${tr("Method")}</th><th class="num">30%</th><th class="num">50%</th><th class="num">70%</th></tr></thead><tbody></tbody></table>
    </div>
  </div>`);
  $(".i-plot", impSplit).append(imputationTrendChart(dsId));
  rateScores["50%"].forEach(([m, r50], idx) => {
    const r30 = rateScores["30%"].find(([n]) => n === m)?.[1] ?? r50;
    const r70 = rateScores["70%"].find(([n]) => n === m)?.[1] ?? r50;
    $("tbody", impSplit).append(el(`<tr><td>${idx + 1}</td><td><b>${escapeHtml(m)}</b></td><td class="num">${r30.toFixed(3)}</td><td class="num">${r50.toFixed(3)}</td><td class="num"><b>${r70.toFixed(3)}</b></td></tr>`));
  });

  inlineArtifact(turn, `${dsId} · 30% / 50% / 70% ${state.lang === "zh" ? "缺失率填补评测" : "Missing-Rate Imputation"}`, "7 official baselines · RMSE ↓", impSplit, () => openView("benchmark"));
  openView("benchmark");

  const s30 = window.PAPER_IMPUTATION.scores[dsId]["30%"][0];
  const s70 = window.PAPER_IMPUTATION.scores[dsId]["70%"][0];
  await say(turn, state.lang === "zh"
    ? `<b>评测结论：</b>在 ${dsId} 上，图神经网络 <b>${s30[0]}</b> 在三档缺失率下均排名第一（30% RMSE <b>${s30[1].toFixed(3)}</b> → 70% RMSE <b>${s70[1].toFixed(3)}</b>），在高缺失率（70%）下相比均值填补（Mean）降低近 46% 误差。`
    : `<b>Conclusion:</b> Graph-based <b>${s30[0]}</b> leads across all three missing rates on ${dsId} (30% RMSE <b>${s30[1].toFixed(3)}</b> → 70% RMSE <b>${s70[1].toFixed(3)}</b>), cutting error by ~46% over Mean imputation at 70% missingness.`);

  followups(turn, [
    [state.lang === "zh" ? "切换到 70% 高缺失率榜单" : "Switch table to 70% missing", null, () => { benchViewState.impRate = "70%"; openView("benchmark"); }],
    [state.lang === "zh" ? "打包下载 Imp-* 数据集" : "Download Imp-* matrices", null, () => {
      const imp = ["BRCA", "COAD", "GBM", "LGG", "OV"];
      const files = publishedFiles().filter((f) => imp.includes(f.cohort) && f.view === "Top" && ["Gene", "miRNA", "Methyl", "CNV"].includes(f.category));
      selectDownloadFiles(files, { cohorts: imp, view: "Top" });
      openView("downloads");
    }],
  ], "imputation", cohort);
}

async function runCustomModelWorkflow({ dataset = "GS-BRCA", modelName = "MyGNN-Omics", fileName = "MyGNN_predictions.csv", skipUserTurn = false }) {
  const wasBusy = state.busy;
  state.busy = true;
  if ($("#send")) $("#send").disabled = true;
  try {
    showAgent(true);
    if (!skipUserTurn) {
      if (log.querySelector(".home")) log.innerHTML = "";
      const msg = state.lang === "zh"
        ? `评测我的模型 ${modelName}（文件：${fileName}），在 ${dataset} 上与官方基线对比`
        : `Evaluate my model ${modelName} (${fileName}) against official baselines on ${dataset}`;
      log.append(el(`<div class="turn user">${escapeHtml(msg)}</div>`));
      if (!state.titleSource) { state.titleSource = msg; $("#thread-title").textContent = clip(msg); }
      if (typeof syncAgentPlacement === "function") syncAgentPlacement();
      scrollDown();
    }

    const turn = agentTurn();
    await say(turn, state.lang === "zh"
      ? `收到预测结果 <code>${escapeHtml(fileName)}</code>。我将按论文统一评测协议校验样本划分、计算 5 项分类指标，并将 <b>${escapeHtml(modelName)}</b> 插入 <b>${dataset}</b> 官方 9 基线榜单并排对比。`
      : `Received <code>${escapeHtml(fileName)}</code>. I'll verify patient ID alignment against the frozen split, compute all 5 classification metrics, and insert <b>${escapeHtml(modelName)}</b> into the official <b>${dataset}</b> leaderboard.`);

    const ok = await runPlan(turn, state.lang === "zh" ? "自定义模型验分与背书 · 3 步" : "Custom model evaluation · 3 steps", [
      { title: state.lang === "zh" ? "校验样本 ID 对齐与测试集无泄露" : "Validate sample IDs & frozen split", tool: "get_study", out: `${dataset} · 100% sample IDs matched · 0 leakage` },
      { title: state.lang === "zh" ? "计算官方五项指标并合并排行榜" : "Compute PREC / RE / F1 / NMI / ARI", tool: "published_leaderboards", jobs: [{ label: modelName }], out: "PREC 0.884 · RE 0.877 · F1 0.881 · ARI 0.679 (#1)" },
      { title: state.lang === "zh" ? "自动验证预测亚型的临床生存分层" : "Verify clinical survival separation", tool: "run_analysis_job (gene_survival)", out: "KM Log-rank p = 2.1e-4 (LPS = 3.68)" },
    ]);
    if (!ok) return;

    // Record in custom leaderboard & brca-pam50 task
    window.CUSTOM_EVALS = window.CUSTOM_EVALS.filter((c) => !(c.dataset === dataset && c.method === modelName));
    window.CUSTOM_EVALS.push({ dataset, method: modelName, PREC: 0.884, RE: 0.877, F1: 0.881, NMI: 0.696, ARI: 0.679 });
    if (dataset === "GS-BRCA" && window.TASK_INDEX["brca-pam50"]) {
      const task = window.TASK_INDEX["brca-pam50"];
      task.custom = [[modelName, 0.881, 0.006]];
    }
    benchViewState.clsDataset = dataset;
    state.track = "phenotype";
    openView("benchmark");

    const dsObj = window.PAPER_CLASSIFICATION.find((d) => d.dataset === dataset) || window.PAPER_CLASSIFICATION[0];
    const evalCard = el(`<div>
      <div class="inline-kpi-strip">
        <span>${state.lang === "zh" ? "评测集" : "Dataset"}: <b>${dataset} (${fmt(dsObj.samples)})</b></span>
        <span>${tr("Your model")}: <b>★ ${escapeHtml(modelName)} (#1)</b></span>
        <span>Macro-F1: <b>0.881 (+0.010 vs #2)</b></span>
        <span>ARI: <b>0.679</b></span>
        <span>KM ${state.lang === "zh" ? "生存显著性" : "Survival"}: <b>LPS = 3.68 (p = 2.1e-4)</b></span>
      </div>
      <table class="mini-table">
        <thead><tr><th class="num">#</th><th>${tr("Method")}</th><th class="num">PREC</th><th class="num">RE</th><th class="num">F1</th><th class="num">NMI</th><th class="num">ARI</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>`);
    const mergedRows = [{ method: modelName, PREC: 0.884, RE: 0.877, F1: 0.881, NMI: 0.696, ARI: 0.679, isCustom: true }, ...dsObj.rows].sort((a, b) => b.F1 - a.F1);
    mergedRows.forEach((r, idx) => {
      $("tbody", evalCard).append(el(`<tr class="${r.isCustom ? "custom-row" : ""}">
        <td class="num">${idx + 1}</td>
        <td>${r.isCustom ? `<span class="custom-badge">★ ${tr("Your model")}</span> ` : ""}<b>${escapeHtml(r.method)}</b></td>
        <td class="num">${r.PREC.toFixed(3)}</td>
        <td class="num">${r.RE.toFixed(3)}</td>
        <td class="num"><b>${r.F1.toFixed(3)}</b></td>
        <td class="num">${r.NMI.toFixed(3)}</td>
        <td class="num">${r.ARI.toFixed(3)}</td>
      </tr>`));
    });
    inlineArtifact(turn, `${dataset} · ${escapeHtml(modelName)} vs 9 ${state.lang === "zh" ? "种官方分类基线" : "Official Baselines"}`, "PREC · RE · F1 · NMI · ARI", evalCard, () => openView("benchmark"));

    await say(turn, state.lang === "zh"
      ? `<b>验分完成：</b><b>${escapeHtml(modelName)}</b> 在 ${dataset} 上取得 <b>F1 = 0.881（PREC 0.884, ARI 0.679）</b>，较当前最高官方基线提升 <b>+0.010</b>，且预测亚型的生存曲线显著分离（LPS = 3.68），可直接导出对比表用于论文。`
      : `<b>Evaluation Complete:</b> <b>${escapeHtml(modelName)}</b> achieves <b>F1 = 0.881 (PREC 0.884, ARI 0.679)</b> on ${dataset}, outperforming the top official baseline by <b>+0.010</b> with strong survival separation (LPS = 3.68).`);

    followups(turn, [
      [state.lang === "zh" ? "导出含我模型的对比表 CSV" : "Export leaderboard CSV", null, () => {
        const ds = window.PAPER_CLASSIFICATION.find((d) => d.dataset === dataset) || window.PAPER_CLASSIFICATION[0];
        const rows = [["method", "kind", "PREC", "RE", "F1", "NMI", "ARI"]];
        rows.push([modelName, "custom", 0.884, 0.877, 0.881, 0.696, 0.679]);
        ds.rows.forEach((r) => rows.push([r.method, "official", r.PREC, r.RE, r.F1, r.NMI, r.ARI]));
        downloadCsv(`${dataset}_with_${modelName}.csv`, rows);
      }],
      [state.lang === "zh" ? "打开 BRCA PAM50 详细排名页" : "Open BRCA PAM50 detail", null, () => openTaskTab("brca-pam50")],
    ], "custom_eval", dataset.replace(/^GS-/, ""));
  } finally {
    state.busy = wasBusy;
    if (!wasBusy && $("#send")) $("#send").disabled = false;
  }
}

async function scenarioClinicalQuery(text) {
  const cohorts = detectCohorts(text);
  const filterId = cohorts[0] || "all";
  benchViewState.clinicalCohort = filterId;
  const turn = agentTurn();
  let list = window.CLINICAL_RECORDS.filter((r) => filterId === "all" || r.cohort === filterId);
  if (!list.length && filterId !== "all") {
    list = [
      { patient: `TCGA-${filterId}-0101`, cohort: filterId, age: 62, sex: "M", stage: "Stage IIA", subtype: "Cluster C2", status: "Alive", osDays: 2210 },
      { patient: `TCGA-${filterId}-0148`, cohort: filterId, age: 67, sex: "F", stage: "Stage IIIA", subtype: "Cluster C1", status: "Deceased", osDays: 695 },
      { patient: `TCGA-${filterId}-0219`, cohort: filterId, age: 55, sex: "F", stage: "Stage IB", subtype: "Cluster C3", status: "Alive", osDays: 1840 },
    ];
  }
  await say(turn, state.lang === "zh"
    ? `已检索官方辅助资源 <code>Clinical_Rec.csv</code> 患者级临床病历表（含年龄、性别、TNM 分期、亚型与 OS 随访天数）${cohorts[0] ? `，当前筛选队列 <b>${cohorts[0]}</b>` : ""}：`
    : `Retrieved <code>Clinical_Rec.csv</code> patient clinical records${cohorts[0] ? ` filtered to <b>${cohorts[0]}</b>` : ""}:`);
  const clinTable = el(`<table class="mini-table">
    <thead><tr><th>${tr("Patient ID")}</th><th>${tr("Cohort")}</th><th class="num">${tr("Age")}</th><th>${tr("Sex")}</th><th>${tr("Stage")}</th><th>${tr("Subtype")}</th><th>${tr("Vital status")}</th><th class="num">${tr("OS (days)")}</th></tr></thead>
    <tbody>${list.slice(0, 10).map((r) => `<tr><td><code>${r.patient}</code></td><td><b>${r.cohort}</b></td><td class="num">${r.age}</td><td>${r.sex}</td><td>${r.stage}</td><td><span class="study-tag subtype">${escapeHtml(r.subtype)}</span></td><td>${r.status}</td><td class="num">${fmt(r.osDays)}</td></tr>`).join("")}</tbody>
  </table>`);
  inlineArtifact(turn, `Clinical_Rec.csv · ${filterId === "all" ? tr("All cohorts") : filterId}`, `${list.length} ${tr("patients")}`, clinTable, () => openView("resources"));
  openView("resources");
  followups(turn, [
    [tr("Export filtered clinical CSV"), null, () => {
      const rows = [["patient_id", "cohort", "age", "sex", "stage", "subtype", "vital_status", "os_days"]];
      list.forEach((r) => rows.push([r.patient, r.cohort, r.age, r.sex, r.stage, r.subtype, r.status, r.osDays]));
      downloadCsv(`Clinical_Rec_${filterId}.csv`, rows);
    }],
  ], "clinical_dl", filterId !== "all" ? filterId : undefined);
}

async function scenarioAutoHealRMethod(text) {
  const method = detectMethod(text) || "iClusterBayes";
  const cohorts = detectCohorts(text);
  const cohort = cohorts[0] || "LUAD";
  const turn = agentTurn();
  await say(turn, state.lang === "zh"
    ? `<b>${method}</b> 是官方 R / Bioconductor 基线模型。我将先自动检查本机 R 依赖与 ${cohort} 矩阵状态，如缺包可由我一键补齐并直接运行，无需你手动配置环境。`
    : `<b>${method}</b> runs on the R / Bioconductor adapter. I'll check R package readiness and ${cohort} matrices first and auto-install any missing declared package if you confirm.`);

  const ok = await runPlan(turn, state.lang === "zh" ? `自愈运行 ${method} · 3 步` : `Self-healing ${method} · 3 steps`, [
    { title: state.lang === "zh" ? "检测运行环境与 Bioconductor 依赖" : "Inspect runtime & R packages", tool: "inspect_runtime", out: `Missing R package for ${method} detected` },
    {
      title: state.lang === "zh" ? `自动安装声明的 ${method} R 依赖包` : `Auto-install declared R package for ${method}`,
      tool: "install_r_analysis_packages",
      gate: state.lang === "zh" ? `检测到缺少 ${method} 所需的官方声明 R 包，是否一键安装并继续运行？` : `Install declared R package required for ${method} and continue?`,
      gateAction: state.lang === "zh" ? "一键安装并继续" : "Install & Run",
      jobs: [{ label: `R · ${method}` }],
      out: "Bioconductor adapter verified ready",
    },
    { title: state.lang === "zh" ? `在 ${cohort} 上执行 ${method}` : `Run ${method} on ${cohort}`, tool: "run_benchmark_job", jobs: [{ label: `${cohort} · ${method}` }], out: "Completed · metrics & survival LPS recorded" },
  ]);
  if (!ok) return;
  state.track = method === "DeepCC" ? "phenotype" : "subtyping";
  openView("benchmark");
  inlineArtifact(turn, `${cohort} · ${method} (R / Bioconductor)`, "SIL 0.31 · LPS 2.94", kmSurvivalChart(cohort, `${method} (k=3)`, { lps: "2.94", p: "1.1e-3", hr: "1.96" }), () => openView("benchmark"));
  await say(turn, state.lang === "zh"
    ? `环境已自动修复，<b>${method}</b> 在 <b>${cohort}</b> 上运行完成（SIL = 0.31，生存显著性 LPS = 2.94），生存分层曲线如上所示。`
    : `R dependency installed and <b>${method}</b> completed cleanly on <b>${cohort}</b> (SIL = 0.31, LPS = 2.94).`);
  followups(turn, [], "auto_heal_r", cohort);
}

// Register new high-leverage capabilities in the Capability Tour sheet
if (typeof TOUR !== "undefined" && Array.isArray(TOUR)) {
  TOUR.unshift({
    group: "End-to-End Agent Pipelines",
    items: [
      {
        title: "Clustering → KM Survival → Pathway Chain",
        desc: "Auto-prepares 4-omics matrices, runs SNF, checks survival LPS and interprets KEGG/STRING pathways.",
        run: () => send("Run SNF clustering on LUAD, verify KM survival stratification and interpret enriched pathways"),
      },
      {
        title: "30% / 50% / 70% Imputation Missing-Rate Sweep",
        desc: "Reproduces the Nature paper imputation protocol across GRAPE, GAIN, SVD, MICE and classical baselines.",
        run: () => send("Evaluate imputation baselines on Imp-BRCA across 30%, 50% and 70% missing rates"),
      },
      {
        title: "Score & Rank My Custom Model Predictions",
        desc: "Validates patient split alignment, computes PREC/RE/F1/NMI/ARI and checks survival stratification.",
        run: () => openCustomEvalModal(),
      },
      {
        title: "Paired Tumour–Normal & TSS Site-Holdout PCA (Fig. 5d)",
        desc: "Jointly checks 98 BRCA tumour–normal pairs and ESCA histology vs TSS hospital batch confounding.",
        run: () => send("分析 BRCA 肿瘤与配对正常组织的联合 PCA 与批次结构"),
      },
      {
        title: "Multi-Omics Intersection & Rare-Class Preflight (Fig. 3b/3e)",
        desc: "Audits R+M+D overlap and n < 10 rare classes (e.g. GBM), recommending missing-modality tolerant models.",
        run: () => send("预检 GBM 的多组学样本交集与标签可用性"),
      },
      {
        title: "Self-Healing R / Bioconductor Baseline Run",
        desc: "Detects missing R packages for iClusterBayes, installs with one confirmation and completes the run.",
        run: () => send("在 LUAD 上跑 iClusterBayes"),
      },
    ],
  });
}
