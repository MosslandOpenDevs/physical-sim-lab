// Compare the same 2 ms sample in each run, independently of plot alignment.
export function splitFrames(a,b){
  const result={contact:null,gap:null,depth:null};
  let touched=false;
  for(let i=0;i<Math.min(a.length,b.length);i++){
    const x=a[i],y=b[i];
    const left=x.load>.05,right=y.load>.05;
    touched ||= left||right;
    if(!touched)continue;
    if(left!==right)result.contact??=i;
    if(Math.abs(x.depth-y.depth)>=.001)result.gap??=i;
    if((x.depth>=.024)!==(y.depth>=.024))result.depth??=i;
  }
  return result;
}
