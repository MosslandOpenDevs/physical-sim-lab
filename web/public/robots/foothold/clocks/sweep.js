// A bounded batch can be checked on a phone. The full optional Playwright
// sweep requests disjoint batches of placements and reassembles the records.
import {foot} from "../physics.js";
import {modelFile,nSites,nDraws} from "../protocol.js";
import {binary,readStudy} from "../resources.js";
import {periods,samples,study} from "./study.js";
let source;
export async function batch(begin,end,progress=()=>{}){
  if(!Number.isInteger(begin)||!Number.isInteger(end)||begin<0||end>nSites||end<=begin||end-begin>24)
    throw new Error("Invalid batch bounds");
  const data=await(source??=readStudy());
  const {fields,draws}=data.spec;
  const raw=new ArrayBuffer((end-begin)*periods.length*nDraws*fields.length*8);
  const history=new Uint8Array((end-begin)*periods.length*nDraws*samples);
  const values=new DataView(raw);
  let previous,rig,checked=0,frames=0;
  try{
    for(let site=begin;site<end;site++){
      const pos=data.positions[site],g=data.terrains[pos.terrain];
      const file=modelFile(g,3);
      if(previous!==file){
        rig?.dispose();rig=null;
        rig=await foot(await binary(data,{site,k:3}));
        previous=file;
      }
      for(const [mode,[us,period]] of periods.entries()){
        for(let d=0;d<nDraws;d++){
          const verbose=d===0;
          const {summary,trace,windows}=rig.run(pos.launch,draws[d],us,true,verbose,period,true,true);
          if(verbose){
            if(trace.length!==600000/us+1||trace.at(-1).area!==summary.triangleM2||
              Math.max(...trace.map(frame=>frame.normalN))!==summary.peakN)throw new Error("Unexpected trace");
            for(let i=1;i<trace.length;i++)if(i%(period/us)){
              const f=trace[i],prev=trace[i-1];
              if(f.command[0]!==prev.command[0]||f.command[1]!==prev.command[1]||
                  f.torque[0]!==prev.torque[0]||f.torque[1]!==prev.torque[1])throw new Error("Early update");
            }
            frames+=trace.length;
          }
          if(windows.length!==samples||windows.at(-1)!==summary.flags)throw new Error("Missing observations");
          const row=(mode*(end-begin)+site-begin)*nDraws+d;
          for(let j=0;j<fields.length;j++){
            const value=summary[fields[j]];
            if(!Number.isFinite(value))throw new Error("Missing field");
            values.setFloat64((row*fields.length+j)*8,value,true);
          }
          history.set(windows,row*samples);
          checked++;
        }
        progress({checked,site,mode,begin,end});
      }
    }
  }finally{rig?.dispose();}
  return {study,begin,end,engine:data.spec.engine+" WASM",checked,frames,raw,history:history.buffer,
    layoutSha256:data.digest("layout.json"),checksumAvailable:Boolean(globalThis.crypto?.subtle)};
}
