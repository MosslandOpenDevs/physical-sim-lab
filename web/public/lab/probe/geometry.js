// Socket coordinates in mm. The opening spans z=0..30 and has a square bore.
export const plugHalfWidth=5,plugHalfLength=20,wallDepth=30;
// Three low bits select the signs of x, y and z. Each edge is visited once.
const edges=[];
for(let i=0;i<8;i++)for(const bit of [1,2,4])if(!(i&bit))edges.push([i,i|bit]);

export function corners(center,basis){
  const out=[];
  for(let i=0;i<8;i++){
    const x=i&1?plugHalfWidth:-plugHalfWidth;
    const y=i&2?plugHalfWidth:-plugHalfWidth;
    const z=i&4?plugHalfLength:-plugHalfLength;
    out.push(center.map((c,j)=>c+x*basis[j*3]+y*basis[j*3+1]+z*basis[j*3+2]));
  }
  return out;
}

// A convex box clipped to a slab reaches its extreme X and Y coordinates at
// original corners or at edge/plane intersections. Ignore the part above the rim.
function visitInserted(points,add){
  for(const [x,y,z] of points)if(z>=0&&z<=wallDepth)add(x,y,z);
  for(const [i,j] of edges){
    const a=points[i],b=points[j];
    for(const plane of [0,wallDepth]){
      if((a[2]-plane)*(b[2]-plane)>=0)continue;
      const t=(plane-a[2])/(b[2]-a[2]);
      add(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),plane);
    }
  }
}

export function envelope(points,clearance){
  let radius=-Infinity;
  visitInserted(points,(x,y)=>{radius=Math.max(radius,Math.abs(x),Math.abs(y));});
  return radius===-Infinity?null:plugHalfWidth+clearance-radius;
}

// Orthographic silhouette of the part inside the bore. Retain z to identify
// the closest face even when a tilted tip clears the entrance itself.
export function projection(points){
  const visible=[];
  let extreme=null,radius=-Infinity,axis=0;
  visitInserted(points,(x,y,z)=>{
    const point=[x,y,z];
    visible.push(point);
    for(let i=0;i<2;i++)if(Math.abs(point[i])>radius){
      radius=Math.abs(point[i]);axis=i;extreme=point;
    }
  });
  const raw=visible.length?visible:points.slice(4);
  raw.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  function half(sorted){
    const out=[];
    for(const p of sorted){
      while(out.length>1){
        const a=out.at(-2),b=out.at(-1);
        if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0,-1);
  }
  return {hull:[...half(raw),...half(raw.reverse())],extreme,axis};
}

export function section(points,z=0){
  const cut=[];
  for(const [i,j] of edges){
    const a=points[i],b=points[j];
    if((a[2]<z)===(b[2]<z))continue;
    const t=(z-a[2])/(b[2]-a[2]);
    cut.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
  }
  if(cut.length<3)return [];
  const x=cut.reduce((sum,p)=>sum+p[0],0)/cut.length;
  const y=cut.reduce((sum,p)=>sum+p[1],0)/cut.length;
  return cut.sort((a,b)=>Math.atan2(a[1]-y,a[0]-x)-Math.atan2(b[1]-y,b[0]-x));
}

export function measurePose(center,basis,clearance){
  const tip=center.map((v,i)=>v+plugHalfLength*basis[3*i+2]);
  const margin=envelope(corners(center,basis),clearance);
  return {center,basis,tip,depth:tip[2],margin,seated:tip[2]>=24&&margin!==null&&margin>=0};
}
