// SI units internally. Each site combines a horizontal position and a yaw.
// All four configurations and both step sizes share the same 48 draws.
export const study="g1-foothold-v1";
export const modes=["Fixed","FixedUpright","Ankle","AnkleUpright"];
export const dtUs=[2000,1000],seeds=[1731,17,37],pitches=[40,20,10],angles=[0,30,60,90];
export const args=["Prior","Coverage","Linear","Height","State","Pitch40","Pitch20","Pitch10"];
export const nSites=2588,nDraws=48,nominal=[.15,0,-.30,0,0];
export const policyName={Fixed:"Locked ankle",FixedUpright:"Locked + upright",Ankle:"Ankle PD",AnkleUpright:"Ankle PD + upright"};
export const terrainName={flat:"Flat floor",edge:"Step edge",gap:"Gap",rail:"Narrow beam",island:"Stepping stone",tiles:"Offset slabs",ramp:"18° slope"};
export const predictorName={Prior:"Training average",Coverage:"Near-level samples",Linear:"Logistic regression",Height:"Height only",
  State:"Height + state",Pitch40:"40 mm · 28 points",Pitch20:"20 mm · 91 points",Pitch10:"10 mm · 325 points"};
export const outcomes=["Supported","Slid","Unstable","Missed or fell"];
export const causes=["Missed the surface or fell below it","Sole roll above 15°","Sole pitch above 25°",
  "Load tilt above 10°","Ankle reached a limit","Support triangle below 1 mm²","Travel above 40 mm"];
export const code=flags=>flags&1?3:flags&62?2:flags&64?1:0;
export const key=(name,seed)=>args.indexOf(name)<3?name:name+"-"+seed;
export const modelFile=(g,k)=>"models/"+g.name+(k>=2?"-ankle":"-fixed")+".mjb";
export const rigIndex=(us,k,site,draw)=>
  ((dtUs.indexOf(us)*4+k)*nSites+site)*nDraws+draw;
export function build(spec,layout,raw,flags){
  if(spec.study!==study||layout.study!==study||spec.sites!==nSites||spec.draws.length!==nDraws||
     spec.rows!==flags.byteLength||spec.rows!==nSites*nDraws*8||raw.byteLength!==nSites*80||
     spec.modes.join()!==modes.join()||spec.dtUs.join()!==dtUs.join()||
     spec.anglesDeg.join()!==angles.join()||spec.nominal.join()!==nominal.join())throw new Error("Invalid G1 support study");
  const initial=new DataView(raw);
  const positions=[],terrains={};
  for(const g of spec.terrains){
    if(layout.offsets[g.name]!==positions.length||g.x.length*g.y.length*4!==g.sites)
      throw new Error("Bad position list");
    const start=positions.length;
    terrains[g.name]={...g,start,block:g.sites/4};
    for(const yaw of angles)for(const [iy,y] of g.y.entries())for(const [ix,x] of g.x.entries()){
      const index=positions.length;
      positions.push({index,terrain:g.name,yaw,x,y,ix,iy,
        launch:Array.from({length:10},(_,i)=>initial.getFloat64(8*(index*10+i),true))});
    }
  }
  if(positions.length!==nSites||!flags.every(f=>f<128))throw new Error("Study is incomplete");
  return {spec,layout,flags,positions,terrains};
}
export const flag=(data,us,k,site,draw)=>data.flags[rigIndex(us,k,site,draw)];
export function summary(data,us,k,site){
  const start=rigIndex(us,k,site,0),counts=[0,0,0,0];
  for(let d=0;d<nDraws;d++)counts[code(data.flags[start+d])]++;
  return counts;
}
export function sitesOf(data,site){
  const point=data.positions[site],g=data.terrains[point.terrain];
  const first=g.start+angles.indexOf(point.yaw)*g.block;
  return data.positions.slice(first,first+g.block);
}
export const locate=(g,yaw,ix,iy)=>g.start+g.block*angles.indexOf(yaw)+iy*g.x.length+ix;
export function terrainHeight(g,x,y){
  if(g.slope)return x*Math.tan(g.slope);
  let z=-.50;
  for(const [x0,x1,y0,y1,h] of g.boxes)
    if(x>=x0-1e-10&&x<=x1+1e-10&&y>=y0-1e-10&&y<=y1+1e-10)z=Math.max(z,h);
  return z;
}
export function scan(g,site,pitch){
  if(!pitches.includes(pitch))throw new Error("Invalid height sensor");
  const radians=site.yaw*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians);
  const rows=240/pitch+1,cols=120/pitch+1,values=[],points=[];
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const u=(i*pitch-120)/1000,v=(j*pitch-60)/1000;
    const x=site.x+c*u-s*v,y=site.y+s*u+c*v,z=terrainHeight(g,x,y);
    values.push(z);points.push([x,y,z]);
  }
  return {values,points,rows,cols,pitch};
}
export function offset(data,site,pitch){
  const current=data.positions[site];
  return scan(data.terrains[current.terrain],current,pitch);
}
export function paired(data,a,b){
  const first=[0,0,0,0],second=[0,0,0,0],counts=[0,0,0,0],draws=[];
  const list=[];
  for(let d=0;d<nDraws;d++){
    const left=flag(data,a.us,a.k,a.site,d),right=flag(data,b.us,b.k,b.site,d);
    const group=Number(!left)+2*Number(!right);
    counts[group]++;
    first[code(left)]++;second[code(right)]++;
    draws.push([left,right]);
    if(group===1||group===2)list.push(d);
  }
  return {counts,first,second,draws,list};
}
