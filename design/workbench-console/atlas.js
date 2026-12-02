// The atlas shell shares the original workbench's cohort, task and job state.
Object.assign(window.ZH, {
  "Demo data":"模拟数据", "Research assistant":"科研助手", "Command guide":"操作指南",
  "Research workspace":"科研工作台", "Multi-omics atlas":"多组学研究图谱",
  "Explore cancer cohorts, molecular profiles and benchmark results in one workspace.":"探索癌症队列、分子特征与模型评测结果。",
  "Explore cohorts":"浏览队列", "Query a gene":"查询基因",
  "Research workflows":"研究流程", "Feature explorer":"基因表达查询", "Benchmark lab":"模型评测", "Analysis studio":"下游分析",
  "Expression by sample":"逐样本表达与相关性", "Methods and rankings":"基线方法与排名", "Differential to survival":"差异、富集与生存分析",
  "Where shall we start?":"想研究什么？", "Describe a cohort, gene or task. I can open a view, set parameters and run it here.":"告诉我队列、基因或任务，我可以打开页面、设置参数并运行模拟实验。",
  "Suggested requests":"试试这些指令", "Compare ESR1 and GREB1 in BRCA":"查询 BRCA 中 ESR1 与 GREB1 的相关性",
  "Compare PAM50 with published scores":"对照 PAM50 的发表分数", "Prepare BRCA methylation files":"准备 BRCA 甲基化下载清单",
  "Browse all commands":"查看全部操作", "Cohort size by cancer":"各癌种队列样本量", "Research alerts":"研究提醒",
  "Model score gap":"模型得分差异","Review failed runs":"检查失败运行","Index missing cohorts":"索引缺失队列",
  "Ask Helix…":"给 Helix 发指令…","Switch view":"切换页面","Available actions":"当前可用操作",
  "Open a page or use /actions for its controls.":"可直接说“打开下载”，或输入 /actions 查看当前页面的操作。",
  "No matching control. Use /actions to see the available names.":"未找到对应控件。输入 /actions 可查看当前页面的操作名称。",
  "Completed":"操作完成","Example":"示例","Guide":"指南","Field":"字段","Action":"操作",
  "Type /set field = value or /click action.":"输入 /set 字段 = 值 或 /click 操作名。",
  "About this collection":"数据集概览","Assistant commands":"助手指令"
});

Object.assign(window.ZH, {
  "Browse data": "数据浏览", "Cohort details": "队列详情", "Helix console": "Helix 控制台",
  "Cancer cohort directory":"癌症队列目录", "{n} cohorts":"{n} 个队列", "{n} tumour patients":"{n} 名肿瘤患者", "Patient count":"患者数", "Collection statistics":"集合统计", "Dataset":"数据集",
  "Cohort directory":"队列目录", "Filter cohorts":"筛选队列", "Clear filters":"重置筛选",
  "Index status":"本地索引", "Any status":"全部状态", "Locally indexed":"已建立索引", "Not indexed":"尚未索引",
  "Molecular data":"分子数据类型", "Search codes or cancer names":"搜索队列编号或癌种名称",
  "{n} matching cohorts":"匹配 {n} 个队列", "Patients, highest first":"患者数从多到少", "Cohort code, A–Z":"队列编号 A–Z",
  "Order by":"排序", "Cohort code":"队列编号", "Cancer type":"癌种名称", "Actions":"操作",
  "Previous page":"上一页", "Next page":"下一页", "{from}–{to} of {n}":"第 {from}–{to} 条，共 {n} 条",
  "No cohorts match these filters.":"没有符合条件的队列。", "Coverage key":"矩阵图例",
  "Largest cohorts":"患者数最多的队列", "Command examples":"指令示例", "Data availability":"数据覆盖",
  "Study groups":"研究分组", "Any group":"全部分组", "Research workflows":"研究工具",
  "Query":"基因查询", "Benchmark":"基准评测", "Runs":"运行记录", "Analysis":"分析工具"
});
const cohortGroups = [
  ["Phenotype + subtyping", new Set("BRCA ESCA LGG BLCA COAD CESC GBM HNSC KIRC KIRP LIHC LUAD LUSC OV PAAD PCPG PRAD READ SARC SKCM STAD TGCT THCA THYM UCEC UCS".split(" "))],
  ["Survival-heavy", new Set(["ACC","KICH","MESO","UVM"])],
  ["Sparse / special", new Set(["CHOL","DLBC","LAML"])]
];
const directory = { text:"", index:"all", group:"all", omics:new Set(), order:"size", page:0, section:"catalog" };

function catalogMatches() {
  const query = directory.text.trim().toLowerCase();
  const group = cohortGroups.find(([label]) => label === directory.group);
  return window.COHORTS.filter(c => {
    const matchesName = [c.id, c.name, window.ZH[c.name]].filter(Boolean).some(name => name.toLowerCase().includes(query));
    const indexed = c.indexed.length > 0;
    return matchesName && (directory.index === "all" || indexed === (directory.index === "indexed"))
      && (!group || group[1].has(c.id)) && [...directory.omics].every(id => c.omics.split(" ").includes(id));
  }).sort((a,b) => (directory.order === "size" ? b.samples - a.samples : 0) || a.id.localeCompare(b.id));
}

function renderDirectory(container) {
  const rail = el(`<aside class="catalog-filters">
    <header><h2>${tr("Filter cohorts")}</h2><button type="button" class="facet-toggle" aria-expanded="false">${tr("Filter cohorts")} ▾</button><button class="quiet-link" data-reset>${tr("Clear filters")}</button></header>
    <fieldset class="index-filter"><legend>${tr("Index status")}</legend></fieldset>
    <fieldset class="omics-filter"><legend>${tr("Molecular data")}</legend></fieldset>
    <label class="group-filter">${tr("Study groups")}<select></select></label>
  </aside>`);
  const list = el(`<section class="catalog-results">
    <div class="catalog-toolbar"><input type="search" id="cohort-search" aria-label="${tr("Search codes or cancer names")}" placeholder="${tr("Search codes or cancer names")}"><select id="cohort-sort" aria-label="${tr("Order by")}"><option value="size">${tr("Patients, highest first")}</option><option value="code">${tr("Cohort code, A–Z")}</option></select></div>
    <div class="result-meta"><strong aria-live="polite"></strong><div class="legend"><span><i class="sq on"></i>${tr("Indexed")}</span><span><i class="sq"></i>${tr("Published")}</span><span><i class="sq na"></i>${tr("Not available")}</span></div></div>
    <div class="table-scroll"><table class="cov"><thead><tr><th>${tr("Cohort code")}</th><th>${tr("Cancer type")}</th><th>${tr("Patient count")}</th>${window.VIEWS.map(v=>`<th class="view">${v}</th>`).join("")}<th class="right">${tr("Runs")}</th><th>${tr("Actions")}</th></tr></thead><tbody></tbody></table></div>
    <div class="catalog-pager"><span></span><button data-page="-1">${tr("Previous page")}</button><button data-page="1">${tr("Next page")}</button></div>
    <div class="coverage-key"><b>${tr("Coverage key")}</b> ${window.OMICS.map((o,i)=>`<span>${i+1} &nbsp;${tr(o.label)}</span>`).join("")}</div>
  </section>`);
  container.append(rail,list);
  $(".facet-toggle",rail).onclick = event => {
    const open = rail.classList.toggle("expanded");
    event.currentTarget.setAttribute("aria-expanded", String(open));
  };
  const search = $("#cohort-search",list), sort = $("#cohort-sort",list), group = $("select",rail);
  const refresh = () => {
    const matches=catalogMatches(), perPage=10;
    directory.page=Math.max(0,Math.min(directory.page,Math.ceil(matches.length/perPage)-1));
    const from=directory.page*perPage,to=Math.min(from+perPage,matches.length);
    const body=$("tbody",list);
    body.replaceChildren(...matches.slice(from,to).map(coverageRow));
    if (!matches.length) body.append(el(`<tr><td colspan="9" class="empty-result">${tr("No cohorts match these filters.")}</td></tr>`));
    $(".result-meta strong",list).textContent=tr("{n} matching cohorts",{n:matches.length});
    $(".catalog-pager span",list).textContent=tr("{from}–{to} of {n}",{from:matches.length?from+1:0,to,n:matches.length});
    $('[data-page="-1"]',list).disabled=from===0;
    $('[data-page="1"]',list).disabled=to===matches.length;
  };
  const refilter = () => {directory.page=0;refresh();};
  const option = (parent,type,id,title,count,checked,onChange) => {
    const row=el(`<label class="facet-option"><input type="${type}" aria-label="${tr(title)}"><span>${tr(title)}</span><small>${count}</small></label>`);
    const input=$("input",row);input.checked=checked;input.value=id;
    if(type==="radio") input.name="index-status";
    input.onchange=()=>{onChange(input.checked);refilter();};parent.append(row);
  };
  const indexed=window.COHORTS.filter(c=>c.indexed.length).length;
  for(const [id,label,count] of [["all","Any status",window.COHORTS.length],["indexed","Locally indexed",indexed],["missing","Not indexed",window.COHORTS.length-indexed]]){
    option($(".index-filter",rail),"radio",id,label,count,directory.index===id,()=>{directory.index=id;});
  }
  for(const o of window.OMICS){
    option($(".omics-filter",rail),"checkbox",o.id,o.label,window.COHORTS.filter(c=>c.omics.split(" ").includes(o.id)).length,directory.omics.has(o.id),checked=>{if(checked)directory.omics.add(o.id);else directory.omics.delete(o.id);});
  }
  group.add(new Option(tr("Any group"),"all"));
  cohortGroups.forEach(([label])=>group.add(new Option(tr(label),label)));
  group.value=directory.group;group.onchange=()=>{directory.group=group.value;refilter();};
  search.value=directory.text;search.oninput=()=>{directory.text=search.value;refilter();};
  sort.value=directory.order;sort.onchange=()=>{directory.order=sort.value;refilter();};
  $("[data-reset]",rail).onclick=()=>{
    Object.assign(directory,{text:"",index:"all",group:"all",order:"size",page:0});directory.omics.clear();
    container.replaceChildren();renderDirectory(container);
  };
  for(const button of list.querySelectorAll("[data-page]")) button.onclick=()=>{directory.page+=Number(button.dataset.page);refresh();};
  refresh();
}

function atlasOverview(pane) {
  const statistics=[...pane.children];
  const recent=statistics.pop();
  const header=el(`<header class="catalog-title"><div><h1>${tr("Cancer cohort directory")}</h1>
    <p>MLOmics2 <span> / </span> ${tr("{n} cohorts",{n:window.TOTALS.cancers})} <span>·</span> ${tr("{n} tumour patients",{n:fmt(window.TOTALS.tumourPatients)})}</p></div></header>`);
  const nav=el('<nav class="section-switch"></nav>');
  const content=el('<div class="catalog-content"></div>');
  const display=id=>{
    directory.section=id;
    for (const button of nav.children) button.setAttribute("aria-pressed",String(button.dataset.section===id));
    content.replaceChildren();content.classList.toggle("directory-grid",id==="catalog");
    if(id==="catalog") renderDirectory(content);
    else if(id==="stats") content.append(...statistics);
    else {
      content.append(recent);
      const alerts=el(`<div class="record-actions"></div>`);
      for(const [cmd,label] of [["compare","Model score gap"],["diagnose","Review failed runs"],["ingest","Index missing cohorts"]]){
        const button=el(`<button class="quiet-link">${tr(label)}</button>`);
        button.onclick=()=>send("/"+cmd);alerts.append(button);
      }
      content.append(alerts);
    }
  };
  for(const [id,title] of [["catalog","Cohort directory"],["stats","Collection statistics"],["activity","Recent runs"]]){
    const button=el(`<button data-section="${id}">${tr(title)}</button>`);button.onclick=()=>display(id);nav.append(button);
  }
  pane.replaceChildren(header,nav,content);display(directory.section);
}

function atlasHome() {
  const home=el(`<div class="home console-start"><h2>${tr("Command examples")}</h2></div>`);
  for(const [label,command] of [["Compare ESR1 and GREB1 in BRCA","/query BRCA ESR1 GREB1"],["Compare PAM50 with published scores","/compare"],["Prepare BRCA methylation files","/download BRCA Top Methyl"]]){
    const button=el(`<button class="prompt-card"><span>${tr(label)}</span><code>${command.split(" ")[0]}</code></button>`);
    button.onclick=()=>send(command);home.append(button);
  }
  const guide=el(`<button class="quiet-link">${tr("Browse all commands")}</button>`);guide.onclick=()=>send("/help");home.append(guide);
  log.replaceChildren(home);
}

function showAgent(open){
  document.body.classList.toggle("agent-hidden",!open);
  $(".agent-toggle").setAttribute("aria-expanded",String(open));
}

document.addEventListener("DOMContentLoaded",()=>{
  showAgent(false);
  $(".agent-toggle").onclick=()=>{const open=document.body.classList.contains("agent-hidden");showAgent(open);if(open)input.focus();};
  $(".close-agent").onclick=()=>{ showAgent(false); $(".agent-toggle").focus(); };
  $(".session-picker").addEventListener("click",e=>{if(e.target.closest("[data-session]"))$(".session-picker").open=false;});
});

const atlasPages = {
  overview:["overview","workbench","总览","概览","工作台","首页"],
  studies:["cohorts","studies","队列","队列目录"], query:["query","基因查询","查询"],
  benchmark:["benchmark","基准评测","模型评测","评测"],analysis:["analysis","分析","下游分析"],
  runs:["runs","运行记录","任务列表"],downloads:["downloads","下载","下载中心"],resources:["resources","资源","参考资源"]
};
const guideCommands=["/open studies","/query BRCA ESR1 GREB1","/run BRCA PAM50 XGBoost epochs=80 seed=42","/analyze ESCA 分组热图 TP53","/track phenotype","/track subtyping","/track time-to-event","/track reconstruction","/task BRCA PAM50","/compare","/volcano","/go","/download BRCA Top Methyl","/batch","/ingest","/jobs","/diagnose","/archive","/mapping TP53","/labels","/coverage","/actions"];
function replyPlain(message) {
  const turn=agentTurn();const p=document.createElement("p");p.textContent=message;turn.append(p);scrollDown();
}
function controlList(){
  const nodes=document.querySelectorAll('#pane button,#pane input,#pane select,#pane form.finder input,#pane tr.clickable,#tabs .tab,.turn.agent:last-of-type .followups button');
  return [...nodes].filter(node=>!node.disabled && node.getClientRects().length).map(node=>{
    const label=node.closest("label")?.firstChild?.textContent.trim();
    const name=node.getAttribute("aria-label") || label || node.placeholder || node.textContent.trim().replace(/\s+/g," ") || node.id;
    return {node,name,field:node.matches('select,input:not([type="checkbox"]):not([type="radio"])')};
  });
}
function listCommands(commands){
  const turn=agentTurn();const wrap=el('<div class="guide-actions"></div>');
  for(const command of commands){
    const b=document.createElement("button");b.className="prompt-card";b.textContent=command;
    b.onclick=()=>{input.value=command;input.focus();};wrap.append(b);
  }
  turn.append(wrap);scrollDown();
}
function atlasControl(text) {
  const raw=text.trim(), low=raw.toLowerCase();
  const open=raw.match(/^(?:\/open\s+|打开\s*|进入\s*|切换到\s*|open\s+)(.+)$/i);
  const set=raw.match(/^(?:\/set\s+|设置\s*|把\s*)(.+?)\s*(?:=|设为|设置为)\s*(.+)$/i);
  const click=raw.match(/^(?:\/click\s+|点击\s*|点按\s*)(.+)$/i);
  const mode=raw.match(/^(?:\/mode\s+)?(ask|auto|先确认|自动执行)$/i);
  const page=open && Object.keys(atlasPages).find(id=>atlasPages[id].includes(open[1].trim().toLowerCase()));
  const cohort=raw.match(/^(?:\/cohort\s+|切换队列\s*|选择队列\s*)([a-z]+)$/i);
  if(pendingGate && /^(?:确认|继续|同意|执行|取消|跳过|confirm|continue|cancel|skip|yes|no|\/confirm|\/cancel)$/i.test(raw)){
    pendingGate(!/^(?:取消|跳过|cancel|skip|no|\/cancel)$/i.test(raw));return true;
  }
  if(state.busy)return false;
  let action;
  const session=raw.match(/^(?:\/session\s+|打开会话\s*)(new|pam50|esca|pfi|新会话)$/i);
  const taskName=raw.match(/^(?:\/task\s+|打开任务卡\s*)(.+)$/i);
  const task=taskName && Object.values(window.TASK_INDEX).find(t=>[t.name,t.id].some(n=>n.toLowerCase()===taskName[1].trim().toLowerCase()));
  if(session)action=()=>document.querySelector('[data-session="'+(session[1]==="新会话"?"new":session[1].toLowerCase())+'"]').click();
  else if(task)action=()=>{openTaskTab(task.id);replyPlain(task.name);};
  else if(page) action=()=>{openView(page);replyPlain(tr(VIEWS[page][0]));};
  else if(cohort && window.COHORT_BY_ID[cohort[1].toUpperCase()]) action=()=>{selectCohort(cohort[1].toUpperCase());openView("studies");replyPlain(state.selected);};
  else if(mode)action=()=>{const value=/ask|先确认/i.test(mode[1])?"ask":"auto";document.querySelector('[data-mode="'+value+'"]').click();replyPlain(tr(value==="ask"?"Ask first":"Run plan"));};
  else if(/^(\/help|帮助|指令指南|全部操作|help)$/i.test(low)) action=()=>listCommands([...guideCommands,"/cohort ESCA","/session new","/session pam50","/session esca","/session pfi","/mode ask","/confirm","/cancel",...Object.keys(atlasPages).filter(id=>id!=="studies").map(id=>"/open "+id)]);
  else if(/^(\/actions|当前操作|当前可用操作)$/i.test(low))action=()=>{
    const items=controlList();replyPlain(tr("Type /set field = value or /click action."));
    listCommands([...new Set(items.map(x=>x.field?"/set "+x.name+" = ":"/click "+x.name))]);
  };
  else if(click||set)action=()=>{
    const target=(click||set)[1].trim().toLowerCase();
    const item=controlList().find(x=>x.field===Boolean(set) && [x.name,x.node.id].some(s=>s?.toLowerCase()===target));
    if(!item){replyPlain(tr("No matching control. Use /actions to see the available names."));return;}
    if(set){
      const value=set[2].trim();const node=item.node;
      if(node.tagName==="SELECT"){
        const option=[...node.options].find(o=>[o.text,o.value].some(s=>s.toLowerCase()===value.toLowerCase()));
        if(!option){replyPlain([...node.options].map(o=>o.value).join(" · "));return;}
        node.value=option.value;
      } else node.value=value;
      for(const evt of ["input","change"])node.dispatchEvent(new Event(evt,{bubbles:true}));
    } else item.node.click();
    replyPlain(item.name+" · "+tr("Completed"));
  };
  else if(/^(\/batch|开始批量下载|导出下载清单)$/i.test(low))action=()=>{openView("downloads");const b=$("#d-start");if(b.disabled)replyPlain(tr("Select visible"));else{b.click();replyPlain(tr("Start batch"));}};
  else if(/^(\/archive|归档失败记录|归档失败任务)$/i.test(low))action=()=>{archiveFailures();openView("runs");};
  else if(/^(?:导出|export )\s*(?:样本值|样本表|sample values)$/i.test(low))action=()=>{downloadSampleCsv(queryState);replyPlain(tr("Completed"));};
  else if(/^(?:导出对比表|export comparison)$/i.test(low))action=()=>{exportCompare();replyPlain(tr("Completed"));};
  if(!action)return false;
  if(log.querySelector(".home"))log.replaceChildren();
  if (!state.titleSource) {state.titleSource=raw; $("#thread-title").textContent=clip(raw);}
  const user=el('<div class="turn user"></div>');user.textContent=raw;log.append(user);
  action();scrollDown();return true;
}
