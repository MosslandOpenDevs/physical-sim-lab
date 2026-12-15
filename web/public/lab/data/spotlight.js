import {collections,digest,metricLabels,policy} from "./library.js";
import {displayLink,rowURL} from "./receipts.js";
const el=id=>document.getElementById(id);
const tag=(name,text)=>Object.assign(document.createElement(name),{textContent:text});
const translate=text=>window.MossI18n?.t(text)??text;
export async function loadIndex(){
  // The table inspector can still be used with a site built before this index.
  try{
    const [index,hash]=await Promise.all([fetch("catalog.json"),fetch("catalog.sha256")]);
    if(!index.ok||!hash.ok)return null;
    const bytes=await index.arrayBuffer(),signature=(await hash.text()).split(" ")[0];
    if(globalThis.crypto?.subtle&&await digest(bytes)!==signature)return null;
    const catalog=JSON.parse(new TextDecoder().decode(bytes));
    if(catalog.schema!=="mossland-lab-library-v1"||
      !collections.every(c=>catalog.studies[c.key]?.key===c.key))return null;
    return catalog;
  }catch{return null;}
}

export function spotlight(source,manifest,meta){
  const {file,tableSha256,question,caption,rows,metric,unit}=meta.evidence;
  const entry=manifest.files.find(x=>x.path===file&&x.sha256===tableSha256);
  if(!entry||!entry.columns.includes(metric)||rows.length!==3)return;
  if(!rows.every(r=>Number.isSafeInteger(r.dataRow)&&r.dataRow>=1&&r.dataRow<=entry.rows&&r.value>=0))return;
  el("story-question").textContent=question;
  el("story-desc").textContent=caption;
  el("bar-metric").textContent=metricLabels[metric];
  const max=Math.max(...rows.map(r=>r.value));
  const chart=el("samples");chart.replaceChildren();
  for(const row of rows){
    const name=unit==="controller"?policy(row.label,source):unit==="draw"?"#"+row.label:
      unit==="mm"?row.label.toFixed(3)+" mm":row.label+" "+unit;
    const a=tag("a","");
    a.href=displayLink(rowURL(source,file,row.dataRow));
    a.dataset.reports="";
    a.dataset.row=row.dataRow;
    const bar=tag("i","");
    bar.setAttribute("aria-hidden","true");
    bar.style.setProperty("--portion",100*row.value/max+"%");
    const text=String(Number(row.value.toFixed(3)));
    a.append(tag("span",name),bar,tag("b",text),tag("small","#"+row.dataRow+" ↗"));
    a.title=translate("Source row")+" "+row.dataRow+" · "+file;
    chart.append(a);
  }
  el("analysis-unit").textContent=meta.observation;
  el("grouping").textContent=meta.split;
  el("caution").textContent=meta.limits;
  el("source-meta").href="metadata/"+source.key+".json";
  const license=new URL(meta.modelLicense.url);
  const marker="/physical-sim-lab/";
  if(license.origin!=="https://mosslandopendevs.github.io"||!license.pathname.startsWith(marker+"robots/"))return;
  el("terms").href="../../"+license.pathname.slice(marker.length);
  el("example").hidden=false;el("provenance").hidden=false;
}
