// Supply the exact world forces and commanded joint torques to the native check.
import {once} from "node:events";
import {setup} from "./g1-balance-files.js";
import {angles,conditions,durations,impulses,phases,pulse,reference} from "./public/robots/balance/protocol.js";

const fixtures=[reference,...phases.flatMap((phaseMs,p)=>impulses.map((impulseNs,j)=>({
  phaseMs,impulseNs,durationMs:durations[(Math.floor(p/2)+j)%2],directionDeg:angles[(7*p+3*j)%16],
})))];
const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString("base64");
if(process.argv.includes("--grid")){
  console.log(JSON.stringify([reference,...conditions()].map(fixture=>({fixture,pulse:pulse(fixture)}))));
}else{
  const lab=await setup();
  try{
    const walk=process.argv.includes("--walk");
    for(const fixture of walk?[reference]:fixtures){
      const {summary,series,controls,targets,states}=lab.run(fixture,{record:true,commands:true,jointStates:walk});
      const positions=["pelvisX","pelvisY","pelvisZ"].map(k=>encode(series[k]));
      const row={fixture,summary,pulse:pulse(fixture),positions,controls:encode(controls),targets:encode(targets)};
      if(walk){
        row.states=encode(states);row.left=encode(series.leftN);row.right=encode(series.rightN);
      }
      if(!process.stdout.write(JSON.stringify(row)+"\n"))await once(process.stdout,"drain");
    }
  }finally{lab.dispose();}
}
