// Extra studies with several result tables for the same input or command.
// Keep header and line untouched. Derived fields are for filtering and links only.
import {margins,profiles,query} from "../../robots/landing-grid/margins/conditions.js";
import {rowId,references,options} from "../shapes/records.js";

export const paired=[
  {key:"landing",directory:"../../robots/landing-grid/study/",base:"../../robots/landing-grid/",archive:"go2-grid",
    card:"go2-grid",trial:"data/reference.csv",image:"go2-grid",title:"Go2 landing grid",
    description:"780 poses, three controllers and six non-foot margins."},
  {key:"shapes",directory:"../shapes/data/",base:"../shapes/",archive:"fr3-shapes",card:"fr3-shapes",
    trial:"data/runs.csv",image:"fr3-shapes",title:"FR3 unseen sockets",
    description:"Held-out shapes, paired sensors and peaks between control ticks."},
];

const controllerNames={reference:"Reference PD",damped:"Damped PD",example:"Hip 39",
  "straight-joints":"Straight · Joints","straight-both":"Straight · Joints + wrist",
  "probe-joints":"Probe · Joints","probe-both":"Probe · Joints + wrist",
  noShift:"No correction",knownOffset:"Known offset",straight:"Straight demonstration",probe:"Probing demonstration"};
export const namesForPair=(k)=>controllerNames[k]??k;
const sockets={square:"Square",diamond:"Diamond",skew:"Skew"};
const blocks={primary:"Probe · 250 µs",medium:"Probe · 500 µs",coarse:"Probe · 2 ms",axial:"Straight · 250 µs"};
export const choiceNames={family:"Socket",block:"Test motion",mode:"Non-foot margin",demo:"Demonstration",signals:"Inputs"};
export const pairedValue=(k,v)=>k==="family"?sockets[v]:k==="block"?blocks[v]:k==="mode"?margins[v].toFixed(3)+" mm":
  k==="demo"?namesForPair(v):k==="signals"?(v==="joints"?"Joints":"Joints + wrist"):v;

const titles={
  "data/reference.csv":"Reference PD · Original model","data/damped.csv":"Damped PD · Original model",
  "data/example.csv":"Hip 39 · Unranked example","margins/native.csv":"Margin sweep · Python",
  "margins/native.json":"Python settings and verdicts","margins/recap.json":"Rescoring and reintegration",
  "study/frozen.json":"Frozen controllers and hashes","data/runs.csv":"Held-out trials · Learned controllers",
  "data/references.csv":"Known offset and no correction","data/sampling.csv":"Peaks at every physics step",
  "teachers/demonstrations.csv":"Paired teacher demonstrations","protocol.json":"Design and frozen comparisons",
  "fits/fits.json":"Training splits and seeds","teachers/collection.json":"Demonstration grid and checks",
  "teachers/sensors.f32":"Training signals · 6,144 windows","data/evaluation.json":"Test signals and table layout",
  "data/packets.f32":"Test signals · 216 windows","data/summary.json":"Matched effects by shape and seed",
  "data/wasm.json":"WASM replay checks","data/sampling.json":"Peak and hold checks","data/substeps.json":"High-rate replay checks",
};
export function pairedTitle(item){
  if(item.group==="Weights"){
    const [family,demo,signals]=item.controller.split("-");
    return sockets[family]+" · "+namesForPair(demo+"-"+signals)+" · "+item.seed;
  }
  return titles[item.path]??item.path;
}

export const supplemental={
  stableMs:"Recovery time · ms",nonFootMs:"First non-foot contact · ms",firstOtherMs:"First non-foot contact · ms",
  firstGapMm:"First listed gap · mm",minContactGapMm:"Minimum listed gap · mm",minOtherDistanceMm:"Minimum listed gap · mm",
  firstFootMs:"First foot · ms",fourFeetMs:"First four feet · ms",
  firstFLMs:"Front left · ms",firstFRMs:"Front right · ms",firstRLMs:"Rear left · ms",firstRRMs:"Rear right · ms",
  finalStableMs:"Final stable start · ms",finalStableStartMs:"Final stable start · ms",
  nonFootSamples:"Non-foot contact samples",minBaseMm:"Lowest base · mm",peakTiltDeg:"Maximum tilt · °",
  baseCm:"Release height · cm",heightCm:"Release height · cm",rollDeg:"Initial roll · °",nonFootMarginMm:"Margin · mm",
  peakDeltaN:"Missed peak · N",peakContactN:"Wall peak at control ticks · N",peakRetryN:"Retry wall peak · N",
  peakWristN:"Wrist peak at control ticks · N",contactImpulseNs:"Wall impulse at control ticks · N·s",
  heldMs:"Final hold · ms",seatedSamples:"Seated checks out of 101",
  holdGapMm:"Minimum gap over 200 ms · mm",gapMm:"Final wall gap · mm",firstContactMs:"First contact · ms",
  peakContactMs:"Wall peak time · ms",integrationUs:"Physics step · µs",freezeMs:"Wrist freeze · ms",
  shiftXmm:"Correction X · mm",shiftYmm:"Correction Y · mm",
  wallPeakN:"Wall peak at physics steps · N",wristPeakN:"Wrist peak at physics steps · N",
  firstUs:"First contact · µs",peakUs:"Wall peak time · µs",
  minDepthMm:"Minimum depth at control ticks · mm",minGapMm:"Minimum gap at control ticks · mm",
  denseDepthMm:"Minimum depth at physics steps · mm",denseGapMm:"Minimum gap at physics steps · mm",
  denseSeated:"Seated checks at physics steps",samples:"Checks in 200 ms",denseHeld:"Held at every physics step",
};
export const extraSettings={baseCm:" cm",heightCm:" cm",rollDeg:"°",mode:"",block:"",family:"",freezeMs:" ms"};
export function studyMetric(metric,source){
  if(source.key==="landing")switch(metric){
    case "stableMs":return "Start of the final stable stretch on a successful run. Blanks are failures. The median excludes them.";
    case "baseCm":case "heightCm":case "rollDeg":return "Initial base height and signed roll, released from rest. Keep both roll signs together at each height.";
    case "firstFootMs":case "firstFLMs":case "firstFRMs":case "firstRLMs":case "firstRRMs":
      return "First recorded contact with the floor for this foot or, for first foot, any of the four.";
    case "fourFeetMs":return "First sample when all four feet are simultaneously in contact with the floor.";
    case "nonFootMs":case "firstOtherMs":return "First floor contact involving any body part other than a foot. One such sample invalidates a landing.";
    case "finalStableMs":case "finalStableStartMs":return "Start of the last stable interval of at least 400 ms, including disqualified runs.";
    case "nonFootSamples":return "Number of 2 ms samples with one or more non-foot contacts.";
    case "firstGapMm":case "minContactGapMm":case "minOtherDistanceMm":
      return "Distance in the recorded contact list. Negative means penetration. Blank means no listed non-foot contact.";
    case "marginMm":case "nonFootMarginMm":return "Contact margin for non-foot shapes. All four feet retain a 1 mm margin.";
    case "minBaseMm":return "Lowest height of the floating base over three seconds.";
    case "peakTiltDeg":return "Maximum angle between the base and world vertical axes over three seconds.";
  }
  if(source.key==="shapes")switch(metric){
    case "peakDeltaN":return "Wall peak at every physics step minus the peak at 2 ms control ticks. Joined by trial ID. The CSV keeps its original columns.";
    case "peakContactN":case "peakContactMs":case "wallPeakN":case "peakUs":
      return "Largest sum of normal contact forces on the plug and walls. Control ticks are 2 ms apart. Physics steps depend on the test block.";
    case "peakRetryN":return "Largest wall load from 2.300 s onward at the 2 ms control ticks.";
    case "peakWristN":case "wristPeakN":return "Largest magnitude of the tared three-axis force vector at the wrist.";
    case "contactImpulseNs":case "impulseNs":return "Sum of wall loads times the sampling interval. The sampling table uses the physics step. The other tables use 2 ms.";
    case "integrationUs":return "Time between successive physics steps. The control period stays at 2 ms.";
    case "freezeMs":return "At 50 ms the last five wrist readings reuse the value at 2.070 s. Joint-only models never see those channels.";
    case "xMm":case "yMm":return "Signed error between the nominal plug path and the socket center. The test grid varies X only.";
    case "shiftXmm":case "shiftYmm":return "Signed change in the plug path after withdrawal.";
    case "clearanceMm":return "Gap along each wall normal with the plug centered and aligned.";
    case "gapMm":case "holdGapMm":case "minGapMm":case "denseGapMm":
      return "Closest signed wall gap at the finish or minimum over the final 200 ms. Negative means overlap. Blank means the plug was outside the bore at a required check.";
    case "depthMm":case "minDepthMm":case "denseDepthMm":
      return "Tip depth from the opening, at the finish or minimum over the last 200 ms. Seating requires at least 24 mm.";
    case "seatedSamples":case "heldMs":case "denseSeated":case "denseHeld":case "samples":
      return "Holding requires 24 mm depth and no wall overlap throughout the last 200 ms. There are 101 control checks and up to 801 physics checks.";
    case "firstContactMs":case "firstUs":return "First active plug–wall contact at the stated sampling rate. Missing values indicate no recorded contact.";
  }
  return null;
}

export const shapeParents=["data/runs.csv","data/references.csv"];
export function linkedSheets(source,path){
  return source.key==="shapes"&&path==="data/sampling.csv"?shapeParents:[];
}
export function attach(sheet,source,path,parents=[]){
  if(source.key==="landing"){
    const native=path==="margins/native.csv";
    for(const r of sheet.records){
      r.controller=native?profiles[r.id]:path.split("/")[1].split(".")[0];
      if(!Object.values(profiles).includes(r.controller)||native&&!Object.hasOwn(margins,r.mode))throw new Error("Unknown landing profile");
      if(native)r.nonFootMarginMm=String(margins[r.mode]);
    }
    if(native)sheet.fields.push("nonFootMarginMm");
  }
  if(source.key!=="shapes")return sheet;
  if(path==="teachers/demonstrations.csv"){
    for(const r of sheet.records)r.controller=r.demo;
    return sheet;
  }
  const dense=path==="data/sampling.csv";
  const fields=["block","family","clearanceMm","xMm","yMm","freezeMs","seed","demo","signals","reference","peakContactN","outcome"];
  const inputs=new Map();
  if(dense){
    if(parents.length!==2)throw new Error("Missing source tables");
    for(const [i,parent] of parents.entries())for(const p of parent.records){
      if(inputs.has(p.id))throw new Error("Duplicate command");
      inputs.set(p.id,{path:shapeParents[i],row:p});
    }
    sheet.fields.push(...fields,"peakDeltaN");
  }
  for(const r of sheet.records){
    if(dense){
      const ref=inputs.get(r.id);
      if(!ref||r.packet!==ref.row.packet||r.integrationUs!==ref.row.integrationUs||
        (r.denseHeld==="1")!==(ref.row.outcome==="held"))throw new Error("Unmatched measurement");
      r.origin={path:ref.path,number:ref.row.row};
      for(const k of fields)r[k]=ref.row[k]??"";
      r.peakDeltaN=String(Number(r.wallPeakN)-Number(r.peakContactN));
      inputs.delete(r.id);
    }
    r.controller=r.reference||r.demo+"-"+r.signals;
    if(!options.includes(r.controller)||rowId(shapeState(r),r.controller)!==r.id)throw new Error("Invalid trial identity");
  }
  if(inputs.size)throw new Error("Missing measurements");
  return sheet;
}
function shapeState(r){
  return {block:r.block,family:r.family,x:Number(r.xMm),c:Number(r.clearanceMm),freeze:Number(r.freezeMs||0),seed:Number(r.seed||17)};
}
export function pairedLink(source,file,r){
  if(source.key==="landing"){
    if(file==="margins/native.csv")return source.base+"margins/?"+query({...r,ms:r.firstOtherMs||r.stableMs||3000});
    const id=r.controller;
    return source.base+"?"+new URLSearchParams({height:r.baseCm,roll:r.rollDeg,ms:r.nonFootMs||r.stableMs||3000,
      base:id==="damped"?"damped":"reference",preset:id==="example"?"example":id==="reference"?"example":"reference"});
  }
  if(file==="teachers/demonstrations.csv")return null;
  const a=r.controller;
  const b=references.includes(a)?(a==="noShift"?"knownOffset":"noShift"):r.demo+(r.signals==="joints"?"-both":"-joints");
  const fine=file==="data/sampling.csv"&&r.peakUs!=="";
  const ms=fine?2*Math.floor(Number(r.peakUs)/2000):r.peakContactMs||3800;
  const params=new URLSearchParams({...shapeState(r),a,b,ms});
  if(fine)params.set("us",r.peakUs);
  return source.base+"?"+params+(fine?"#sampling":"");
}
