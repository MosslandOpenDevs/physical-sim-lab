import {learned,passes,study,weightsFor} from "./protocol.js";

export function decode(mode,raw,manifest){
  const width=[155,128,96,64,2];
  if(!learned.some(name=>weightsFor(name)===mode)||manifest.study!==study||
    manifest.actionScaleMm!==3||width.join()!==manifest.widths.join())
    throw new Error("Unsupported correction network");
  const view=new DataView(raw);
  let at=0;
  function take(size){
    const data=new Float32Array(size);
    for(let i=0;i<size;i++){
      const v=view.getFloat32(at,true);at+=4;
      if(!Number.isFinite(v))throw new Error("Non-finite parameter");
      data[i]=v;
    }
    return data;
  }
  const mean=take(151),std=take(151);
  if(std.some(x=>x<=0))throw new Error("Invalid scaling");
  const layers=width.slice(1).map((n,i)=>({matrix:take(n*width[i]),bias:take(n)}));
  if(view.byteLength!==at)throw new Error("Unknown binary layout");
  return {mode,mean,std,layers};
}

export function prepare({samples,clearanceMm},frozen=false){
  if(samples.length!==25||samples.some(s=>s.length<6)||!Number.isFinite(clearanceMm))throw new Error("Invalid window");
  // Copy only six wrist channels. At 2.070 s sample 19 becomes the last
  // available packet in the frozen regime. The physics trace is untouched.
  const values=new Float32Array(151);
  for(let i=0;i<25;i++){
    const row=samples[frozen&&i>19?19:i];
    for(let k=0;k<6;k++)values[6*i+k]=row[k];
  }
  values[150]=clearanceMm;
  if(!values.every(Number.isFinite))throw new Error("Invalid probe packet");
  return values;
}

function forward(layers,features){
  let x=features;
  for(const {matrix,bias} of layers){
    const result=new Float64Array(bias.length);
    let index=0;
    for(let i=0;i<bias.length;i++){
      let v=bias[i];
      for(let k=0;k<x.length;k++)v+=matrix[index++]*x[k];
      result[i]=bias.length===2?v:v/(1+Math.exp(-v));
    }
    x=result;
  }
  return x;
}
const clip=x=>Math.max(-5,Math.min(5,3*x));
export function predict(model,controller,values,path=null){
  if(!model||model.mode!==weightsFor(controller)||values.length!==151)
    throw new Error("Wrong network");
  const features=new Float64Array(155);
  for(let i=0;i<151;i++)
    features[i]=Math.max(-6,Math.min(6,(values[i]-model.mean[i])/model.std[i]));
  path?.push([0,0]);
  if(controller==="Regressor"){
    const out=forward(model.layers,features);
    path?.push([out[0]*3,out[1]*3]);
    return [clip(out[0]),clip(out[1])];
  }
  const count=passes(controller);
  for(let i=0;i<count;i++){
    const t=1-i/count;
    features[153]=t;
    features[154]=model.mode==="Flow"?0:t;
    const v=forward(model.layers,features);
    features[151]-=v[0]/count;
    features[152]-=v[1]/count;
    path?.push([features[151]*3,features[152]*3]);
  }
  return [clip(features[151]),clip(features[152])];
}

export function run(app,fixture,controller,model,{record=false,frozen=false,commands=false}={}){
  let values;
  const path=[];
  const correct=controller==="Repeat"?()=>[0,0]:controller==="Oracle"?
    ()=>[-fixture.dxMm,-fixture.dyMm]:
    observation=>{
      values=prepare(observation,frozen);
      return predict(model,controller,values,path);
    };
  const trial=app.run(fixture,{clocked:true,mode:"probe",correct,record,commands});
  return {...trial,path,values};
}
