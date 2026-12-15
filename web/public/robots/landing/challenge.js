import { createRehearsal } from "../physics.js";

export const protocol = {
  id: "go2-landing-v1",
  height: 0.40,
  rollDeg: 8,
  step: 0.002,
  duration: 3,
  hold: 0.40,
  minimumHeight: 0.16,
  maximumTiltDeg: 12,
  maximumSpeed: 0.14,
  maximumRotation: 0.55,
};

export const references = [
  { name: "Reference PD", kp:[34,34,34], kd:[2.4,2.4,2.4], offset:[0,0,0] },
  { name: "Damped PD", kp:[42,42,42], kd:[3,3,3], offset:[0,0,0] },

  { name: "Soft PD", kp:[18,18,18], kd:[2,2,2], offset:[0,0,0] },
  { name: "Zero torque", kp:[0,0,0], kd:[0,0,0], offset:[0,0,0] },
];

export function validateEntry(entry) {
  const expected = ["kd","kp","name","offset"];
  if (!entry || typeof entry !== "object" || Object.keys(entry).sort().join() !== expected.join()) {
    throw new Error("Expected name, kp, kd and offset");
  }
  if (typeof entry.name !== "string" || !/^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._-]{0,39}$/u.test(entry.name)) {
    throw new Error("Start with a letter or digit. Use up to 40 letters, digits, spaces or ._-");
  }
  for (const [key, low, high] of [["kp",0,100],["kd",0,10],["offset",-0.30,0.30]]) {
    const value=entry[key];
    if (!Array.isArray(value) || value.length!==3 || value.some(item=>!Number.isFinite(item)||item<low||item>high)) {
      throw new Error(key+" must contain three numbers between "+low+" and "+high);
    }
  }
  return entry;
}

export async function createLanding(bytes, entry) {
  return createLandingProbe(bytes, entry, protocol);
}

// The official entry point above never accepts a user-supplied launch.
export async function createLandingProbe(bytes, entry, {height,rollDeg}) {
  validateEntry(entry);
  if (!(Number.isFinite(height) && height>=0.36 && height<=0.80 &&
    Number.isFinite(rollDeg) && Math.abs(rollDeg)<=32)) throw new RangeError("Invalid launch pose");
  let axes;
  const trial = await createRehearsal(bytes,"landing",{
    initialPose:{height,rollDeg},
    controller({model,data}) {
      axes ??= Array.from({length:model.nu},(_,index)=>{
        const joint=model.actuator_trnid[2*index];
        return {q:model.jnt_qposadr[joint],v:model.jnt_dofadr[joint],home:model.key_ctrl[index]};
      });
      for (const [i,{q,v,home}] of axes.entries()) {
        const axis=i%3;
        const torque=entry.kp[axis]*(home+entry.offset[axis]-data.qpos[q])-entry.kd[axis]*data.qvel[v];
        data.ctrl[i]=Math.min(model.actuator_ctrlrange[2*i+1],Math.max(model.actuator_ctrlrange[2*i],torque));
      }
    },
  });
  let index, stableStart, fallen, metrics;
  function sample() {
    const {qpos,qvel}=trial.data;
    const tilt=Math.acos(Math.min(1,Math.max(-1,1-2*(qpos[4]**2+qpos[5]**2))))*180/Math.PI;
    const observation=trial.observe();
    fallen ||= observation.bodyOnFloor;
    const stable=observation.support===4 && observation.height>=protocol.minimumHeight
      && tilt<=protocol.maximumTiltDeg && Math.hypot(...qvel.slice(0,3))<=protocol.maximumSpeed
      && Math.hypot(...qvel.slice(3,6))<=protocol.maximumRotation;
    if (stable) stableStart ??= index;
    else stableStart=undefined;
    const held=stableStart!==undefined ? (index-stableStart)*protocol.step : 0;
    const complete=index===Math.round(protocol.duration/protocol.step);
    const valid=complete && !fallen && held+1e-9>=protocol.hold;
    metrics={time:index*protocol.step,support:observation.support,feet:observation.feet,tilt,held,fallen,complete,
      stable,stableStart,nonFoot:observation.bodyOnFloor,
      score:valid?stableStart*protocol.step:null,
      failure: complete&&!valid ? (fallen?"Non-foot floor contact":"No stable finish") : null};
  }
  function reset() {
    trial.reset();
    index=0;
    stableStart=undefined;
    fallen=false;
    sample();
  }
  reset();
  return {
    ...trial,reset,
    advanceTo(time) {
      const end=Math.min(Math.round(protocol.duration/protocol.step),Math.floor(time/protocol.step+1e-9));
      while (index<end) {
        index++;
        trial.advanceTo(index*protocol.step);
        sample();
      }
    },
    metrics:()=>metrics,
  };
}
