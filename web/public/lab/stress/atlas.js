import {loadReplicas,names,replicationPanel,resultsFile} from "../seeds/replication.js";
import {aggregate,offsets,tilts,frictionLevels} from "./metrics.js";
import {classify,readTrials} from "../feedback/data.js";
import {policies} from "../feedback/policy.js";

const id=name=>document.getElementById(name);
const repo="https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/";
const csv=mu=>"stress/sweep-"+Math.round(mu*100)+".csv";
const symbols=["×","A","B","+"];
const colors=["#516175","#72e1d0","#ffb878","#eaf4f7"];
const stateNames=["Neither held","Only A held","Only B held","Both held"];
const keys=["offset","tiltDeg","friction","timeMs"];
const format=(x,n=2)=>x.toFixed(n);
const select=(query,key,options,initial)=>query.has(key)&&options.includes(Number(query.get(key)))?Number(query.get(key)):initial;

export function setupAtlas(query,settings,refresh){
  const replication=query.get("replicas")==="1";
  const choices=replication?names:policies;
  let weights,rows,models,pairs=[];
  const state={
    offset:select(query,"offset",offsets,replication?3.25:6.85),
    tiltDeg:select(query,"tilt",tilts,replication?2:-4),
    friction:select(query,"mu",frictionLevels,replication?1:.5),
    timeMs:select(query,"tau",[15,25],replication?15:25),
  };
  const label=(a,b)=>a.controller+" vs "+b.controller;
  document.title="FR3 tilt and friction atlas · Mossland Lab";
  document.querySelector("h1").textContent="Tilt & friction atlas";
  id("note").textContent="Loading 6,390 simulated trials…";
  id("edge").textContent="Zero tilt";
  id("trade").textContent="Peak gap";
  id("retry").textContent="Find a split";
  id("atlas").textContent="Insertion microscope";
  id("atlas").href="./";
  const controls=document.createElement("div");
  controls.className="controls actions";
  const options=[offsets,tilts,frictionLevels,[15,25]];
  const labels=["Offset (mm)","Wrist tilt (°)","Friction μ","Time constant (ms)"];
  keys.forEach((key,i)=>{
    const field=document.createElement("label");
    field.textContent=labels[i]+" ";
    const menu=document.createElement("select");
    menu.id=key;
    menu.append(...options[i].map(v=>new Option(i===0?format(v):String(v),v)));
    menu.onchange=()=>{update({[key]:Number(menu.value)});refresh();};
    field.append(menu);
    controls.append(field);
  });
  const toggle=document.createElement("a");
  toggle.textContent=replication?"Compare policy types →":"Compare five training seeds →";
  toggle.href=replication?"?study=stress":"?study=stress&replicas=1";
  controls.append(toggle);
  id("compare").before(controls);
  const template=id("card").content;
  template.querySelector("label").remove();
  template.querySelector(".tau").remove();
  template.querySelector(".policy").replaceChildren(...choices.map(p=>new Option(p,p)));
  const decision=document.createElement("span");
  decision.className="decision";
  template.querySelector("header").append(decision);
  const outcome=document.createElement("p");
  outcome.className="hold";
  template.querySelector(".events").before(outcome);
  id("map").innerHTML=`<div class="title"><div><small>355 PAIRED CONDITIONS PER SLICE</small><h2>Where do the policies disagree?</h2></div>
    <select id="metric" aria-label="Atlas measure"><option value="held">Held for 0.20 s</option><option value="peakN">Peak load · B − A</option><option value="impulseNs">Normal impulse · B − A</option></select></div>
    <div id="totals"></div><div id="key" class="actions"></div><div class="scroll"><div id="matrix"></div>
    <div class="axis"><span>−6.85 mm</span><span>0</span><span>+6.85 mm</span></div></div>
    <p id="hint" aria-live="polite"></p>`;
  if(["peakN","impulseNs"].includes(query.get("metric")))id("metric").value=query.get("metric");
  id("metric").onchange=()=>{if(rows)render();};
  const download=id("export");
  id("method").innerHTML=`<h2>Change the approach, keep the weights</h2>
    <p>All three policies use a single load-triggered correction. Fixed shifts 3.5 mm. Affine and Flow predict the shift from contact centroid and load using the same frozen models as the <a href="?study=policy">policy test</a>.</p>
    <p>We rotate the commanded wrist around its nominal local Y axis while leaving the wrist path fixed. This changes the tip position. The sliding friction is set on both the plug and walls. The input offset refers to the wrist target. Only the simulator sees the tilt and friction settings.</p>
    <p>Final seating requires ≥24 mm depth and ≤2 mm lateral error at 4 s. Held means both limits are met at every 2 ms sample from 3.80 through 4.00 s. Normal impulse integrates the sum of normal loads over the entire run. No sensor bias or hardware calibration is applied.</p>
    <div class="actions">${frictionLevels.map(f=>'<a href="'+csv(f)+'" download>μ '+f+' · CSV ↓</a>').join("")}
    <a href="${repo}docs/stress.md">Protocol ↗</a></div>`;
  id("method").querySelector(".actions").prepend(download);

  if(replication){
    document.title="FR3 training seeds · Mossland Lab";
    document.querySelector("h1").textContent="Training seed comparison";
    id("note").textContent="Loading five matched Flow experiments…";
    id("map").querySelector("h2").textContent="Where do the two fits disagree?";
    id("method").querySelector("h2").textContent="Retrain on the same demonstrations";
    id("method").querySelector("p").textContent="These five Flow networks differ in random initialization, training batches, noise and interpolation times. All receive the same contact features and start inference with a zero latent. The CSV files below include the original seed 1731. Additional seed files are available in the results table.";
  }
  function update(values){
    Object.assign(state,values);
    for(const trial of settings)Object.assign(trial,state);
    for(const key of keys)id(key).value=state[key];
    id("csv").href=csv(state.friction);
  }
  settings.forEach((trial,i)=>{
    const requested=query.get(i?"bc":"ac");
    trial.controller=choices.includes(requested)?requested:replication?names[i]:i?"Flow":"Fixed";
  });
  update({});
  function choose(pair){
    if(!pair)return;
    const {offset,tiltDeg}=pair[0];
    update({offset,tiltDeg});
    refresh(true);
  }
  id("edge").onclick=()=>{update({tiltDeg:0});refresh(true);};
  const worst=(items,score)=>items.reduce((a,b)=>score(a)>=score(b)?a:b);
  id("trade").onclick=()=>choose(worst(pairs,([a,b])=>Math.abs(b.peakN-a.peakN)));
  id("retry").onclick=()=>choose(worst(pairs.filter(([a,b])=>a.held!==b.held),([a,b])=>Math.abs(a.depthMm-b.depthMm)));
  id("retry").disabled=id("trade").disabled=true;
  function render(){
    const metric=id("metric").value;
    if(replication){
      const seed=models.get(settings[1].controller).seed;
      id("csv").href=seed===1731?csv(state.friction):resultsFile(seed);
      id("csv").textContent=seed===1731?"μ slice ↓":"B · CSV ↓";
    }
    const subset=rows.filter(row=>row.timeMs===state.timeMs&&row.friction===state.friction);
    const bySide=settings.map(s=>subset.filter(r=>r.controller===s.controller));
    const totals=id("totals");
    totals.replaceChildren();
    for(const [i,group] of bySide.entries()){
      const stats=aggregate(group),title=document.createElement("p");
      title.textContent=(i?"B":"A")+" · "+settings[i].controller+"   /   "+stats.held+" held   /   P95 peak "+format(stats.p95Peak,1)+" N   /   Mean impulse "+format(stats.meanImpulse,1)+" N·s";
      totals.append(title);
    }
    pairs=bySide[0].map((row,i)=>[row,bySide[1][i]]);
    id("retry").disabled=!pairs.some(([a,b])=>a.held!==b.held);
    id("trade").disabled=settings[0].controller===settings[1].controller;
    const unit=metric==="peakN"?" N":" N·s";
    const scale=Math.max(.001,...pairs.map(([a,b])=>Math.abs(b[metric]-a[metric])));
    const legend=id("key");
    legend.replaceChildren();
    if(metric==="held"){
      stateNames.forEach((name,i)=>{
        const chip=document.createElement("span");
        chip.style.color=colors[i];
        chip.textContent=symbols[i]+"  "+name;
        if(!i)chip.style.color="#99afbf";
        legend.append(chip);
      });
    }else{
      legend.textContent="Teal = lower in B · Amber = higher in B · Range ±"+format(scale,2)+unit;
    }
    const box=id("matrix");
    box.replaceChildren();
    const buttons=[];
    for(const tilt of tilts){
      const line=document.createElement("div");
      line.className="row";
      line.style.setProperty("--columns",offsets.length);
      const title=document.createElement("span");
      title.textContent=tilt+"°";
      line.append(title);
      for(const pair of pairs.filter(([a])=>a.tiltDeg===tilt)){
        const [a,b]=pair;
        const button=document.createElement("button");
        const code=Number(a.held)+2*Number(b.held);
        const here=tilt===state.tiltDeg&&a.offset===state.offset;
        const delta=b[metric]-a[metric];
        const value=metric==="held"?stateNames[code]:"B − A "+format(delta,2)+unit;
        const description=label(a,b)+" · "+tilt+"° · "+format(a.offset)+" mm · "+value;
        if(metric==="held"){
          button.style.backgroundColor=colors[code];
          button.textContent=symbols[code];
          if(!code)button.style.color="white";
        }else{
          const strength=Math.sqrt(Math.abs(delta)/scale);
          button.style.backgroundColor="color-mix(in srgb, "+(delta<0?colors[1]:colors[2])+" "+100*strength+"%, #253b49)";
        }
        button.title=description;
        button.setAttribute("aria-label",description);
        button.setAttribute("aria-pressed",String(here));
        button.tabIndex=here?0:-1;
        button.classList.toggle("chosen",here);
        if(here)id("hint").textContent=description;
        button.onfocus=button.onpointerenter=()=>{id("hint").textContent=description;};
        const index=buttons.length;
        button.onkeydown=event=>{
          const move={ArrowLeft:-1,ArrowRight:1,ArrowUp:-offsets.length,ArrowDown:offsets.length}[event.key];
          if(!move)return;
          event.preventDefault();
          buttons[index+move]?.focus();
        };
        button.onclick=()=>{choose(pair);id("compare").scrollIntoView();};
        line.append(button);
        buttons.push(button);
      }
      box.append(line);
    }
  }
  return {
    async load(){
      const read=async url=>{
        const response=await fetch(url);
        if(!response.ok)throw new Error("Missing atlas data");
        return response.text();
      };
      const files=await Promise.all([...frictionLevels.map(csv),"feedback/weights.json"].map(read));
      weights=JSON.parse(files.pop());
      rows=files.flatMap(readTrials);
      if(replication){
        ({rows,models}=await loadReplicas(rows,weights,read));
        id("method").before(replicationPanel(rows));
      }
      rows=rows.map(row=>({...row,state:classify(row)}));
    },
    lookup(s){return rows.find(r=>r.controller===s.controller&&keys.every(k=>r[k]===s[k]));},
    modelFor(selection){return replication?models.get(selection.controller):weights;},
    params(params){
      if(replication)params.set("replicas","1");
      params.set("study","stress");params.set("tilt",state.tiltDeg);params.set("mu",state.friction);
      params.set("offset",state.offset);params.set("tau",state.timeMs);params.set("metric",id("metric").value);
    },
    render,
  };
}
