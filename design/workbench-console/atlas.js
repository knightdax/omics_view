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

function drawAtlas(canvas) {
  // One sector per cohort, sector angle proportional to its mock patient count.
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const size = 350, ratio = 2;
  canvas.width = canvas.height = size * ratio;
  ctx.scale(ratio, ratio);
  ctx.translate(size/2, size/2);
  const colors = ["#d9fa9e","#a6dba6","#8bd1c1","#72baad","#e5bc78","#96c2bb"];
  const arc = (radius, a, b, width, color) => {
    ctx.beginPath(); ctx.arc(0,0,radius,a,b); ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  };
  const tau = Math.PI*2;
  const total = window.COHORTS.reduce((sum,c)=>sum+c.samples,0);
  let angle=-Math.PI/2;
  const coords=[];
  for(const [i,c] of window.COHORTS.entries()){
    const end=angle+tau*c.samples/total, mid=(angle+end)/2;
    const col=colors[i%colors.length], gap=Math.min(.012,(end-angle)/5);
    arc(130,angle+gap,end-gap,8,col);
    arc(118,angle+gap,end-gap,6,i%3===0?"#e2b479":"#598e7e");
    const omics=c.omics.split(" ");
    window.OMICS.forEach((o,j)=>{ if(omics.includes(o.id))arc(107-j*3,angle+gap,end-gap,1.6,colors[j]); });
    const count=Math.max(2,Math.round((end-angle)*52));
    for(let n=0;n<count;n++){
      const a=angle+(n+.5)*(end-angle)/count;
      const h=4+10*Math.abs(Math.sin(i*17+n*.52));
      ctx.beginPath();ctx.moveTo(138*Math.cos(a),138*Math.sin(a));ctx.lineTo((138+h)*Math.cos(a),(138+h)*Math.sin(a));ctx.strokeStyle=col;ctx.lineWidth=1;ctx.stroke();
    }
    coords.push([Math.cos(mid)*88,Math.sin(mid)*88]);
    if(c.samples>=500 && i%2===0){
      ctx.save();ctx.rotate(mid);ctx.translate(156,0);if(Math.cos(mid)<0)ctx.rotate(Math.PI);
      ctx.fillStyle="#d4e8dc";ctx.font="8px monospace";ctx.textAlign="center";ctx.fillText(c.id,0,3);ctx.restore();
    }
    angle=end;
  }
  // Center linework is illustrative. Only the outer sector widths encode a count.
  ctx.globalAlpha=.26;
  coords.forEach(([x,y],i)=>{for(const shift of [4,9,14]){
    const [u,v]=coords[(i+shift)%coords.length];ctx.beginPath();ctx.moveTo(x,y);
    ctx.bezierCurveTo(x*.55,y*.2,u*.27,v*.55,u,v);ctx.strokeStyle=colors[i%colors.length];ctx.lineWidth=.8;ctx.stroke();
  }});
  ctx.globalAlpha=1;arc(90,0,tau,1,"#649888");
}

function atlasOverview(pane) {
  const hero=el(`<section class="atlas-hero"><div class="hero-copy"><small>MLOmics2 &nbsp;/&nbsp; ${tr("About this collection")}</small>
    <h1>${tr("Multi-omics atlas")}</h1><p>${tr("Explore cancer cohorts, molecular profiles and benchmark results in one workspace.")}</p>
    <div class="hero-actions"><button data-open="studies">${tr("Explore cohorts")} ↗</button><button data-open="query">${tr("Query a gene")} →</button></div></div>
    <figure><canvas aria-label="${tr("Cohort size by cancer")}" role="img"></canvas><figcaption>${tr("Cohort size by cancer")}</figcaption></figure></section>`);
  drawAtlas($("canvas",hero)); pane.prepend(hero);
  const workflow=el(`<section class="workflow-section"><h2>${tr("Research workflows")}</h2><div class="workflow-grid"></div></section>`);
  const cards=[["query","⌁","Feature explorer","Expression by sample"],["benchmark","▥","Benchmark lab","Methods and rankings"],["analysis","∿","Analysis studio","Differential to survival"]];
  for(const [id,icon,title,detail] of cards) $(".workflow-grid",workflow).append(el(`<button data-open="${id}"><i>${icon}</i><strong>${tr(title)}</strong><small>${tr(detail)}</small><b>↗</b></button>`));
  $(".kpis",pane).after(workflow);
  const alerts=el(`<section class="atlas-alerts"><b>${tr("Research alerts")}</b></section>`);
  for(const [id,title] of [["compare","Model score gap"],["diagnose","Review failed runs"],["ingest","Index missing cohorts"]]){
    const button=el(`<button>${tr(title)} ↗</button>`);
    button.onclick=()=>send("/"+id);alerts.append(button);
  }
  pane.append(alerts);
}

function atlasHome() {
  log.replaceChildren();
  const home=el(`<div class="home agent-welcome"><span class="helix-emblem" aria-hidden="true">✳</span><h2>${tr("Where shall we start?")}</h2><p>${tr("Describe a cohort, gene or task. I can open a view, set parameters and run it here.")}</p><h3>${tr("Suggested requests")}</h3></div>`);
  for(const [label,command] of [["Compare ESR1 and GREB1 in BRCA","/query BRCA ESR1 GREB1"],["Compare PAM50 with published scores","/compare"],["Prepare BRCA methylation files","/download BRCA Top Methyl"]]){
    const b=el(`<button class="prompt-card">${tr(label)}<b>↗</b></button>`);b.onclick=()=>send(command);home.append(b);
  }
  const guide=el(`<button class="text-link">${tr("Browse all commands")} →</button>`);guide.onclick=()=>send("/help");home.append(guide);
  log.append(home);
}

function showAgent(open){
  document.body.classList.toggle("agent-hidden",!open);
  $(".agent-toggle").setAttribute("aria-expanded",String(open));
}

document.addEventListener("DOMContentLoaded",()=>{
  showAgent(!matchMedia("(max-width: 900px)").matches);
  $(".agent-toggle").onclick=()=>{const open=document.body.classList.contains("agent-hidden");showAgent(open);if(open)input.focus();};
  $(".close-agent").onclick=()=>showAgent(false);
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
    return {node,name,field:node.matches('select,input:not([type="checkbox"])')};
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
