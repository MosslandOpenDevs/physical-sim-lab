import {blocks} from "./physics.js";
import {families} from "./geometry.js";
export const modes=["straight-joints","straight-both","probe-joints","probe-both"];
export const references=["noShift","knownOffset"];
export const options=[...modes,...references];
export const seeds=[1731,17,37],clearances=[.4,.7],freezes=[0,50];
export const offsets=[-3.2,-2.4,-1.6,-.8,0,.8,1.6,2.4,3.2];
export const shapes=Object.keys(families);
export const preset={family:"skew",x:-1.6,c:.7,seed:17,freeze:0,block:"primary",
  a:"probe-joints",b:"probe-both",ms:3726,view:"section"};
export const fields={family:shapes,x:offsets,c:clearances,seed:seeds,freeze:freezes,block:Object.keys(blocks),
  a:options,b:options,view:["section","front","arm"]};
const validStates=["held","late","shallow","interference","outside"];
const textual=new Set(["id","family","demo","policy","block","path","signals","outcome","reference"]);

export function selection(query){
  const params=new URLSearchParams(query),state={...preset};
  let repaired=false;
  for(const [k,vals] of Object.entries(fields)){
    if(!params.has(k))continue;
    const val=vals.find(v=>String(v)===params.get(k));
    if(val===undefined||params.getAll(k).length!==1)repaired=true;
    else state[k]=val;
  }
  if(params.has("ms")){
    const ms=Number(params.get("ms"));
    if(!/^\d{1,4}$/.test(params.get("ms"))||ms>4000||ms%2||params.getAll("ms").length!==1)repaired=true;
    else state.ms=ms;
  }
  if(state.a===state.b){state.b=state.a===preset.b?preset.a:preset.b;repaired=true;}
  return {state,repaired};
}

export function sceneURL(url,state){
  const link=new URL(url);
  link.hash="";
  for(const k of Object.keys(preset))link.searchParams.set(k,state[k]);
  return link;
}

export function rowId({block,family,c,x,freeze,seed},mode){
  const signed=(x>=0?"+":"-")+Math.round(Math.abs(x)*1000).toString().padStart(4,"0");
  const head=[block,family,Math.round(c*1000),signed];
  if(references.includes(mode))return [...head,mode].join("-");
  return [...head,freeze,seed,mode].join("-");
}

export function forRow(r){
  return {block:r.block,family:r.family,x:r.xMm,c:r.clearanceMm,freeze:r.freezeMs,seed:r.seed};
}
export function modeOf(r){return r.reference??r.demo+"-"+r.signals;}
export function parseTable(csv,reference=false){
  const lines=csv.trimEnd().split(/\r?\n/),keys=lines.shift().split(",");
  const rows=new Map();
  const expected=reference?432:5184;
  if(keys[0]!=="id"||keys.at(-1)!=="outcome"||lines.length!==expected)throw new Error("Incomplete result table");
  for(const line of lines){
    const values=line.split(","),r={};
    if(values.length!==keys.length)throw new Error("Malformed result row");
    for(let j=0;j<keys.length;j++){
      const key=keys[j],v=values[j];
      if(textual.has(key))r[key]=v;
      else if(v==="")r[key]=null;
      else if(Number.isFinite(Number(v)))r[key]=Number(v);
      else throw new Error("Invalid numeric field");
    }
    const mode=modeOf(r),spec=blocks[r.block];
    if(!spec||r.integrationUs!==spec[0]||r.path!==spec[1]||!shapes.includes(r.family)||r.yMm!==0||
       !offsets.includes(r.xMm)||!clearances.includes(r.clearanceMm)||!validStates.includes(r.outcome)||
       (r.outcome==="held")!==(r.seatedSamples===101&&r.heldMs>=200)||!options.includes(mode)||
       (reference?!references.includes(mode):(!seeds.includes(r.seed)||!freezes.includes(r.freezeMs)||
       r.policy!==[r.family,mode,r.seed].join("-")))||rows.has(r.id)||rowId(forRow(r),mode)!==r.id)
      throw new Error("Inconsistent evaluation record");
    rows.set(r.id,r);
  }
  return rows;
}

export function selectPair(rows,state){
  const a=rows.get(rowId(state,state.a)),b=rows.get(rowId(state,state.b));
  if(!a||!b||a.packet!==b.packet)throw new Error("Unmatched records");
  return [a,b];
}

export function resultClass(a,b){
  const l=a.outcome==="held",r=b.outcome==="held";
  return l?(r?"both":"lost"):(r?"gain":"neither");
}
export function counts(rows,state){
  const stats={both:0,neither:0,gain:0,lost:0,n:0};
  const held=[0,0],peaks=[[],[]];
  for(const family of shapes)for(const x of offsets){
    const pair=selectPair(rows,{...state,x,family});
    stats.n++;stats[resultClass(...pair)]++;
    pair.forEach((r,i)=>{held[i]+=Number(r.outcome==="held");peaks[i].push(r.peakContactN);});
  }
  return {...stats,held,p95:peaks.map(p=>p.sort((a,b)=>a-b)[Math.ceil(.95*p.length)-1])};
}

export function crosscheck(local,native){
  const different=[];
  const discrete=["outcome","firstContactMs","peakContactMs","seatedSamples","heldMs"];
  for(const [key,v] of Object.entries(local)){
    const ref=native[key];
    if(v===ref)continue;
    if(v==null||ref==null||discrete.includes(key)||!Number.isFinite(v+ref)||
       Math.abs(v-ref)>(key.endsWith("N")?.02:.001))different.push(key);
  }
  return different;
}
