// Floating-base inverse-dynamics residual, with the two ground reactions
// estimated from leg torques. This module never reads the imposed wrench,
// simulator contact lists, constraint forces or true accelerations.
export const damping=0.002;
export const velocityResolution=[.001,.01]; // m/s for translation, rad/s otherwise
const square=x=>x*x;

export function footProjection(){
  // J maps six joint velocities to the twist of the foot frame. Solve
  // (J J^T + λ²I) w = J r using a Cholesky factor shared by both readouts.
  const jac=new Float64Array(36),lower=new Float64Array(36);
  const result=new Float64Array(6);
  function prepare(linear,angular,first,nv){
    for(let i=0;i<6;i++){
      const rows=i<3?linear:angular;
      const start=(i%3)*nv+first;
      for(let k=0;k<6;k++)jac[6*i+k]=rows[start+k];
      for(let j=0;j<=i;j++){
        let v=i===j?square(damping):0;
        for(let k=0;k<6;k++)v+=jac[6*i+k]*jac[6*j+k];
        for(let k=0;k<j;k++)v-=lower[6*i+k]*lower[6*j+k];
        lower[6*i+j]=i===j?Math.sqrt(v):v/lower[6*j+j];
      }
    }
  }
  function solve(residual,first){
    for(let i=0;i<6;i++){
      let v=0;
      for(let k=0;k<6;k++)v+=jac[6*i+k]*residual[first+k];
      for(let k=0;k<i;k++)v-=lower[6*i+k]*result[k];
      result[i]=v/lower[6*i+i];
    }
    for(let i=5;i>=0;i--){
      let v=result[i];
      for(let k=i+1;k<6;k++)v-=lower[6*k+i]*result[k];
      result[i]=v/lower[6*i+i];
    }
    return result;
  }
  return {prepare,solve};
}

export function createObserver(mj,model,data,feet){
  const n=model.nv,dt=model.opt.timestep;
  if(n!==18||feet.length!==2||feet.includes(-1))throw new Error("Unexpected leg topology");
  const qvel=new Float64Array(n),residual=new Float64Array(n);
  const acceleration=Array(n).fill(0);
  const linear=new mj.DoubleBuffer(3*n),angular=new mj.DoubleBuffer(3*n);
  const product=new mj.DoubleBuffer(n);
  const joints=[6,12];
  const leg=feet.map(footProjection);
  const mass=model.body_subtreemass[0];
  const resolution=Array.from({length:n},(_,i)=>velocityResolution[i<3?0:1]);
  function before(){qvel.set(data.qvel);}
  function prepare(){
    // Called just after mj_step. The cached Jacobians, mass matrix, bias and
    // applied motor torques still correspond to the beginning of the interval.
    for(let i=0;i<2;i++){
      mj.mj_jacBody(model,data,linear,angular,feet[i]);
      leg[i].prepare(linear.GetView(),angular.GetView(),joints[i],n);
    }
  }
  function read(rounded,out){
    const vel=data.qvel;
    for(let j=0;j<n;j++){
      const v=resolution[j];
      const change=rounded?(Math.round(vel[j]/v)-Math.round(qvel[j]/v))*v:vel[j]-qvel[j];
      acceleration[j]=change/dt;
    }
    mj.mj_mulM(model,data,product,acceleration);
    const inertial=product.GetView();
    const bias=data.qfrc_bias,passive=data.qfrc_passive,motor=data.qfrc_actuator;
    const friction=model.dof_frictionloss,viscous=model.dof_damping;
    for(let j=0;j<n;j++){
      // Implicit damping in the Euler step, plus a Coulomb approximation.
      // Quantization affects the velocity difference only, not model terms.
      residual[j]=inertial[j]+bias[j]-passive[j]-motor[j]+
        dt*acceleration[j]*viscous[j]+Math.sign(qvel[j])*friction[j];
    }
    const left=leg[0].solve(residual,joints[0]);
    const right=leg[1].solve(residual,joints[1]);
    out.x=residual[0]-left[0]-right[0];
    out.y=residual[1]-left[1]-right[1];
    out.left=left[2];
    out.right=right[2];
    out.rawX=mass*acceleration[0];
    out.rawY=mass*acceleration[1];
  }
  function dispose(){product.delete();linear.delete();angular.delete();}
  return {before,prepare,read,dispose};
}
