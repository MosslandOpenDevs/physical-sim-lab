// Both fits share the same sensor features and signed output convention.
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
export const policies=["Fixed","Affine","Flow"];
export function predict(policy,weights,{centroidMm,loadN},bias=0){
  const center=centroidMm+bias;
  const sign=center>0?1:-1;
  if(policy==="Fixed")return -sign*3.5;
  const inputs=[Math.abs(center)-4,sign,(loadN-25)/25];
  let z=0;
  if(policy==="Affine"){
    z=dot(weights.affine,[...inputs,1]);
  }else if(policy==="Flow"){
    // A fixed latent of zero makes replay deterministic. Integrate the learned velocity field.
    for(let i=0;i<weights.steps;i++){
      let hidden=[...inputs,z,i/weights.steps];
      weights.layers.forEach(({weights:matrix,bias:intercept},j)=>{
        hidden=matrix.map((row,k)=>{
          const v=dot(row,hidden)+intercept[k];
          return j===weights.layers.length-1?v:v/(1+Math.exp(-v));
        });
      });
      z+=hidden[0]/weights.steps;
    }
  }else throw new Error("Unknown correction policy");
  return -sign*Math.min(8,Math.max(0,z+3.5));
}
