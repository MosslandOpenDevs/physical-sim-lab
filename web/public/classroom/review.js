import {inspectSubmission,controller,numericGrid,maxFile} from "./lesson.js";
import {Solver,Sweep} from "../robots/landing-grid/pool.js";
import {el,part,ms,condition,link,text} from "./ui.js";

export function reviewer(reference,bytes){
  let id=0,checking=null;
  const target=el("reviews");
  function record(result,n){
    const {data,frozen}=result;
    const card=part("article");
    const {setting:v,scores}=data;
    const stats=scores.stats[1];
    const title=part("h3","#"+n+"  ·  C   Kp "+v.gain);
    const status=part("p",frozen?"Matches the frozen example.":"Consistent worksheet. Physics not yet checked.");
    const info=part("p");
    info.append(part("span","Passed"),"  ",stats.passes+" / 780"," · P90  "+ms(stats.p90Ms));
    const byTime=part("p",ms(v.deadline)+"  ·  A "+scores.valid[0]+"  /  C "+scores.valid[1]);
    const tag=part("p",condition(v)+"  ·  "+ms(v.ms));
    const a=part("a","Open the full 3D analysis ↗");
    a.href=link(data.evidence.replay);a.dataset.reports="";a.target="_blank";a.rel="noopener";
    const rule=part("p");
    const fields=[...el("criterion").options].find(o=>o.value===v.criterion);
    const reason=[...el("limit").options].find(o=>o.value===data.answers.limit);
    const winner={A:"A leads",C:"C leads",tie:"Tied",none:"No eligible trials"};
    const prediction={A:"A settles first",B:"B settles first",tie:"Both settle at the same time"};
    rule.append(part("b",fields.dataset.source)," · ",part("span",winner[scores.leaders[v.criterion]]),
      part("br"),part("span",reason.dataset.source));
    const guess=part("p");
    guess.append(part("span","My prediction")," · ",part("span",prediction[data.answers.prediction]));
    card.append(title,status,info,byTime,guess,rule,tag,a);
    if(bytes){
      const controls=part("div",undefined,"options");
      const rerun=part("button","Recompute 780");rerun.className="check-worksheet";
      const abort=part("button","Stop check");abort.hidden=true;
      controls.append(rerun,abort);
      const sweep=new Sweep(()=>new Solver(bytes));
      rerun.onclick=async()=>{
        if(checking)return;
        const token=id;
        checking=sweep;abort.hidden=false;
        for(const button of target.querySelectorAll(".check-worksheet"))button.disabled=true;
        try{
          const ok=await sweep.run(controller(v.gain),true,()=>status.textContent=sweep.rows.size+" / 780",2);
          if(token!==id)return;
          if(ok&&numericGrid(sweep.rows)===data.results){
            status.textContent="All 780 simulated rows match.";card.dataset.verified="true";
          }else if(ok){
            status.textContent="Simulation and worksheet differ.";card.dataset.verified="false";
          }else status.textContent="Check stopped.";
        }catch{if(id===token)status.textContent="Physics check unavailable.";}
        finally{
          sweep.clear();
          if(id===token){
            checking=null;abort.hidden=true;
            for(const button of target.querySelectorAll(".check-worksheet"))button.disabled=false;
          }
        }
      };
      abort.onclick=()=>sweep.cancel();
      card.append(controls);
    }
    target.append(card);
  }
  el("papers").onchange=async e=>{
    const token=++id;
    checking?.cancel();checking=null;
    const files=[...e.target.files];e.target.value="";
    target.replaceChildren();text("review-note","");
    if(files.length>12){text("review-note","Select at most twelve worksheets.");return;}
    const results=await Promise.all(files.map(async f=>{
      try{
        if(f.size>maxFile)return null;
        return await inspectSubmission(new Uint8Array(await f.arrayBuffer()),reference);
      }catch{return null;}
    }));
    if(token!==id)return;
    for(const [i,result] of results.entries()){
      if(!result){
        const card=part("article");
        card.append(part("h3","#"+(i+1)),part("p","Rejected. Check the version, input values, score and hashes."));
        target.append(card);
      }else record(result,i+1);
    }
    text("review-note","Numbers follow file order. Only compare time counts at the same deadline.");
  };
}
