const id=name=>document.getElementById(name);
const tag=(name,text)=>Object.assign(document.createElement(name),{textContent:text});
const format=value=>value.toLocaleString("en-US");
const titles={
  "study.csv":"Direct and search","feedback/continuous.csv":"Continuous withdrawal",
  "feedback/train.csv":"Teacher demonstrations","feedback/test.csv":"Nominal observations",
  "feedback/bias.csv":"Centroid bias +0.75 mm",
};
function title(item){
  if(item.group==="Weights")return "Flow network · seed "+item.seed;
  if(item.group==="Tilt")return "Wrist tilt · μ "+Number(item.path.match(/\d+/)[0])/100;
  if(item.group==="Seeds")return "Flow trials · seed "+item.path.match(/\d+/)[0];
  return titles[item.path];
}
function row(item){
  const line=tag("article","");
  const details=tag("details","");
  const summary=tag("summary",title(item));
  summary.append(tag("span",item.path));
  details.append(summary,tag("code","SHA-256   "+item.sha256));
  if(item.columns)details.append(tag("p",item.columns.join(" · ")));
  const info=tag("div","");
  info.append(tag("strong",item.rows?format(item.rows)+" rows":"Weights"),
    tag("span",(item.bytes/1024).toFixed(1)+" KiB"));
  const download=tag("a",item.rows?"CSV ↓":"JSON ↓");
  download.setAttribute("download",item.path.split("/").at(-1));
  download.setAttribute("aria-label","Download "+item.path);
  download.href="../"+item.path;
  line.append(details,info,download);
  return line;
}
try{
  const m=await (await fetch("manifest.json")).json();
  id("status").textContent=m.engine+" · "+m.duration+" s per trial · Simulated contact and control data";
  id("total").textContent=format(m.rows);
  id("tables").textContent=m.files.filter(r=>r.rows).length;
  id("models").textContent=m.files.filter(r=>r.seed).length;
  id("steps").textContent=m.stepSeconds*1000+" ms";
  id("hash").textContent=m.modelSha256;
  const groups=["All",...new Set(m.files.map(r=>r.group))];
  function select(group){
    const url=new URL(location.href);
    for(const button of id("filters").children)button.setAttribute("aria-pressed",button.dataset.key===group);
    id("files").replaceChildren(...m.files.filter(file=>group==="All"||file.group===group).map(row));
    if(group==="All")url.searchParams.delete("group");
    else url.searchParams.set("group",group);
    history.replaceState(null,"",url);
  }
  for(const group of groups){
    const filter=tag("button",group);
    filter.dataset.key=group;
    filter.onclick=()=>select(group);
    id("filters").append(filter);
  }
  const selected=new URL(location.href).searchParams.get("group");
  select(groups.includes(selected)?selected:"All");
}catch{
  id("status").textContent="Manifest unavailable. Use the ZIP link above for the offline copy.";
}
