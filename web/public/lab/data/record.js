import {basis} from "./basis.js";
import {trialLink,verdict,policy} from "./library.js";
import {displayLink,receipt,rowURL,downloadJSON} from "./receipts.js";
const el=k=>document.getElementById(k);
const tag=(name,text)=>Object.assign(document.createElement(name),{textContent:text});
const label=text=>{const span=tag("span",text);span.setAttribute("translate","no");return span;};

export function inspector(manifest){
  const aggregate=basis();
  let token=0,reference;
  function reset(){
    aggregate.clear();token++;reference=null;el("record").hidden=true;
    el("receipt").disabled=true;el("row-note").textContent="";
    el("number").setCustomValidity("");el("number").value="";
  }
  async function show(source,item,r){
    const job=++token;
    reference=null;
    aggregate.show(source,item,r,manifest());
    el("record").hidden=false;
    el("number").value=r.row;
    el("number").setCustomValidity("");
    el("row-note").textContent="";
    el("record-id").textContent=item.path+"  /  #"+r.row;
    const title=el("row-caption");title.replaceChildren();
    if(r.controller)title.append(tag("span",policy(r.controller,source))," · ");
    title.append(tag("span",verdict(r)));
    const anchor=el("row-play");
    const href=trialLink(source,item.path,r);
    anchor.hidden=!href;
    if(href)anchor.href=displayLink(href);
    el("row-origin").hidden=!r.origin;
    if(r.origin)el("row-origin").href=displayLink(rowURL(source,r.origin.path,r.origin.number));
    const data=el("raw-fields");data.replaceChildren();
    for(const [i,value] of r.line.split(",").entries()){
      const cell=tag("div","");
      const key=tag("dt",item.columns[i]),v=tag("dd",value===""?"—":value);
      cell.append(key,v);data.append(cell);
    }
    el("source-text").textContent=r.line;
    const identity=el("row-identity");
    identity.replaceChildren();
    if(r.id&&source.key==="shapes")identity.append(label(r.id));
    if(r.peakDeltaN!==undefined){
      identity.append(tag("span","Missed peak · N"),label(Number(r.peakDeltaN).toFixed(6)));
    }
    if(r.origin)identity.append(label(r.origin.path+"  /  #"+r.origin.number));
    el("row-file-hash").textContent=item.sha256;
    el("row-hash").textContent="—";
    el("receipt").disabled=true;
    el("copy-row").onclick=async()=>{
      try{
        await navigator.clipboard.writeText(displayLink(rowURL(source,item.path,r.row)));
        if(job===token)el("row-note").textContent="Row link copied.";
      }catch{
        if(job===token)el("row-note").textContent="Copy the updated URL from the address bar.";
      }
    };
    if(!globalThis.crypto?.subtle){
      el("row-note").textContent="Use HTTPS or localhost to check file hashes.";return;
    }
    try{
      const proof=await receipt(source,item,r);
      if(job!==token)return;
      el("row-hash").textContent=proof.lineSha256;
      reference=proof;
      el("receipt").disabled=false;
    }catch{
      if(job===token)el("row-note").textContent="The row could not be verified.";
    }
  }
  el("receipt").onclick=()=>{
    if(reference)downloadJSON(reference.collection+"-"+reference.table.split("/").pop().replace(".csv","")+"-"+reference.dataRow+".json",reference);
  };
  return {show,reset};
}
