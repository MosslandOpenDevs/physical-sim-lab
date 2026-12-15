// DOM-free helpers used by the archive browser and its round-trip tests.
import {paired,namesForPair,pairedLink,pairedTitle,supplemental,studyMetric,extraSettings} from "./paired.js";
import {names} from "../probe/profile.js";
import {titleOf,scenarioName,indexOf} from "../step/analysis.js";
import {cases,delayKey,label,signals} from "../wrist/protocol.js";
import {modes as ankleModes,terrainName,policyName,predictorName} from "../../robots/foothold/protocol.js";
import {setting as timing} from "../../robots/foothold/clocks/study.js";

export const collections=[
  {key:"insertion",directory:"",base:"../",archive:"fr3-research",card:"fr3-data",trial:"study.csv",
    image:"microscope",title:"Insertion and tilt",description:"Offsets, sensor bias, wrist tilt and friction."},
  {key:"probe",directory:"../probe/data/",base:"../probe/data/",archive:"fr3-probe",card:"fr3-probe",trial:"scores.csv",
    image:"probe",title:"Six-axis contact probe",description:"Contact-triggered sensing and seven controllers."},
  {key:"transfer",directory:"../transfer/data/",base:"../transfer/data/",archive:"fr3-transfer",card:"fr3-transfer",
    trial:"dt-250us.csv",image:"transfer",title:"Joint and wrist sensing",description:"Twenty signals at four integration steps."},
  {key:"balance",directory:"../../robots/balance/",base:"../../robots/balance/",archive:"g1-balance",card:"g1-balance",
    trial:"sweep.csv",image:"g1-balance",title:"G1 balance",description:"4,096 pushes, four physics steps and a feedback test."},
  {key:"step",directory:"../step/data/",base:"../step/data/",archive:"fr3-step",card:"fr3-step",
    trial:"clean.csv",image:"fr3-step",title:"FR3 inference budget",description:"One or sixteen predictions and a 50 ms sensor freeze."},
  {key:"wrist",directory:"../wrist/data/",base:"../wrist/data/",archive:"fr3-wrist",card:"fr3-wrist",
    trial:"tail.csv",image:"fr3-wrist",title:"FR3 wrist signal",description:"Simulated sensor outages, learned corrections and a local exercise."},
  {key:"foothold",directory:"../../robots/foothold/data/",base:"../../robots/foothold/data/",archive:"g1-foothold",card:"g1-foothold",
    trial:"support.csv",image:"g1-foothold",title:"G1 ankle support",description:"Uneven terrain, contact points and sensor alignment."},
  {key:"clocks",directory:"../../robots/foothold/clocks/data/",base:"../../robots/foothold/clocks/data/",archive:"g1-clocks",card:"g1-clocks",
    trial:"switches.csv",image:"g1-clocks",title:"G1 timing lab",description:"Physics steps, control periods and 21 support checks."},
  ...paired,
];
export const collection=key=>collections.find(c=>c.key===key)??collections[0];
export const studyURL=source=>source.key==="clocks"?"../../robots/foothold/clocks/":source.key==="foothold"?"../../robots/foothold/":
  ["balance","landing","shapes"].includes(source.key)?source.base:source.key==="insertion"?"../":"../"+source.key+"/";
const wristNames={...label,Ridge:"Ridge regression"};
const footNames={...predictorName,...policyName};
export const policy=(name,source)=>["landing","shapes"].includes(source?.key)?namesForPair(name):(source?.key==="step"?titleOf[name]:source?.key==="wrist"?wristNames[name]:
  source?.key==="foothold"?footNames[name]:names[name])??name;
export const terrain=name=>name==="all"?"All terrains":terrainName[name]??name;
export const timingName=(key,name)=>key==="a"||key==="b"?timing(Number(name)):
  key==="rule"?(name==="time"?"One instant":"Minimum checks passed"):name;
const modes=["Snapshot","Dwell","Axial","Sweep","Joints","JointsMix","Wrench","WrenchMix","Fusion","FusionMix"];
const fixedTitles={
  "study.csv":"Direct and search","feedback/continuous.csv":"Continuous withdrawal",
  "feedback/train.csv":"Teacher demonstrations","feedback/test.csv":"Nominal observations",
  "feedback/bias.csv":"Centroid bias +0.75 mm","fixtures.csv":"Fitting positions",
  "windows.bin":"Paired observation windows","models.json":"Training and model checks",
  "observations.json":"Observation layout","native.json":"Native replay checks",
  "overview.json":"Matched hold counts","seeds.csv":"Individual model trials","ridge.bin":"Ridge fit",
  "sweep.csv":"G1 push map · 2 ms","protocol.json":"Walk settings and reference trial",
  "resolution.json":"Fall times and step comparisons","feedback.json":"Feedback test · 129 walks",
  "feedback/motion.json":"Trajectory layout and checks","feedback/motion.bin.gz":"Four recorded walks",
  "grid.csv":"Evaluation settings","evaluation.bin":"Test windows · 25 × 6","evaluation.json":"Test window layout",
  "native/checks.json":"Native trials and prediction checks","native/cross.json":"Swapped commands · final 200 ms",
  "hold.json":"Wall-gap thresholds","hold.bin":"Minimum depth and gap over 200 ms","report.json":"Matched results and map labels",
  "pooling.json":"Pooling weights and storage order","pooling.bin":"Pooling weights · 24,576 histories",
  "duration.json":"Outage duration and paired outcomes","duration-checks.json":"Prediction checks · 61,440 commands",
  "ridge.json":"Example commands","ridge.csv":"Linear model · four signal conditions",
  "torch.json":"Prediction checks · 49,152 commands",
  "restore.json":"Single readings and pooling weights","restore-checks.json":"Prediction checks · 30,720 commands",
};

export function validPath(path){
  return typeof path==="string"&&/^(?:[\w-]+\/)*[\w-]+\.(csv|json|bin(?:\.gz)?|mjb|xml|txt|f32)$/.test(path);
}
export const isWeight=item=>item.group?item.group==="Weights":item.path.endsWith(".bin")&&!["windows.bin","evaluation.bin","hold.bin","pooling.bin"].includes(item.path);
export function group(item){
  if(item.group)return item.group;
  if(isWeight(item))return "Weights";
  if(["fixtures.csv","windows.bin","observations.json"].includes(item.path))return "Training";
  if(item.path==="seeds.csv")return "Seeds";
  if(item.path.endsWith(".csv"))return "Evaluation";
  return "Checks";
}
export function stepUs(file,source){
  if(source.key==="wrist")return 250;
  if(source.key==="step")return file.endsWith("coarse.csv")?2000:250;
  if(file==="seeds.csv")return source.key==="transfer"?250:2000;
  return Number(file.match(/^(?:native\/)?dt-(\d+)us\.csv$/)?.[1]??2000);
}
export function describe(item,source){
  if(["shapes","landing"].includes(source?.key))return pairedTitle(item);
  if(source?.key==="clocks"){
    if(item.path.startsWith("source/"))return describe({...item,path:item.path.slice(7)},collection("foothold"));
    const clockFiles={"pairs.csv":"All pairs at 600 ms","horizons.csv":"All timing rules",
      "switches.csv":"Changed trials","placements.csv":"Support by placement and timing",
      "summary.json":"Timing settings and counts","runtime.json":"Node replay checks",
      "replay-chromium.json":"Chrome · 869,568 drops","replay-webkit.json":"WebKit · 869,568 drops",
      "trace-node.json":"Node contact sequence · site 1947","trace.json":"Native contact sequence · site 1947","windows.bin.gz":"21 support checks per drop"};
    const m=item.path.match(/^physics-(\d+)-feedback-(\d+)\.bin$/);
    if(m)return "Step / control · "+(+m[1]/1000)+" / "+(+m[2]/1000)+" ms";
    return clockFiles[item.path]??item.path;
  }
  if(source?.key==="foothold"){
    const translated={"support.csv":"Support counts, travel and force","estimates.csv":"Site predictions and errors",
      "registration.csv":"Scan offsets and largest errors","registration.bin":"Probabilities at 25 offsets",
      "report.json":"Measured outcomes and prediction scores","models.json":"Predictors and training curves",
      "sampling.json":"Three scans with the same network size","runtime.json":"Native and web results",
      "contacts.json":"Contact coordinates at site 1585","inference.json":"Prediction checks by model",
      "rigs.json":"Terrain, initial states and loads","layout.json":"Binary layout",
      "initial.bin":"Launch states","flags.bin":"All seven checks per drop","predictions.bin":"Site probabilities",
      "fitting.json":"Training and validation layout","fitting.bin":"Training and validation drops",
      "registration.json":"Scores for each sensor offset","registration-checks.json":"Checks on 582,300 shifted predictions",
      "models/UNITREE-LICENSE.txt":"G1 model license"};
    if(item.group==="Weights")return policy(item.controller,source)+(item.seed?" · seed "+item.seed:"");
    return translated[item.path]??item.path;
  }
  if(fixedTitles[item.path])return fixedTitles[item.path];
  if(source?.key==="wrist"){
    if(item.group==="Weights")return policy(item.controller,source)+" · seed "+item.seed;
    const index=item.path.match(/^restore\/(\d+)\.csv$/)?.[1];
    if(index)return "Restored on B · "+(1.88+.01*index).toFixed(3)+" s";
    if(item.rows)return signals[scenarioFor(item.path)].label;
  }
  if(source?.key==="step"){
    const scenario=scenarioName[item.path.split("/").at(-1).split(".")[0]];
    if(scenario)return (item.group==="Native"?"Python":"WASM")+" · "+scenario;
    const [,key,seed]=item.path.match(/^([a-z]+)-(\d+)\.bin$/)??[];
    const title={regressor:titleOf.Regressor,flow:"Flow matching",mean:titleOf.Mean,aligned:titleOf.Aligned}[key];
    if(title)return title+" · seed "+seed;
  }
  if(item.group==="Weights")return "Flow network · seed "+item.seed;
  if(item.group==="Tilt")return "Wrist tilt · μ "+Number(item.path.match(/\d+/)[0])/100;
  if(item.group==="Seeds")return "Flow trials · seed "+item.path.match(/\d+/)[0];
  if(item.path.endsWith(".bin")){
    const [,input,seed]=item.path.match(/^([a-z]+)-(\d+)\.bin$/)??[];
    const mode=modes.find(m=>m.toLowerCase()===input);
    if(mode)return policy(mode)+" · seed "+seed;
  }
  if(item.rows)return "Physics step · "+stepUs(item.path,source)/1000+" ms";
  return item.path;
}

// The published CSVs are generated without quoting or embedded commas.
// Keep original strings for lossless subset export. Never parse uploaded files.
export function parseSheet(content,item){
  const lines=content.trimEnd().split(/\r?\n/);
  const header=lines.shift();
  if(lines.length!==item.rows||item.columns.join(",")!==header)throw new Error("Table metadata mismatch");
  const fields=header.split(",");
  const records=lines.map((line,i)=>{
    const values=line.split(",");
    if(values.length!==fields.length)throw new Error("Malformed result row");
    const row={row:i+1,line};
    for(let j=0;j<fields.length;j++)row[fields[j]]=values[j];
    return row;
  });
  return {header,records,fields};
}
export const metricLabels={
  ...supplemental,
  changed:"Disagreements",votesA:"A · checks passed",votesB:"B · checks passed",
  onlyA:"A only",onlyB:"B only",both:"Both",neither:"Neither",
  majority:"At least 11",always:"All 21",mixed:"Both results within 40 ms",
  areaAMm2:"A · support triangle · mm²",areaBMm2:"B · support triangle · mm²",
  peakAN:"A · peak normal force · N",peakBN:"B · peak normal force · N",
  maxTravelAMm:"A · maximum travel · mm",maxTravelBMm:"B · maximum travel · mm",
  triangleOnly:"Triangle alone",withoutTriangle:"Without the triangle test",
  p95AreaDeltaMm2:"P95 area difference · mm²",p95TravelDeltaMm:"P95 travel difference · mm",
  p95DeltaN:"P95 peak force difference · N",medianDeltaN:"Median peak force change · N",
  holdRate:"Support rate",probability:"Predicted support",observed:"Observed support",observed1ms:"Observed support · 1 ms",
  absoluteError:"Absolute error",absoluteError1ms:"Absolute error · 1 ms",holds:"Supported",slides:"Slid",tips:"Unstable",
  falls:"Missed or fell",p95SlideMm:"P95 travel · mm",p95PeakN:"P95 normal force · N",brier:"Brier score",
  mae:"Mean absolute error",ece:"Calibration error",auc:"AUC",stepUs:"Time step · µs",yawDeg:"Yaw · °",
  xMm:"Sole X · mm",yMm:"Sole Y · mm",xErrorMm:"Scan X offset · mm",yErrorMm:"Scan Y offset · mm",
  drift:"Final sideways drift · m",rmse:"Speed RMSE · m/s",fallTime:"First fall · s",speedReturn:"Speed return · s",
  minHeight:"Lowest pelvis height · m",distance:"Forward displacement · m",maxDrift:"Largest sideways drift · m",
  leftN:"Left foot · N",rightN:"Right foot · N",phaseMs:"Gait phase · ms",
  durationMs:"Push duration · ms",directionDeg:"Push direction · °",
  err:"Impulse error · N·s",roundedErr:"Impulse error with rounding · N·s",rawErr:"Pelvis baseline error · N·s",
  quietRms:"Quiet RMS · N",roundedQuietRms:"Quiet RMS with rounding · N",rawQuietRms:"Pelvis baseline RMS · N",
  peakN:"Peak force · N",depthMm:"Final depth · mm",lateralMm:"Lateral error · mm",
  marginMm:"Fit margin · mm",impulseNs:"Force integral · N·s",offset:"Offset · mm",
  errorMm:"Correction error · mm",
  dxMm:"X · mm",dyMm:"Y · mm",clearanceMm:"Clearance per side · mm",
  tiltDeg:"Wrist tilt · °",contactTime:"First contact · s",triggerTime:"Start sensing · s",
  peakTime:"Peak time · s",timeMs:"Time constant · ms",shiftX:"Shift X · mm",shiftY:"Shift Y · mm",
  correctionMm:"Correction · mm",centroidMm:"Centroid · mm",stableFrom:"Stable from · s",
  tipX:"Tip X · mm",tipY:"Tip Y · mm",triggerN:"Trigger load · N",attempt:"Retry count",
  friction:"Sliding friction",mixedUs:"Mixed training step · µs",labelX:"Target X · mm",labelY:"Target Y · mm",
};
// Column names are shared across studies, but some sensors and clocks differ.
export function metricNote(metric,source){
  const extra=studyMetric(metric,source);
  if(extra)return extra;
  const base=source.key==="insertion";
  if(source.key==="clocks"){
    if(["changed","onlyA","onlyB","both","neither"].includes(metric))
      return "Paired counts for the selected support rule. Each pair has the same placement and load.";
    if(["votesA","votesB"].includes(metric))return "How many of the 21 checks passed from 560 to 600 ms, every 2 ms.";
    if(["majority","always","mixed"].includes(metric))return "Number of drops out of 48 at this placement. The checks span the last 40 ms.";
    if(["areaAMm2","areaBMm2"].includes(metric))return "Area of the largest horizontal contact triangle at 600 ms.";
    if(["peakAN","peakBN"].includes(metric))return "Highest sum of contact normal forces in the full 600 ms drop.";
    if(["maxTravelAMm","maxTravelBMm"].includes(metric))return "Greatest horizontal displacement since first contact.";
    if(metric==="triangleOnly")return "Pairs where the only difference in the support checks is the triangle and only one run passes.";
    if(metric==="withoutTriangle")return "Disagreements remaining if the triangle test is removed from both runs.";
    if(metric==="medianDeltaN")return "Median of peak normal force on B minus peak normal force on A.";
    if(["p95AreaDeltaMm2","p95TravelDeltaMm","p95DeltaN"].includes(metric))
      return "95th percentile of the absolute difference between A and B for the same drop.";
  }
  if(source.key==="balance"&&metric==="impulseNs")
    return "Horizontal force times duration. Zero marks the reference walk in each native table.";
  switch(metric){
    case "holdRate":case "holds":case "slides":case "tips":case "falls":
      return "Outcomes across the same 48 load, friction and force combinations at one placement.";
    case "p95SlideMm":return "95th percentile of maximum horizontal travel from first contact over the 48 drops.";
    case "p95PeakN":return "95th percentile of peak normal force across 48 drops. The peaks depend on the physics step.";
    case "probability":case "observed":case "observed1ms":case "absoluteError":case "absoluteError1ms":
      return "Predictions use ankle PD and upright torque. Observations use 48 loads at 2 ms unless marked 1 ms. For a shifted scan the site has the largest absolute error.";
    case "brier":case "mae":case "ece":case "auc":
      return "Scores cover all placements for each scan offset. A site table reports a separate Brier score over 48 drops.";
    case "stepUs":return "Physics step for this group of drops, in microseconds.";
    case "yawDeg":case "xMm":case "yMm":return "Location of the sole centre and heading of the toes before release.";
    case "xErrorMm":case "yErrorMm":return "Offset of the sensor. Positive X is forward and positive Y is left in the foot frame.";
    case "drift":return "Sideways displacement from the starting point at 8 s. Positive values are to the robot’s initial left.";
    case "maxDrift":return "Largest absolute sideways displacement from the starting point over 8 s.";
    case "distance":return "Displacement along the original forward axis at 8 s.";
    case "rmse":return "Root mean square error relative to 1 m/s from 1 to 8 s. The clock keeps running after a fall.";
    case "minHeight":return "Lowest pelvis height. Below 0.50 m counts as a fall.";
    case "fallTime":return "Time from the start of the simulation to the first fall. A blank means no fall in 8 s.";
    case "speedReturn":return "Time after the push until forward speed stays within 0.25 m/s of the command for 400 ms. A blank means it never did so before a fall or the end of the trial.";
    case "leftN":case "rightN":return "Vertical load at this foot in the last 2 ms before the push.";
    case "phaseMs":return "Time after 2.400 s on the 800 ms walking clock.";
    case "directionDeg":return "World coordinates. Forward is 0° and left is 90° at the start.";
    case "durationMs":return "Duration of the constant horizontal force at the pelvis.";
    case "err":case "roundedErr":case "rawErr":return "Distance between applied and estimated horizontal impulse vectors over the known push interval.";
    case "quietRms":case "roundedQuietRms":case "rawQuietRms":return "Root mean square of the estimated horizontal force from 1 s until the push begins.";
    case "peakN":case "peakTime":return base?"Peak load is the sum of plug contact normals.":
      "Peak force is the norm of the tared force at the plug mount.";
    case "depthMm":return "Depth is measured from the socket entrance to the tip center at 4 s. Negative values mean the tip is still outside.";
    case "lateralMm":return "Final distance from the plug center to the socket axis. Seating requires 2 mm or less.";
    case "marginMm":return "Gap to the nearest wall at 4 s. A negative value means overlap. A blank means no part of the plug is inside.";
    case "impulseNs":return base?"Sum of normal contact loads integrated over the four-second trial.":
      "Integral of the force magnitude at the plug mount, sampled every 2 ms.";
    case "offset":return "Signed lateral offset of the target path from the socket axis.";
    case "dxMm":case "dyMm":return "Nominal plug position minus socket center in the socket frame.";
    case "tipX":case "tipY":return "Tip center relative to the socket axis at 4 s.";
    case "clearanceMm":return "Gap on each side when the plug is centered and square to the opening.";
    case "tiltDeg":return "Commanded wrist rotation about its local Y axis.";
    case "contactTime":return "First time the sum of normal contact loads exceeds 0.05 N.";
    case "errorMm":return "Distance between the commanded shift and the exact two-axis correction.";
    case "triggerTime":return ["step","transfer","wrist"].includes(source.key)?"Sensing starts at 1.880 s for every trial, even without contact.":
      "First time the force at the plug mount exceeds 5 N. A blank means the threshold was never crossed.";
    case "timeMs":return "MuJoCo contact time constant for the plug and socket walls.";
    case "shiftX":case "shiftY":case "correctionMm":return "Signed correction to the target path. A blank means no correction was issued.";
    case "centroidMm":return "Contact position along the plug’s X axis, weighted by normal load.";
    case "triggerN":return "Normal load recorded when the controller chose a correction.";
    case "stableFrom":return "Start of the last uninterrupted seated interval ending at 4 s. A blank means the plug finished unseated.";
    case "attempt":return "Number of retries after the first approach.";
    case "friction":return "Sliding friction coefficient on the plug and all four socket walls.";
    case "mixedUs":return "Integration step assigned to this sample for mixed-step training.";
    case "labelX":case "labelY":return "Target correction used for fitting. Its sign is opposite to the initial offset.";
    default:throw new Error("Unknown measurement");
  }
}
export function metricKeys(fields){
  const keys=Object.keys(metricLabels).filter(name=>fields.includes(name));
  return fields.includes("xErrorMm")?["brier",...keys.filter(k=>k!=="brier")]:keys;
}
export function verdict(r){
  if(Object.hasOwn(r,"stableMs"))return r.failure||"Recovered";
  if(r.denseHeld!==undefined)return r.denseHeld==="1"?"Hold passed":"Missed";
  if(r.family&&r.outcome)return {held:"Hold passed",shallow:"Too shallow",late:"Late hold",outside:"Outside bore",interference:"Wall overlap"}[r.outcome];
  if(r.supportedBy)return r.supportedBy==="A"?"A only":"B only";
  if(r.changed&&r.trials)return Number(r.changed)?"Some pairs disagree":"All pairs agree";
  if(Object.hasOwn(r,"xErrorMm"))return "Scan offset";
  if(Object.hasOwn(r,"holdRate")||Object.hasOwn(r,"observed")){
    const fraction=Number(r.holdRate??r.observed);
    return fraction===1?"All 48 supported":fraction===0?"No support":"Mixed outcomes";
  }
  if(Object.hasOwn(r,"index")&&!r.controller)return "Test grid";
  if(Object.hasOwn(r,"fallTime"))return r.impulseNs==="0"?"No push":r.fallTime===""?"No fall":"Fall";
  if(r.state)return r.state;
  if(r.outcome)return {Held:"Held",Late:"Late fit",Shallow:"Too shallow",Interference:"Wall overlap"}[r.outcome];
  if(r.held)return r.held==="true"?"Held":"Missed";
  if(r.seated)return r.seated==="true"?"Seated":"Not seated";
  return r.split==="train"?"Training":"Validation";
}
export function distribution(rows,field,bins=12){
  const measured=[],missing=[];
  let min=Infinity,max=-Infinity;
  const numbers=[];
  for(const r of rows){
    const v=Number(r[field]);
    if(r[field]===""||!Number.isFinite(v)){missing.push(r);continue;}
    measured.push(r);
    numbers.push(v);
    min=Math.min(min,v);
    max=Math.max(max,v);
  }
  numbers.sort((a,b)=>a-b);
  const n=measured.length;
  if(!n)return {bins:[],min:null,max:null,n,missing,median:null};
  const count=min===max?1:bins;
  const size=(max-min)/count;
  const buckets=Array.from({length:count},(_,i)=>({
    lo:min+size*i,hi:i===count-1?max:min+size*(i+1),rows:[],last:i===count-1,
  }));
  for(const r of measured){
    const value=Number(r[field]);
    const index=buckets.findIndex(bin=>bin.last||value<bin.hi);
    buckets[index].rows.push(r);
  }
  const median=(numbers[Math.floor((n-1)/2)]+numbers[Math.floor(n/2)])/2;
  return {bins:buckets,min,max,n,missing,median};
}
export function subsetCsv(sheet,rows){
  return [sheet.header,...rows.map(row=>row.line),""].join("\r\n");
}

// Preserve the published ordering within ties and leave missing values last.
export function ordered(rows,metric,direction){
  if(!["asc","desc"].includes(direction))return rows;
  const sign=direction==="asc"?1:-1;
  return rows.slice().sort((a,b)=>{
    const x=a[metric],y=b[metric];
    if(x===""||y==="")return Number(x==="")-Number(y==="");
    return sign*(Number(x)-Number(y));
  });
}
export const settingUnits={...extraSettings,durationMs:" ms",directionDeg:"°",impulseNs:" N·s",phaseMs:" ms",
  a:"",b:"",rule:"",value:"",draw:"",
  site:"",terrain:"",yawDeg:"°",stepUs:" µs",xMm:" mm",yMm:" mm",xErrorMm:" mm",yErrorMm:" mm",
  clearanceMm:" mm",timeMs:" ms",dxMm:" mm",dyMm:" mm",offset:" mm",tiltDeg:"°",friction:"",seed:""};
export function settingsFor(sheet,source){
  const map={};
  for(const k of Object.keys(settingUnits)){
    if(Object.hasOwn(extraSettings,k)&&!["landing","shapes"].includes(source.key))continue;
    if(!sheet.fields.includes(k)||k==="impulseNs"&&source.key!=="balance")continue;
    // In registration.csv the site is the largest residual, not a condition.
    if(["a","b","rule","value","draw"].includes(k)&&source.key!=="clocks")continue;
    if(k==="site"&&!(source.key==="foothold"&&sheet.fields.includes("terrain")||
      source.key==="clocks"&&!sheet.fields.includes("trials")))continue;
    if(k==="draw"&&!sheet.fields.includes("supportedBy"))continue;
    const values=[...new Set(sheet.records.map(r=>r[k]).filter(Boolean))];
    // Some training coordinates vary continuously. Their exact-value lists are impractical.
    if(values.length>1&&(values.length<=128||k==="site"))
      map[k]=["terrain","family","block","mode"].includes(k)?values:values.sort((a,b)=>Number(a)-Number(b));
  }
  return map;
}

export function scenarioFor(file,row){
  if(file==="ridge.csv")return Object.keys(cases).find(s=>cases[s].start===Number(row.start)&&cases[s].length===Number(row.length));
  const ms=file.match(/^duration\/(\d+)ms\.csv$/);
  return ms?delayKey(Number(ms[1])):file.split(".")[0];
}
// Never substitute an ensemble replay for a single model's score.
export function trialLink(source,file,r){
  if(["shapes","landing"].includes(source.key))return pairedLink(source,file,r);
  const url=(base,params)=>base+"?"+new URLSearchParams(params);
  if(source.key==="clocks"){
    if(!["pairs.csv","placements.csv","switches.csv","horizons.csv"].includes(file))return null;
    return url(studyURL(source),{site:r.site,d:r.draw,a:r.a,b:r.b,terrain:r.terrain,
      rule:r.rule??"time",value:r.value??600});
  }
  if(source.key==="foothold"){
    const shared={a:r.site,b:r.site,mode:"step",ms:600};
    if(file==="support.csv")return url(studyURL(source),{...shared,k:ankleModes.indexOf(r.controller),d:r.example});
    const model={method:r.controller,seed:r.seed||1731,pitch:r.controller.startsWith("Pitch")?r.controller.slice(5):40,k:3,d:0};
    if(file==="registration.csv")return url(studyURL(source),{...shared,...model,dx:r.xErrorMm,dy:r.yErrorMm})+"#alignment";
    if(file==="estimates.csv")return url(studyURL(source),{...shared,...model})+"#scan";
    return null;
  }
  if(source.key==="balance"){
    if(file!=="sweep.csv")return null;
    return url(studyURL(source),{a:r.phaseMs,b:(Number(r.phaseMs)+50)%800,angle:r.directionDeg,j:r.impulseNs,
      width:r.durationMs,...(r.fallTime?{ms:Math.round(Number(r.fallTime)*1000)-2400-Number(r.phaseMs),window:"all"}:{})});
  }
  if(file==="seeds.csv"||!r.controller||r.controller==="Teacher")return null;
  if(source.key==="wrist"){
    const i=indexOf({dxMm:Number(r.dxMm),dyMm:Number(r.dyMm),clearanceMm:Number(r.clearanceMm),timeMs:Number(r.timeMs)});
    const a=r.controller,b=a==="AttentionBurst"?"DenseBurst":"AttentionBurst";
    const at=file.match(/^restore\/(\d+)\.csv$/)?.[1];
    if(at)return url(studyURL(source),{i,s:"tail",a,b:a,seed:r.seed,pair:1,at,restore:at});
    return url(studyURL(source),{i,s:scenarioFor(file,r),a,b,seed:r.seed||1731});
  }
  if(source.key==="step"){
    if(!["clean.csv","frozen.csv","coarse.csv"].includes(file))return null;
    const regime=file.split(".")[0],seed=r.seed||"1731";
    const pair=r.controller==="Flow16"?"Flow1":r.controller==="Flow1"?"Flow16":
      r.controller==="Regressor"?"Mean":"Regressor";
    return url(studyURL(source),{x:r.dxMm,y:r.dyMm,c:r.clearanceMm,t:r.timeMs,
      a:r.controller,b:pair,sa:seed,sb:seed,ra:regime,rb:regime});
  }
  if(source.key!=="insertion"){
    const timed=source.key==="transfer";
    const defaults=timed?["Fusion","FusionMix"]:["Dwell","Sweep"];
    return url("../"+source.key+"/",{x:r.dxMm,y:r.dyMm,c:r.clearanceMm,t:r.timeMs,us:stepUs(file,source),
      a:r.controller,b:defaults[r.controller===defaults[1]?0:1]});
  }
  if(file==="study.csv"||file==="feedback/continuous.csv"){
    return url("../",{a:r.offset,b:r.offset,at:r.timeMs,bt:r.timeMs,ac:r.controller,bc:r.controller==="Direct"?"Search":"Direct"});
  }
  const state={offset:r.offset,tau:r.timeMs,ac:r.controller,bc:r.controller==="Flow"?"Fixed":"Flow"};
  if(file.startsWith("feedback/"))return url("../",{study:"policy",...state,bias:file.endsWith("bias.csv")?0.75:0});
  if(file.startsWith("seeds/")){
    const seed=Number(file.match(/\d+/)[0]);
    Object.assign(state,{replicas:1,ac:"Flow "+seed,bc:"Flow 1731"});
  }
  return url("../",{study:"stress",...state,tilt:r.tiltDeg,mu:r.friction});
}
export async function digest(bytes){
  const hash=await crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("");
}
