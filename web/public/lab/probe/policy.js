import {learned,policies} from "./protocol.js";

const bound=x=>Math.max(-5,Math.min(5,x));

// All weights are fixed-length little-endian arrays, never executable input.
export function decodePolicy(mode,buffer,manifest){
  const flow=learned.includes(mode);
  if(!flow&&mode!=="Ridge")throw new Error("Invalid learned controller");
  const view=new DataView(buffer);
  let offset=0;
  function read(length){
    const data=Float32Array.from({length},()=>{
      const x=view.getFloat32(offset,true);
      offset+=4;
      if(!Number.isFinite(x))throw new Error("Invalid network parameter");
      return x;
    });
    return data;
  }
  const mean=read(151),std=read(151),layers=[];
  if(std.some(v=>v<=0))throw new Error("Invalid normalization");
  const shape=flow?[154,128,96,64,2]:[151,2];
  if(flow&&(manifest.flowSteps!==16||manifest.actionScaleMm!==3||
    manifest.flowWidths.join("/")!==shape.join("/")))throw new Error("Unsupported flow model");
  for(let i=1;i<shape.length;i++){
    layers.push({matrix:read(shape[i-1]*shape[i]),bias:read(shape[i])});
  }
  if(offset!==view.byteLength)throw new Error("Unexpected parameter count");
  return {mode,mean,std,layers};
}

function forward(layers,x){
  for(const {matrix,bias} of layers){
    const y=new Float64Array(bias.length);
    for(let i=0;i<y.length;i++){
      let z=bias[i];
      for(let j=0;j<x.length;j++)z+=matrix[i*x.length+j]*x[j];
      y[i]=y.length===2?z:z/(1+Math.exp(-z));
    }
    x=y;
  }
  return x;
}

export function infer(model,{samples,clearanceMm}){
  if(samples.length!==25||!Number.isFinite(clearanceMm))throw new Error("Incomplete force window");
  const {mean,std,layers,mode}=model;
  const flow=mode!=="Ridge";
  const x=new Float64Array(flow?154:151);
  for(let i=0;i<151;i++){
    const masked=mode==="Snapshot"&&i>=6||mode==="Axial"&&i%6!==2;
    const raw=i===150?clearanceMm:masked?0:samples[Math.floor(i/6)][i%6];
    if(!Number.isFinite(raw))throw new Error("Invalid sensor value");
    x[i]=Math.max(-6,Math.min(6,(Math.fround(raw)-mean[i])/std[i]));
  }
  if(!flow)return Array.from(forward(layers,x),bound);
  for(let i=0;i<16;i++){
    x[153]=i/16;
    const velocity=forward(layers,x);
    x[151]+=velocity[0]/16;
    x[152]+=velocity[1]/16;
  }
  return [bound(x[151]*3),bound(x[152]*3)];
}

export function motion(controller){
  if(!policies.includes(controller))throw new Error("Unknown correction policy");
  if(controller==="Straight")return "direct";
  return controller==="Snapshot"||controller==="Dwell"?"hold":"probe";
}

// The Oracle is the only benchmark reference that receives the fixture error.
export function evaluate(probe,fixture,controller,models,record=false,commands=false){
  const predictions=[];
  let correct=null;
  if(controller==="Oracle"){
    correct=()=>[-fixture.dxMm,-fixture.dyMm];
  }else if(controller!=="Straight"){
    const selected=models[controller];
    if(!selected?.length||selected.some(m=>m.mode!==controller))throw new Error("Missing controller weights");
    correct=observation=>{
      for(const model of selected)predictions.push(infer(model,observation));
      return [0,1].map(i=>predictions.reduce((s,p)=>s+p[i],0)/predictions.length);
    };
  }
  const trial=probe.run(fixture,{mode:motion(controller),record,correct,commands});
  return {...trial,predictions};
}
