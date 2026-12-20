// All lengths in the socket frame are millimetres. z increases into the socket.
import {corners} from "../probe/geometry.js";
export const families={square:[0,90],diamond:[45,135],skew:[0,60]};
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const edges=[];
for(let i=0;i<8;i++)for(const bit of [1,2,4])if(!(i&bit))edges.push([i,i|bit]);
const trim=x=>Math.abs(x)<1e-15?0:x;

export function aperture(family,c){
  if(!Object.hasOwn(families,family)||![.4,.7,.55,.85].includes(c))throw new Error("Unexpected aperture");
  const normals=families[family].map(a=>[trim(Math.cos(a*Math.PI/180)),trim(Math.sin(a*Math.PI/180))]);
  const half=normals.map(([u,v])=>5*(Math.abs(u)+Math.abs(v))+c);
  const [[a,b],[d,e]]=normals,det=a*e-b*d;
  const polygon=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
    const x=i*half[0],y=j*half[1];
    return [(e*x-b*y)/det,(a*y-d*x)/det];
  });
  return {family,clearanceMm:c,normals,half,polygon};
}

export function clipBox(center,basis){
  const box=corners(center,basis);
  const points=box.filter(p=>p[2]>=0&&p[2]<=30);
  for(const [i,j] of edges){
    const a=box[i],b=box[j];
    for(const z of [0,30]){
      if((a[2]-z)*(b[2]-z)>=0)continue;
      const t=(z-a[2])/(b[2]-a[2]);
      points.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z]);
    }
  }
  return points;
}

// The limiting vertex belongs to the occupied part of the plug, not its silhouette above the rim.
export function limitingFace(points,{normals,half}){
  let gap=null,point=null,normal=null,wall=null;
  for(const p of points){
    for(let j=0;j<2;j++){
      const [u,v]=normals[j],value=u*p[0]+v*p[1],g=half[j]-Math.abs(value);
      if(gap==null||g<gap){
        const sign=value<0?-1:1;
        gap=g;point=p;normal=[sign*u,sign*v];wall=[j,sign];
      }
    }
  }
  return {gap,point,normal,wall};
}

export function measure(center,basis,shape){
  const tip=center.map((v,i)=>v+20*basis[3*i+2]);
  const depth=tip[2],{gap}=limitingFace(clipBox(center,basis),shape);
  return {center,basis,tip,depth,gap,seated:depth>=24&&gap!==null&&gap>=0};
}

export function outcome({depth,gap,seated},samples){
  if(samples===101)return "held";
  if(seated)return "late";
  if(depth<24)return "shallow";
  return gap==null?"outside":"interference";
}

// Project the actual occupied vertices into a transverse convex footprint.
export function hull(points){
  const xy=points.map(([x,y])=>[x,y]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  if(xy.length<3)return xy;
  const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  const chain=vertices=>{
    const out=[];
    for(const p of vertices){
      while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=1e-12)out.pop();
      out.push(p);
    }
    out.pop();return out;
  };
  return [...chain(xy),...chain(xy.reverse())];
}
