import {readTrials} from "../feedback/data.js";
import {aggregate,tilts} from "../stress/metrics.js";

export const replicas=[1731,17,37,79,101];
export const names=replicas.map(seed=>"Flow "+seed);
export const weightsFile=seed=>seed===1731?"feedback/weights.json":"seeds/flow-"+seed+".json";
export const resultsFile=seed=>"seeds/flow-"+seed+".csv";

export async function loadReplicas(original,baseWeights,read){
  const models=new Map([[names[0],baseWeights]]);
  const rows=original.filter(r=>r.controller==="Flow").map(r=>({...r,controller:names[0]}));
  const files=await Promise.all(replicas.slice(1).map(async seed=>{
    const [weights,trials]=await Promise.all([read(weightsFile(seed)),read(resultsFile(seed))]);
    return {weights:JSON.parse(weights),trials:readTrials(trials)};
  }));
  for(const [index,file] of files.entries()){
    const name=names[index+1];
    if(file.weights.seed!==replicas[index+1]||file.weights.trainSha256!==baseWeights.trainSha256){
      throw new Error("Incorrect training data for "+name);
    }
    models.set(name,file.weights);
    rows.push(...file.trials.map(r=>({...r,controller:name})));
  }
  return {models,rows};
}

// Group by explicit physical keys so seed and trial order cannot affect vote counts.
export function voteCounts(rows){
  const votes=new Map();
  for(const row of rows){
    const key=[row.friction,row.timeMs,row.tiltDeg,row.offset].join("/");
    if(!votes.has(key))votes.set(key,new Map());
    votes.get(key).set(row.controller,row.held);
  }
  const bins=Array(replicas.length+1).fill(0);
  for(const group of votes.values()){
    if(group.size!==replicas.length)throw new Error("Incomplete matched grid");
    bins[[...group.values()].filter(Boolean).length]++;
  }
  return bins;
}

export function replicationPanel(rows){
  const section=document.createElement("section");
  section.className="replication";
  const counts=voteCounts(rows);
  const mixed=counts.slice(1,-1).reduce((s,v)=>s+v,0);
  section.innerHTML=`<small>FIVE FITS &nbsp; / &nbsp; 2,130 MATCHED SETTINGS</small>
    <h2>How often does the training seed matter?</h2>
    <p>All five fits held in <b>${counts[5]}</b> settings. None held in <b>${counts[0]}</b>. Changing the seed changed the outcome in <b>${mixed}</b> settings. Each fit uses the same demonstrations and deterministic inference.</p>
    <div class="votes" aria-label="Number of settings by number of successful fits"></div>
    <div class="scroll"><table><caption>Held trials by wrist tilt, across all friction and contact settings</caption>
    <thead><tr><th>Seed</th>${tilts.map(t=>"<th>"+t+"°</th>").join("")}<th>Total held</th><th>Mean impulse</th><th>Download</th></tr></thead><tbody></tbody></table></div>`;
  for(const [index,count] of counts.entries()){
    const bar=document.createElement("div");
    bar.style.setProperty("--share",100*count/Math.max(...counts)+"%");
    bar.innerHTML="<b>"+count+"</b><span>"+index+" / 5 held</span>";
    section.querySelector(".votes").append(bar);
  }
  for(const [i,seed] of replicas.entries()){
    const trials=rows.filter(r=>r.controller===names[i]);
    const stats=aggregate(trials);
    const tr=document.createElement("tr");
    const byTilt=tilts.map(t=>aggregate(trials.filter(r=>r.tiltDeg===t)).held);
    tr.innerHTML=`<th scope="row">${seed}</th>${byTilt.map(n=>"<td>"+n+" / 426</td>").join("")}
      <td>${stats.held}</td><td>${stats.meanImpulse.toFixed(2)} N·s</td>
      <td><a href="${weightsFile(seed)}" download>Weights</a> · ${i===0?'<a href="#method">CSVs</a>':'<a href="'+resultsFile(seed)+'" download>CSV</a>'}</td>`;
    section.querySelector("tbody").append(tr);
  }
  return section;
}
