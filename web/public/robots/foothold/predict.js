// Independently decode the CPU-trained float32 weights. The three spatial
// models have the same architecture. Only the measurements differ.
import {nominal,pitches} from "./protocol.js";

export function fullGrid({values,rows,cols,pitch}){
  if(values.length!==rows*cols||!pitches.includes(pitch)||rows!==240/pitch+1||cols!==120/pitch+1)
    throw new Error("Height grid mismatch");
  const out=[];
  const stride=pitch/10;
  for(let i=0;i<25;i++){
    const x=i/stride,l=Math.floor(x),r=Math.min(rows-1,l+1),a=x-l;
    const vertical=j=>values[l*cols+j]*(1-a)+values[r*cols+j]*a;
    for(let j=0;j<13;j++){
      const y=j/stride,lo=Math.floor(y),hi=Math.min(cols-1,lo+1),b=y-lo;
      out.push(vertical(lo)*(1-b)+vertical(hi)*b);
    }
  }
  return out;
}
export function features(name,scan){
  if(name.startsWith("Pitch")){
    if(scan.pitch!==Number(name.split("-")[0].slice(5)))throw new Error("Wrong resolution");
    return [...fullGrid(scan),...nominal];
  }
  if(scan.pitch!==40)throw new Error("Expected 7 by 4 heights");
  return [...scan.values,...nominal];
}
export function predictor(key,meta,raw){
  const spec=meta.weights[key];
  const state=spec?.pitch?meta.inputs[spec.pitch]:meta;
  const dims=key==="Linear"?[33,1]:meta.widths;
  const expected=spec?.pitch?[330,128,128,64,1]:[33,128,128,64,1];
  if(!spec||meta.widths.join()!==expected.join()||state.mean.length!==dims[0]||
    state.std.length!==dims[0]||!state.std.every(v=>v>0&&Number.isFinite(v))||!state.mean.every(Number.isFinite)||
    raw.byteLength!==4*spec.floats)throw new Error("Unexpected G1 predictor");
  const data=new DataView(raw);
  let pos=0;
  const take=n=>Float64Array.from({length:n},()=>{
    const x=data.getFloat32(4*pos++,true);
    if(!Number.isFinite(x))throw new Error("Invalid weight");
    return x;
  });
  const layers=dims.slice(1).map((width,i)=>({width,w:take(dims[i]*width),bias:take(width)}));
  if(pos!==spec.floats)throw new Error("Unexpected predictor size");
  return rawInput=>{
    if(rawInput.length!==dims[0]||!rawInput.every(Number.isFinite))throw new Error("Invalid height input");
    let x=Float64Array.from(rawInput,(v,i)=>{
      const d=Math.fround(Math.fround(Math.fround(v)-state.mean[i])/state.std[i]);
      return key.startsWith("Height-")&&i>=28?0:Math.max(-6,Math.min(6,d));
    });
    for(const {width,w,bias} of layers){
      const y=new Float64Array(width);
      let t=0;
      for(let i=0;i<width;i++){
        let total=bias[i];
        for(let j=0;j<x.length;j++)total+=x[j]*w[t++];
        y[i]=width===1?total:total/(1+Math.exp(-total));
      }
      x=y;
    }
    return 1/(1+Math.exp(-x[0]));
  };
}
