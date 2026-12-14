import {seeds,evaluationFixtures} from "../step/protocol.js";

export {seeds};
export const study="fr3-wrist-v1";
export const methods=["Dense","DenseBurst","Attention","AttentionBurst"];
export const trained=methods.flatMap(method=>seeds.map(seed=>({method,seed})));
export const grid=evaluationFixtures();
export const cases={
  full:{start:25,length:0,label:"Full signal"},
  tail:{start:20,length:5,label:"Last 50 ms"},
  middle:{start:8,length:7,label:"Middle 70 ms"},
  long:{start:17,length:8,label:"Last 80 ms"},
};
export const delays=Array.from({length:13},(_,i)=>i*10);
export const added=delays.filter(ms=>![0,50,80].includes(ms));
export const delayKey=ms=>({0:"full",50:"tail",80:"long"})[ms]??"end"+ms;
export const delayFile=ms=>"duration/"+ms+"ms.csv";
export const restored=[20,21,22,23,24];
export const restoreFile=j=>"restore/"+j+".csv";
export const signals={...cases,...Object.fromEntries(added.map(ms=>[
  delayKey(ms),{start:25-ms/10,length:ms/10,label:ms+" ms"},
]))};
export const augmented=["DenseBurst","AttentionBurst"];
export const extended=s=>Object.hasOwn(signals,s)&&!Object.hasOwn(cases,s);
export const label={
  Dense:"MLP",DenseBurst:"MLP + outages",Attention:"Transformer",AttentionBurst:"Transformer + outages",
};
export const temporal=method=>method==="Attention"||method==="AttentionBurst";
export const signature=(method,seed)=>method+"-"+seed;
export const file=(method,seed)=>signature(method,seed).toLowerCase()+".bin";
export const stale=(scenario,j)=>j>=signals[scenario].start&&j<signals[scenario].start+signals[scenario].length;
export function windowAt(samples,clearanceMm,scenario,restore=-1){
  if(samples.length!==25||!Object.hasOwn(signals,scenario))throw new Error("Invalid wrist trial");
  if(restore!==-1&&(!Number.isInteger(restore)||!stale(scenario,restore)))
    throw new Error("Only a missing measurement can be restored");
  const input=new Float32Array(151);
  for(let j=0;j<25;j++){
    const i=stale(scenario,j)&&j!==restore?signals[scenario].start-1:j;
    for(let k=0;k<6;k++)input[6*j+k]=samples[i][k];
  }
  input[150]=clearanceMm;
  if(!input.every(Number.isFinite))throw new Error("Non-finite reading");
  return input;
}
export function fromFile(view,index,scenario){
  if(view.byteLength!==1228800||!Number.isInteger(index)||index<0||index>=1024)
    throw new Error("Wrong input data");
  const samples=[];
  for(let j=0;j<25;j++){
    samples.push(Array.from({length:6},(_,k)=>view.getFloat32(4*(150*index+6*j+k),true)));
  }
  return windowAt(samples,grid[index].clearanceMm,scenario);
}
