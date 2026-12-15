// The controller sees a fixed-size sensor array. It receives no geometry or labels.
const widths=[500,128,96,64,2];
const clamp=(x,limit)=>Math.min(limit,Math.max(-limit,x));
export function observe(packet,mode,freeze=0){
  if(packet.length!==500||!["joints","both"].includes(mode)||![0,50].includes(freeze))
    throw new Error("Invalid observation");
  const x=Float32Array.from(packet);
  for(let t=0;t<25;t++){
    if(mode==="joints")x.fill(0,t*20,t*20+6);
    else if(freeze&&t>=20)x.copyWithin(t*20,19*20,19*20+6);
  }
  if(!x.every(Number.isFinite))throw new Error("Invalid sensor data");
  return x;
}

export function decode(bytes,signals){
  const buf=new DataView(bytes);
  if(!["joints","both"].includes(signals)||bytes.byteLength!==4*widths.slice(1).reduce((v,m,i)=>v+(widths[i]+1)*m,1000))
    throw new Error("Incorrect model layout");
  const w=Float64Array.from({length:bytes.byteLength/4},(_,i)=>buf.getFloat32(4*i,true));
  if(!w.every(Number.isFinite)||!w.subarray(500,1000).every(s=>s>0))throw new Error("Invalid coefficients");
  if(signals==="joints"){
    for(let i=0;i<500;i++)if(i%20<6&&(w[i]!==0||w[i+500]!==1))throw new Error("Unmasked wrist");
  }
  return (packet,freeze)=>{
    let x=Float64Array.from(observe(packet,signals,freeze),(v,i)=>clamp((v-w[i])/w[i+500],6));
    let offset=1000;
    for(const m of widths.slice(1)){
      const y=new Float64Array(m),bias=offset+m*x.length;
      for(let i=0;i<m;i++){
        let z=0;
        for(let j=0;j<x.length;j++)z+=x[j]*w[offset++];
        z+=w[bias+i];
        y[i]=m===2?clamp(z,5):z/(1+Math.exp(-z));
      }
      offset+=m;x=y;
    }
    if(!x.every(Number.isFinite))throw new Error("Invalid correction");
    return Array.from(x);
  };
}
