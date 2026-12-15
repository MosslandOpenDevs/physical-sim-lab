import {fixtureMap} from "./fixture-map.js";
import {collection,digest,parseSheet,verdict} from "./library.js";
import {matchKeys,matchFixtures,pairedCSV} from "./split.js";
import {displayLink,rowURL} from "./receipts.js";

const el=id=>document.getElementById(id);
const node=(tag,txt)=>Object.assign(document.createElement(tag),{textContent:txt});
const number=x=>x.toLocaleString("en-US");
const names={xy:"X and Y",clearance:"Add clearance",full:"Add time constant"};
const categories={cross:"Different splits",different:"Different physical settings",aligned:"Same settings and split",pairs:"All pairs"};
const keys=Object.keys(matchKeys);
const path="fixtures.csv";

async function fixtures(key){
  const source=collection(key);
  const [info,body]=await Promise.all([fetch(source.directory+"manifest.json"),fetch(source.base+path)]);
  if(!info.ok||!body.ok)throw Error("Missing fixture data");
  const file=(await info.json()).files.find(f=>f.path===path),bytes=await body.arrayBuffer();
  if(!file||file.bytes!==bytes.byteLength||file.sha256!==await digest(bytes))throw Error("Fixture hash mismatch");
  return parseSheet(new TextDecoder().decode(bytes),file).records;
}
export function overlap(url){
  let token=0,key,summary,subset,pos;
  const panel=el("overlap"),selected=el("overlap-selection");
  const chooser=el("overlap-keys");
  const scatter=fixtureMap(i=>{pos=i;update();});
  const mode=()=>summary.get(key);
  const items=()=>mode()[subset];
  function sync(){
    if(!panel.open)return;
    url.searchParams.set("join",key);url.searchParams.set("pairs",subset);
    url.searchParams.set("pair",items()[pos].a.row);
    url.hash="#overlap";
    history.replaceState(null,"",url);
  }
  function clear(){
    panel.open=false;panel.hidden=true;
    token++;summary=null;
    el("pair-view").hidden=true;
    for(const k of ["join","pairs","pair"])url.searchParams.delete(k);
    if(url.hash==="#overlap")url.hash="";
  }
  function update(){
    const {a,b,exact,same}=items()[pos];
    scatter(mode().pairs,items(),pos);
    el("pair-caption").textContent=number(pos+1)+" / "+number(items().length);
    el("pair-note").textContent=!same?
      "These positions cross a training–validation boundary. The socket conditions differ. Group by X and Y to test generalization to unseen locations.":
      !exact?"The offsets match, but another setting changes. Include clearance and the contact time constant when matching physical settings.":
      "The physical settings and split match. The two studies can still differ in how and when they measure contact.";
    const cards=el("pair-cards");cards.replaceChildren();
    for(const [name,r] of [["probe",a],["transfer",b]]){
      const card=node("div","");
      const source=collection(name);
      const link=node("a",source.title);
      link.href=displayLink(rowURL(source,path,r.row));
      link.dataset.reports="";
      const row=node("b","#"+r.row+" ↗");
      const title=node("div","");
      title.append(link,row);
      card.append(title);
      const stats=node("dl","");
      for(const [label,field] of [["Dataset split","split"],["Clearance per side · mm","clearanceMm"],
        ["Time constant · ms","timeMs"],["X · mm","dxMm"],["Y · mm","dyMm"],["Signal window","windowIndex"]]){
        const block=node("div","");
        if(a[field]!==b[field]&&field!=="windowIndex")block.className="diff";
        block.append(node("dt",label),node("dd",field==="split"?verdict(r):r[field]===""?"—":r[field]));
        stats.append(block);
      }
      card.append(stats);
      cards.append(card);
    }
    for(const id of ["pair-back","pair-forward"])el(id).disabled=items().length<2;
    sync();
  }
  function choose(next,restore=false){
    key=next;
    const s=mode();
    for(const btn of chooser.children)btn.setAttribute("aria-pressed",String(key===btn.dataset.key));
    for(const id of ["windows","unmatchedA","unmatchedB"])el("pair-"+id).textContent=number(s[id]);
    selected.replaceChildren();
    for(const [k,label] of Object.entries(categories)){
      const option=new Option(label,k);
      option.disabled=s[k].length===0;selected.add(option);
    }
    const wanted=restore&&url.searchParams.get("pairs");
    subset=Object.hasOwn(categories,wanted)&&s[wanted].length?wanted:s.cross.length?"cross":s.different.length?"different":"aligned";
    selected.value=subset;
    const pick=restore?+url.searchParams.get("pair"):0;
    pos=Math.max(0,items().findIndex(p=>p.a.row===pick));
    update();
  }
  async function inspect(){
    if(summary)return;
    const id=++token;
    el("pair-view").hidden=true;
    el("overlap-load").textContent="Checking both fixture tables…";
    if(!globalThis.crypto?.subtle){el("overlap-load").textContent="Use HTTPS or localhost to check file hashes.";return;}
    try{
      const [left,right]=await Promise.all(["probe","transfer"].map(fixtures));
      if(id!==token)return;
      summary=new Map(keys.map(k=>[k,matchFixtures(left,right,k)]));
      chooser.replaceChildren();
      for(const [k,s] of summary){
        const button=node("button","");
        button.dataset.key=k;
        button.append(node("b",names[k]));
        for(const [label,n] of [["Matched pairs",s.pairs.length],["Different physical settings",s.different.length],["Different splits",s.cross.length]]){
          const line=node("div","");
          line.append(node("span",label),node("strong",number(n)));
          button.append(line);
        }
        button.onclick=()=>choose(k);
        chooser.append(button);
      }
      const wanted=url.searchParams.get("join");
      choose(keys.includes(wanted)?wanted:"xy",true);
      el("pair-view").hidden=false;
      el("overlap-load").textContent="";
      if(panel.open&&url.hash==="#overlap")panel.scrollIntoView();
    }catch{
      if(id===token){summary=null;el("overlap-load").textContent="The two source tables could not be verified. Close and reopen to retry.";}
    }
  }
  selected.onchange=()=>{subset=selected.value;pos=0;update();};
  for(const [id,d] of [["pair-back",-1],["pair-forward",1]])el(id).onclick=()=>{
    pos=(pos+d+items().length)%items().length;update();
  };
  el("pair-csv").onclick=()=>{
    const a=node("a","");
    a.href=URL.createObjectURL(new Blob([pairedCSV(mode())],{type:"text/csv"}));
    a.download="fr3-probe-transfer-"+key+".csv";
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6000);
  };
  panel.ontoggle=()=>{
    if(panel.hidden)return;
    if(panel.open){
      if(summary)sync();else inspect();
    }else{
      token++;
      if(url.hash==="#overlap"){
        for(const k of ["join","pairs","pair"])url.searchParams.delete(k);
        url.hash="";
        history.replaceState(null,"",url);
      }
    }
  };
  return {clear,show(key){
    panel.hidden=!["probe","transfer"].includes(key);
    if(!panel.hidden&&url.hash==="#overlap")panel.open=true;
  }};
}
