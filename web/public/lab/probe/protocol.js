// Protocol keys are stable across the browser, trainer and CSVs.
export const clearances=[.25,.5,1];
export const testTimes=[15,25];
export const offsets=Array.from({length:17},(_,i)=>(i-8)*.5);
export const seeds=[1731,17,37];
export const learned=["Snapshot","Dwell","Axial","Sweep"];
export const policies=["Straight",...learned,"Ridge","Oracle"];

export function evaluationFixtures(){
  return clearances.flatMap(clearanceMm=>testTimes.flatMap(timeMs=>
    offsets.flatMap(dyMm=>offsets.map(dxMm=>({clearanceMm,timeMs,dxMm,dyMm})))));
}

function radicalInverse(index,base){
  let r=0,f=1;
  while(index>0){
    f/=base;
    r+=f*(index%base);
    index=Math.floor(index/base);
  }
  return r;
}

// A deterministic low-discrepancy design. Keep both coordinates off the test
// grid, even after rounding to micrometres, and never reuse a training pair.
export function fittingFixtures(excludeMicrometres=500){
  const rows=[],seen=new Set();
  let i=0;
  for(const split of ["train","validation"]){
    for(const clearanceMm of clearances)for(const timeMs of [10,20,30]){
      let remaining=split==="train"?512:64;
      while(remaining){
        i++;
        const [x,y]=[2,3].map(base=>Math.round(9000*radicalInverse(i,base)-4500));
        const key=x+"/"+y;
        if(x%excludeMicrometres===0||y%excludeMicrometres===0||seen.has(key))continue;
        seen.add(key);
        rows.push({id:i,split,clearanceMm,timeMs,dxMm:x/1000,dyMm:y/1000});
        remaining--;
      }
    }
  }
  return rows;
}
