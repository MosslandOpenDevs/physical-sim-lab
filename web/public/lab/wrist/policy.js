import {decode,predict} from "../step/policy.js";
import {study as priorStudy} from "../step/protocol.js";
import {study,methods,temporal,windowAt} from "./protocol.js";

const width=48,n=25,heads=4,group=width/heads;
const block={
  "pre.weight":width,"pre.bias":width,"qkv.weight":3*width*width,"qkv.bias":3*width,
  "mix.weight":width*width,"mix.bias":width,"post.weight":width,"post.bias":width,
  "expand.weight":width*2*width,"expand.bias":2*width,"shrink.weight":2*width*width,"shrink.bias":width,
};
const expected={mean:151,std:151,position:25*width,"embed.weight":width*7,"embed.bias":width};
for(const layer of [0,1])for(const [key,size] of Object.entries(block))expected["blocks."+layer+"."+key]=size;
Object.assign(expected,{"final.weight":width,"final.bias":width,"pool.weight":width,"command.weight":width*2,"command.bias":2});

export function network(raw,method,manifest){
  if(manifest.study!==study||!methods.includes(method)||manifest.width!==width||
     manifest.heads!==heads||manifest.actionScaleMm!==3)
    throw new Error("Invalid wrist controller");
  if(!temporal(method)){
    const dense=decode("Regressor",raw,{study:priorStudy,actionScaleMm:3,widths:[155,128,96,64,2]});
    return input=>({command:predict(dense,"Regressor",input),pooling:null});
  }
  const params=Object.create(null);
  const view=new DataView(raw);
  let off=0;
  for(const [key,shape] of manifest.layout.temporal){
    if(!Object.hasOwn(expected,key)||key in params||shape.reduce((a,b)=>a*b,1)!==expected[key])
      throw new Error("Unknown tensor in attention model");
    const values=params[key]=new Float64Array(expected[key]);
    for(let j=0;j<values.length;j++){
      values[j]=view.getFloat32(off,true);off+=4;
    }
    if(!values.every(Number.isFinite))throw new Error("Invalid tensor");
  }
  if(off!==view.byteLength||Object.keys(params).length!==Object.keys(expected).length||
    params.std.some(v=>v<=0))throw new Error("Missing parameter");
  return input=>attention(input,params);
}

function linear(input,matrix,bias){
  const output=new Float64Array(bias?.length??1);
  let k=0;
  for(let i=0;i<output.length;i++){
    let r=bias?.[i]??0;
    for(let j=0;j<input.length;j++)r+=matrix[k++]*input[j];
    output[i]=r;
  }
  return output;
}
function normalize(x,gain,bias){
  let mu=0,v=0;
  for(let i=0;i<width;i++)mu+=x[i];
  mu/=width;
  for(let i=0;i<width;i++)v+=(x[i]-mu)**2;
  const scale=1/Math.sqrt(v/width+1e-5);
  return x.map((x,i)=>(x-mu)*scale*gain[i]+bias[i]);
}
function softmax(weights){
  const max=Math.max(...weights);
  let total=0;
  for(let i=0;i<weights.length;i++)total+=weights[i]=Math.exp(weights[i]-max);
  for(let i=0;i<weights.length;i++)weights[i]/=total;
  return weights;
}
function add(values,update){
  for(let i=0;i<width;i++)values[i]+=update[i];
  return values;
}
function attend(qkv,index){
  const result=new Float64Array(width);
  const dots=new Float64Array(n);
  const q=qkv[index];
  for(let head=0;head<heads;head++){
    const a=head*group;
    for(let j=0;j<n;j++){
      const other=qkv[j];
      let score=0;
      for(let d=a;d<a+group;d++)score+=q[d]*other[width+d];
      dots[j]=score/Math.sqrt(group);
    }
    softmax(dots);
    for(let j=0;j<n;j++){
      const values=qkv[j],p=dots[j];
      for(let d=a;d<a+group;d++)result[d]+=p*values[2*width+d];
    }
  }
  return result;
}

function attention(input,p){
  if(input.length!==151||!input.every(Number.isFinite))throw new Error("Invalid attention window");
  const norm=(x,k)=>normalize(x,p[k+".weight"],p[k+".bias"]);
  const dense=(x,k)=>linear(x,p[k+".weight"],p[k+".bias"]);
  const features=Float64Array.from(input,(v,i)=>Math.min(6,Math.max(-6,(v-p.mean[i])/p.std[i])));
  const clearance=features[150];
  const tokens=Array.from({length:n},(_,i)=>{
    const raw=features.slice(6*i,6*i+7);
    raw[6]=clearance;
    return add(dense(raw,"embed"),p.position.subarray(width*i,width*(i+1)));
  });
  for(const layer of [0,1]){
    const b="blocks."+layer+".";
    const qkv=tokens.map(x=>dense(norm(x,b+"pre"),b+"qkv"));
    for(const [i,x] of tokens.entries()){
      add(x,dense(attend(qkv,i),b+"mix"));
      const wide=dense(norm(x,b+"post"),b+"expand");
      for(let j=0;j<wide.length;j++)wide[j]/=1+Math.exp(-wide[j]);
      add(x,dense(wide,b+"shrink"));
    }
  }
  const values=tokens.map(x=>norm(x,"final"));
  const pooling=softmax(values.map(value=>dense(value,"pool")[0]));
  const pooled=new Float64Array(width);
  for(let i=0;i<n;i++)for(let j=0;j<width;j++)pooled[j]+=values[i][j]*pooling[i];
  const command=Array.from(dense(pooled,"command"),v=>Math.min(5,Math.max(-5,v*3)));
  return {pooling,command};
}

export function wristTrial(app,fixture,scenario,action,record=false,restore=-1){
  let input,pooling;
  const result=app.run(fixture,{mode:"probe",clocked:true,record,correct:observation=>{
    input=windowAt(observation.samples,observation.clearanceMm,scenario,restore);
    const decision=action(input);
    pooling=decision.pooling;
    return decision.command;
  }});
  const s=result.summary;
  s.errorMm=Math.hypot(s.shiftX+fixture.dxMm,s.shiftY+fixture.dyMm);
  return {...result,input,pooling,path:[]};
}
