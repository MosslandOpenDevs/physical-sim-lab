import {learned,weightsFor} from "./protocol.js";
import {decode,predict} from "./policy.js";

// Timings include normalization, network inference and clipping. A sample is
// the average over a block of calls. Avoid interpreting timer quantization as
// per-sample jitter. Rotate policy order within every round.
// A 16-call pilot produced zero-duration blocks under a 1 ms browser clock.
// Use 128 corrections per block so every one-step method crosses several ticks.
export const timingPlan=Object.freeze({rounds:31,calls:128,warmup:128,stride:367});
export function stats(values){
  const x=values.slice().sort((a,b)=>a-b);
  if(!x.length||x.some(v=>!Number.isFinite(v)||v<0))throw new Error("Invalid timing samples");
  return {median:(x[Math.floor((x.length-1)/2)]+x[Math.floor(x.length/2)])/2,
    p95:x[Math.ceil(.95*x.length)-1],samples:values};
}
export async function benchmark(parameters,manifest,packets,onRound=()=>{},plan=timingPlan){
  const models={},setup={},first={},times={};
  const clock=()=>performance.now();
  let check=0;
  const infer=(name,p)=>{
    const v=predict(models[weightsFor(name)],name,packets[p*(plan.stride??1)%packets.length]);
    check+=v[0]-.75*v[1];
  };
  for(const name of learned){
    const key=weightsFor(name);
    if(!models[key]){
      const start=clock();
      models[key]=decode(key,parameters[key],manifest);
      setup[key]=clock()-start;
    }
    const start=clock();
    infer(name,0);
    first[name]=clock()-start;
    times[name]=[];
  }
  for(let i=0;i<plan.warmup;i++)for(const name of learned)infer(name,i);
  for(let block=0;block<plan.rounds;block++){
    for(let pos=0;pos<learned.length;pos++){
      const name=learned[(block+pos)%learned.length];
      const start=clock();
      for(let j=0;j<plan.calls;j++)infer(name,block*plan.calls+j);
      times[name].push((clock()-start)/plan.calls);
    }
    await onRound(block+1,plan.rounds);
  }
  if(!Number.isFinite(check))throw new Error("Invalid prediction");
  return {unit:"ms",plan,packets:packets.length,setup,first,check,
    results:Object.fromEntries(learned.map(k=>[k,stats(times[k])]))};
}
