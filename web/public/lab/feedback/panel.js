import {readTrials,classify} from "./data.js";
import {predict,policies} from "./policy.js";

const el=id=>document.getElementById(id);
const number=(x,precision=2)=>x.toFixed(precision);
const offsets=Array.from({length:25},(_,i)=>(205+i*20)/100);
const grid=offsets.map(n=>-n).reverse().concat(offsets);

export function setupPolicy(query,settings,refresh){
  const state={
    offset:grid.includes(Number(query.get("offset")))?Number(query.get("offset")):6.85,
    timeMs:Number(query.get("tau"))===15?15:25,
    bias:query.get("bias")==="0.75" ? .75 : 0,
  };
  let weights,records;
  document.title="FR3 policy test · Mossland Lab";
  document.querySelector("h1").textContent="Contact policy test";
  el("note").textContent="Loading 600 held-out rollouts…";
  el("edge").textContent="Beyond 5 mm";
  el("trade").textContent="Missed trigger";
  el("retry").textContent="Sensor bias";
  el("switch").textContent="Insertion microscope";
  el("switch").href="./";
  const link=el("csv");
  const fields=el("card").content;
  fields.querySelector("label").remove();
  fields.querySelector(".tau").remove();
  const menu=fields.querySelector(".policy");
  menu.replaceChildren(...policies.map(name=>new Option(name,name)));
  const decision=document.createElement("span");
  decision.className="decision";
  fields.querySelector("header").append(decision);
  const controls=document.createElement("section");
  controls.className="controls actions";
  controls.innerHTML=`<label>Offset <select id="shift"></select></label>
    <label>Time constant <select id="time"><option value="15">15 ms</option><option value="25">25 ms</option></select></label>
    <label>Centroid bias <select id="bias"><option value="0">None</option><option value="0.75">+0.75 mm</option></select></label>
    <span id="split"></span>`;
  el("compare").before(controls);
  el("shift").replaceChildren(...grid.map(mm=>new Option(number(mm)+" mm",mm)));
  el("map").innerHTML=`<small>HELD-OUT EVALUATION &nbsp; / &nbsp; 100 CONDITIONS PER POLICY</small>
    <h2>How far off-center?</h2><p>Summaries span both time constants. Bars show final lateral error at the selected time constant on a 0–5 mm scale. Pick a bar to load its policy in B.</p>
    <div id="bands"></div><div class="barAxis"><span>−6.85</span><span>−2.05 &nbsp; | &nbsp; +2.05</span><span>+6.85 mm</span></div>
    <p id="readout">The center line skips near-aligned conditions. Coral bars indicate a failed seat.</p>`;
  const method=el("method");
  const download=el("export");
  method.innerHTML=`<h2>Test a learned correction</h2>
    <p>Each policy gets one lateral correction after the plug load exceeds 5 N. It observes the normal-load centroid along the plug’s local X axis. Fixed moves 3.5 mm against its sign. Affine and Flow also use total load to predict the distance. Each withdraws from the previous commanded waypoint. The red dot in 3D marks the strongest contact, not the centroid.</p>
    <p>Affine is a least-squares fit. Flow integrates a neural velocity field for 16 steps from a fixed zero latent. Both learned from 183 simulated corrections with privileged target labels. Test offsets and time constants are disjoint from training. Bias adds +0.75 mm to the observed centroid only.</p>
    <p>The plug seats at ≥24 mm depth and ≤2 mm lateral error at 4 s. Each trace uses 2 ms steps. No physical calibration. The selected command appears in the header even before the trigger.</p>
    <div class="actions"><a href="feedback/train.csv" download>Training ↓</a><a href="feedback/test.csv" download>Nominal ↓</a><a href="feedback/bias.csv" download>Biased ↓</a><a href="feedback/weights.json" download>Weights ↓</a><a href="https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/feedback.md">Protocol ↗</a></div>`;
  method.querySelector(".actions").prepend(download);
  function setConditions(values,controllers){
    Object.assign(state,values);
    settings.forEach((s,i)=>Object.assign(s,state,{controller:controllers?.[i]??s.controller}));
    el("shift").value=state.offset;
    el("time").value=state.timeMs;
    el("bias").value=state.bias;
    el("split").textContent=Math.abs(state.offset)>5?"Beyond training offsets":"Within training range";
    link.href=state.bias?"feedback/bias.csv":"feedback/test.csv";
  }
  setConditions({},["ac","bc"].map((key,i)=>policies.includes(query.get(key))?query.get(key):i?"Flow":"Fixed"));
  for(const [field,key] of [["shift","offset"],["time","timeMs"],["bias","bias"]]){
    el(field).onchange=()=>{setConditions({[key]:Number(el(field).value)});refresh();};
  }
  function preset(offset,bias,left){
    setConditions({offset,timeMs:25,bias},[left,"Flow"]);
    refresh(true);
  }
  el("edge").onclick=()=>preset(6.85,0,"Fixed");
  el("trade").onclick=()=>preset(2.05,0,"Fixed");
  el("retry").onclick=()=>preset(6.85,.75,"Affine");
  return {
    async load(){
      const [nominal,biased,network]=await Promise.all(["test.csv","bias.csv","weights.json"].map(async file=>{
        const response=await fetch("feedback/"+file);
        if(!response.ok)throw new Error("Missing policy data");
        return response.text();
      }));
      weights=JSON.parse(network);
      records=[readTrials(nominal),readTrials(biased)].map(rows=>rows.map(r=>({...r,state:classify(r)})));
    },
    lookup(selection){
      return records[Number(Boolean(state.bias))].find(r=>r.timeMs===state.timeMs&&r.offset===state.offset&&r.controller===selection.controller);
    },
    options(selection){
      return {continuous:true,search:true,correct:input=>predict(selection.controller,weights,input,selection.bias)};
    },
    params(params){
      params.set("study","policy");
      params.set("offset",state.offset);
      params.set("bias",state.bias);
      params.set("tau",state.timeMs);
    },
    render(){
      const bands=el("bands");
      bands.replaceChildren();
      for(const policy of policies){
        const rows=records[Number(Boolean(state.bias))].filter(r=>r.controller===policy);
        const title=document.createElement("div");
        const mean=rows.reduce((sum,r)=>sum+r.lateralMm,0)/rows.length;
        title.className="plot-title";
        title.textContent=policy+"   ·   "+rows.filter(r=>r.seated).length+"/100 seated   ·   Mean "+number(mean,3)+" mm";
        const band=document.createElement("div");
        band.className="band";
        for(const mm of grid){
          const r=rows.find(item=>item.offset===mm&&item.timeMs===state.timeMs);
          const button=document.createElement("button");
          const description=policy+" · "+mm+" mm · "+state.timeMs+" ms · "+r.state+" · "+number(r.lateralMm,3)+" mm error";
          button.title=description;
          button.setAttribute("aria-label",description);
          button.tabIndex=state.offset===mm?0:-1;
          button.classList.toggle("current",state.offset===mm);
          button.style.setProperty("--bar",r.seated?"#72e1d0":"#ff876e");
          button.style.setProperty("--height",Math.max(3,r.lateralMm/5*100)+"%");
          button.onfocus=button.onpointerenter=()=>{el("readout").textContent=description;};
          button.onkeydown=e=>{
            if(e.key==="ArrowRight")button.nextElementSibling?.focus();
            if(e.key==="ArrowLeft")button.previousElementSibling?.focus();
          };
          button.onclick=()=>{
            const left=settings[0].controller;
            setConditions({offset:mm},[left===policy?(policy==="Flow"?"Fixed":"Flow"):left,policy]);
            refresh(true);
            el("compare").scrollIntoView();
          };
          band.append(button);
        }
        bands.append(title,band);
      }
    },
  };
}
