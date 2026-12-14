// Compare complete recorded trajectories to the committed native outcomes.
// A browser session keeps only one trial's trace and the running statistics.
import {asset} from "../g1/assets.js";
import {study,dtUs,modes,modelFile,nSites,nDraws,flag} from "./protocol.js";
import {foot} from "./physics.js";
import {readStudy,binary} from "./resources.js";

function blank(){
  return {trials:0,frames:0,nativeHeld:0,webHeld:0,flagChanges:0,outcomeChanges:0,holdChanges:0,
    triangleOverOneMm2:0,peakOverOneN:0,peakTimeChanges:0,maxAbs:{},worst:{},changes:[]};
}
function update(stats,point,run,view,offset,fields,expected,details){
  const {summary:s,trace}=run;
  const base=4*fields.length*offset;
  const nativeCode=view.getFloat32(base,true),nativeFlags=view.getFloat32(base+4,true);
  if(expected!==nativeFlags||trace.length!==600000/point.us+1||trace.at(-1).area!==s.triangleM2||
     trace.at(-1).slideM!==s.slideM||Math.abs(trace.at(-1).time-.6)>1e-10)
    throw new Error("Invalid record for site "+point.site);
  const webFlags=s.flags;
  stats.trials++;
  stats.frames+=trace.length;
  stats.nativeHeld+=Number(!nativeFlags);stats.webHeld+=Number(!webFlags);
  stats.outcomeChanges+=Number(nativeCode!==s.code);
  stats.holdChanges+=Number(!nativeFlags!==!webFlags);
  if(nativeFlags!==webFlags){
    stats.flagChanges++;
    if(stats.changes.length<32)stats.changes.push({...point,nativeFlags,webFlags});
  }
  const native=details?{code:nativeCode,flags:nativeFlags}:null;
  for(let j=2;j<fields.length;j++){
    const field=fields[j],ref=view.getFloat32(base+4*j,true);
    const err=Math.abs(s[field]-ref);
    if(!Number.isFinite(err))throw new Error("Missing measurement in "+field);
    if(field==="triangleM2"&&err>1e-6)stats.triangleOverOneMm2++;
    if(field==="peakN"&&err>1)stats.peakOverOneN++;
    if(field==="peakS"&&err>point.us*5e-7)stats.peakTimeChanges++;
    if(!(field in stats.maxAbs)||err>stats.maxAbs[field]){
      stats.maxAbs[field]=err;
      stats.worst[field]={...point,native:ref,web:s[field]};
    }
    if(native)native[field]=ref;
  }
  if(details)details.push({...point,native,web:s});
}
export function combine(dest,source){
  for(const k of Object.keys(blank())){
    if(typeof source[k]==="number")dest[k]+=source[k];
  }
  for(const [field,n] of Object.entries(source.maxAbs)){
    const sample=source.worst[field],previous=dest.worst[field];
    if(!previous||dest.maxAbs[field]<n||dest.maxAbs[field]===n&&sample.site<previous.site){
      dest.maxAbs[field]=n;dest.worst[field]=sample;
    }
  }
  dest.changes.push(...source.changes.slice(0,32-dest.changes.length));
  return dest;
}
export function mergeAudits(reports){
  const result={study,hashes:{},results:{},totals:blank()};
  for(const report of reports){
    if(report.study!==study)throw new Error("Unknown study");
    for(const [k,value] of Object.entries(report.hashes)){
      if(k in result.hashes&&result.hashes[k]!==value)throw new Error("Inconsistent files");
      result.hashes[k]=value;
    }
    for(const [key,stats] of Object.entries(report.results))combine(result.results[key]??=blank(),stats);
    combine(result.totals,report.totals);
  }
  return result;
}
export async function verifyDrops({site,rank=0,parts=1},progress=()=>{}){
  const all=site==null;
  if(!Number.isInteger(rank)||!Number.isInteger(parts)||parts<1||parts>16||rank<0||rank>=parts||
      !all&&(!Number.isInteger(site)||site<0||site>=nSites||parts!==1))
    throw new Error("Unknown check range");
  const data=await readStudy(),{spec}=data;
  const result={study,engine:spec.engine+" WASM",site:site??null,rank,parts,results:{},totals:blank(),
    hashes:{"flags.bin":data.digest("flags.bin"),"initial.bin":data.digest("initial.bin"),"rigs.json":data.digest("rigs.json")},
    checksumAvailable:Boolean(globalThis.crypto?.subtle),details:all?null:[]};
  for(const g of Object.values(data.terrains)){
    if(!all&&data.positions[site].terrain!==g.name)continue;
    const lo=all?Math.floor(rank*g.sites/parts):site-g.start;
    const hi=all?Math.floor((rank+1)*g.sites/parts):lo+1;
    if(hi<=lo)continue;
    for(const us of dtUs){
      const path="records/"+g.name+"-"+us+".bin",hash=data.digest(path);
      if(g.files[path]!==hash)throw new Error("Unexpected reference table");
      result.hashes[path]=hash;
      const values=new DataView(await asset("../foothold/data/"+path,hash));
      if(values.byteLength!==4*spec.fields.length*4*g.sites*nDraws)throw new Error("Incomplete reference table");
      for(const [k,mode] of modes.entries()){
        const name=g.name+"/"+us+"/"+mode,stats=blank();
        const file=modelFile(g,k);
        result.hashes[file]=data.digest(file);
        const rig=await foot(await binary(data,{site:g.start,k}));
        try{
          for(let i=lo;i<hi;i++){
            const position=data.positions[g.start+i];
            for(let d=0;d<nDraws;d++){
              const current=rig.run(position.launch,spec.draws[d],us,!!(k&1),true);
              const offset=(k*g.sites+i)*nDraws+d;
              update(stats,{site:position.index,draw:d,k,us},current,values,offset,spec.fields,
                flag(data,us,k,position.index,d),result.details);
            }
            if(!all||(i-lo)%32===31||i===hi-1)
              progress({name,trials:result.totals.trials+stats.trials,rank});
          }
        }finally{rig.dispose();}
        result.results[name]=stats;
        combine(result.totals,stats);
      }
    }
  }
  if(!all&&result.totals.trials!==384)throw new Error("Site check incomplete");
  return result;
}
