import {asset} from "../g1/assets.js";
import {key} from "./protocol.js";

const t=text=>window.MossI18n.t(text);
const $=id=>document.getElementById(id);
const element=(tag,value)=>{
  const node=document.createElement(tag);
  if(value!==undefined)node.textContent=value;
  return node;
};
const label=ms=>ms===null?t("No fall"):t("Fall")+" · "+(ms/1000).toFixed(3)+" s";
export async function loadChecks(meta,records){
  const json=async(file,expected)=>JSON.parse(new TextDecoder().decode(await asset("../balance/"+file,expected)));
  const data=await json("resolution.json");
  if(data.sha256!==meta.sha256||data.rows!==records.size||data.tables.length!==4||
    data.tables.some(table=>table.fallMs.length!==records.size))throw new Error("Stale native records");
  const feedback=await json("feedback.json",data.feedbackSha256);
  if(feedback.modelSha256!==meta.settings.modelSha256||feedback.trials!==129)throw new Error("Unexpected feedback test");
  const index=new Map([...records.keys()].map((k,i)=>[k,i]));
  return {data,feedback,index};
}

export function fillChecks({data,index,feedback},selected,records){
  const table=element("table");
  const header=table.createTHead().insertRow();
  const headings=[t("Physics step"),"A","B",t("Falls in 4,096"),t("Changed outcomes")];
  for(const s of headings)header.append(element("th",s));
  const body=table.createTBody();
  const count=Array.from(records.values()).filter(r=>r.fallTime!==null).length;
  for(const source of [null,...data.tables]){
    const tr=body.insertRow();
    const title=element("th");
    if(source){
      const link=element("a",t("Native")+" · "+source.us/1000+" ms ↓");
      link.href=source.file;link.download="";
      title.append(link);
    }else title.textContent=t("Browser sweep")+" · 2 ms";
    tr.append(title);
    for(const row of selected){
      const value=source?source.fallMs[index.get(key(row))]:row.fallTime===null?null:Math.round(1000*row.fallTime);
      const cell=tr.insertCell();
      cell.dataset.fall=String(value!==null);
      cell.textContent=label(value);
    }
    tr.insertCell().textContent=source?source.falls:count;
    tr.insertCell().textContent=source?source.vsPrevious.changed:"—";
  }
  $("resolution").replaceChildren(table);
  $("resolution-note").textContent=t("The last column counts fall decisions that differ from the row above. Times are measured from the start of the simulation. Select a native step to download its CSV.");
  const title=element("h3",t("Why replaying torques can fail"));
  const paragraph=element("p",t("We repeated 128 pushes and one walk without a push in native MuJoCo. Replaying motor torques led to 129 falls. Recomputing torques from joint feedback restored all 129 fall decisions. Some positions still diverged."));
  const grid=element("div");
  grid.className="matrix";
  const matrix=element("table");
  const head=matrix.createTHead().insertRow();
  for(const s of ["Control input","Falls","Matching outcomes","Within 1 mm throughout"])head.append(element("th",t(s)));
  const results=matrix.createTBody();
  for(const [name,label] of [["torque","Recorded torques"],["target","Recorded targets + PD"],["policy","Walking policy + PD"]]){
    const row=results.insertRow();
    const f=feedback[name];
    row.append(element("th",t(label)));
    for(const n of [f.falls,f.agreeOnFall,f.within1mm])row.insertCell().textContent=n+" / "+feedback.trials;
  }
  grid.append(matrix);
  const note=element("p",t("The original 129 walks included 10 falls. The last column compares the 3D pelvis positions with the browser run at every 2 ms sample."));
  note.className="hint";
  const link=element("a",t("Feedback results · JSON ↓"));
  link.href="feedback.json";link.download="";
  const demo=element("a",t("Replay the no-push walk in 3D →"));
  demo.href="feedback/";
  const links=element("div");
  links.className="actions links";
  links.append(demo,link);
  $("feedback").replaceChildren(title,paragraph,grid,note,links);
}
