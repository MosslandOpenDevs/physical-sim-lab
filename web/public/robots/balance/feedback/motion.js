import {reference,settings,dt,lastStep} from "../protocol.js";

const count=lastStep+1;
const multiply=(a,b)=>[
  a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],
  a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],
  a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],
  a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0],
];
function rotate([w,x,y,z],[a,b,c]){
  const u=2*(y*c-z*b),v=2*(z*a-x*c),t=2*(x*b-y*a);
  return [a+w*u+y*t-z*v,b+w*v+z*u-x*t,c+w*t+x*v-y*u];
}

// Forward kinematics of one free pelvis and twelve hinges with zero local
// pivots and zero rest angles. No interpolation and no resimulation.
export function frames(samples,{names,parents,quat,axis,offset}){
  const n=names.length;
  if(n!==14)throw new Error("Unexpected torso or leg topology");
  const result=new Float32Array(count*n*7);
  const pos=[[0,0,0]],rot=[[1,0,0,0]];
  for(let frame=0;frame<count;frame++){
    const start=frame*n*7;
    pos[1]=[samples[0][frame],samples[1][frame],samples[2][frame]];
    rot[1]=[samples[3][frame],samples[4][frame],samples[5][frame],samples[6][frame]];
    for(let i=2;i<n;i++){
      const j=parents[i];
      const displacement=rotate(rot[j],offset[i]);
      pos[i]=displacement.map((x,k)=>x+pos[j][k]);
      const angle=samples[i+5][frame]/2;
      const hinge=[Math.cos(angle),...axis[i-1].map(x=>x*Math.sin(angle))];
      rot[i]=multiply(multiply(rot[j],quat[i]),hinge);
    }
    for(let i=0;i<n;i++){
      result.set(pos[i],start+3*i);
      result.set(rot[i],start+3*n+4*i);
    }
  }
  return result;
}
export function decode(metadata,buffer){
  const {version,frames:samples,columns,modes,stepSeconds,dtype,source}=metadata;
  if(version!==1||samples!==count||stepSeconds!==dt||dtype!=="<f8"||
    source.modelSha256!==settings.modelSha256||source.policySha256!==settings.policySha256||
    columns.length!==22||modes.join("/")!=="browser/torque/target/policy"||
    buffer.byteLength!==count*4*22*8||!columns.every(s=>/^[A-Za-z][A-Za-z0-9_]*$/.test(s)))
    throw new Error("Unexpected motion format");
  const runs={};
  for(const [i,mode] of modes.entries()){
    const fields=columns.map((_,j)=>new Float64Array(buffer,8*(i*22+j)*count,count));
    for(const [j,field] of fields.entries()){
      const missing=j>=19;
      if(!field.subarray(0,missing?lastStep:count).every(Number.isFinite)||
        (missing&&!Number.isNaN(field[lastStep])))throw new Error("Incomplete motion data");
    }
    const [pelvisX,pelvisY,pelvisZ]=fields;
    const tiltDeg=Float64Array.from(pelvisX,(_,j)=>
      Math.acos(Math.min(1,Math.max(-1,1-2*(fields[4][j]**2+fields[5][j]**2))))*180/Math.PI);
    const ref=runs.browser?.series;
    const deltaM=Float64Array.from(pelvisX,(x,j)=>ref?
      Math.hypot(x-ref.pelvisX[j],pelvisY[j]-ref.pelvisY[j],pelvisZ[j]-ref.pelvisZ[j]):0);
    const index=pelvisZ.findIndex(v=>v<settings.fallHeight);
    const cross=deltaM.findIndex(v=>v>.001);
    const summary={...reference,fallTime:index<0?null:index*dt,
      firstOver1mmS:cross<0?null:cross*dt,maxM:Math.max(...deltaM)};
    if(i){
      const expected=metadata.checks[mode];
      if(expected.fallS!==summary.fallTime||expected.firstOver1mmS!==summary.firstOver1mmS||
        Math.abs(expected.maxM-summary.maxM)>1e-10)throw new Error("Motion summary differs");
    }else if(index>=0)throw new Error("Expected an upright reference");
    const series={pelvisX,pelvisY,pelvisZ,tiltDeg,deltaM,leftN:fields[19],rightN:fields[20],commandRmseNm:fields[21]};
    runs[mode]={summary,fields,series};
  }
  return runs;
}

export function selectedCSV(info,runs,modes){
  const lines=[["label","mode","timeS",...info.columns,"tiltDeg","deltaM"].join(",")];
  for(const [i,mode] of modes.entries()){
    const {fields,series}=runs[mode];
    for(let j=0;j<count;j++){
      const values=fields.map(array=>Number.isNaN(array[j])?"":array[j]);
      lines.push([i?"B":"A",mode,(dt*j).toFixed(3),...values,series.tiltDeg[j],series.deltaM[j]].join(","));
    }
  }
  return lines.join("\n")+"\n";
}
