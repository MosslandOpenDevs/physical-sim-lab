// A module worker does not inherit a page's import map.
async function loadMujoco() {
  const {default:load}=await import(typeof WorkerGlobalScope==="undefined"
    ? "@mujoco/mujoco" : "../vendor/mujoco.js");
  return load();
}

const stepSeconds = 0.002;
const smooth = x => { const t = Math.min(1,Math.max(0,x)); return t*t*(3-2*t); };
let runtime;

export const demos = {
  crouch: { robot: "go2", title: "Go2 · Stand and crouch", duration: 4 },
  landing: { robot: "go2", title: "Go2 · Land and stabilize", duration: 3 },
  push: { robot: "fr3", title: "FR3 · Push a parcel", duration: 3.5 },
  sweep: { robot: "fr3", title: "FR3 · Free-space sweep", duration: 3.5 },
};

export async function createRehearsal(bytes, name, { controller, initialPose } = {}) {
  const spec = demos[name];
  runtime ??= loadMujoco();
  const mujoco = await runtime;
  const vfs = new mujoco.MjVFS();
  const file = spec.robot + ".mjb";
  let model;
  try {
    vfs.addBuffer(file, bytes);
    model = mujoco.MjModel.mj_loadModel(file,vfs);
  } finally {
    vfs.delete();
  }
  const data = new mujoco.MjData(model);
  const go2 = spec.robot === "go2";
  const id = (type, label) => mujoco.mj_name2id(model, mujoco.mjtObj[type].value, label);
  const geom = label => id("mjOBJ_GEOM",label);
  const floor = geom("floor");
  const cube = geom("parcel");
  const table = geom("table");
  const feet = ["FL","FR","RL","RR"].map(geom);
  const home = Array.from(model.key_ctrl);
  const actuated = Array.from({ length:model.nu }, (_, axis) => {
    const joint=model.actuator_trnid[2*axis];
    return { q:model.jnt_qposadr[joint], v:model.jnt_dofadr[joint] };
  });
  let step, struck, startParcel;

  function readContacts() {
    const items=data.contact;
    let mask=0;
    let bodyOnFloor = false;
    try {
      for (let i=0;i<items.size();i++) {
        const contact=items.get(i);
        try {
          const [a,b]=contact.geom;
          if (go2) {
            const foot=a===floor?b:b===floor?a:-1;
            const slot=feet.indexOf(foot);
            if (foot >= 0 && slot !== -1) mask |= 1 << slot;
            else if (foot >= 0) bodyOnFloor = true;
          } else if (a === cube || b === cube) {
            const other = a === cube ? b : a;
            if (other !== floor && other !== table) struck = true;
          }
        } finally { contact.delete(); }
      }
    } finally { items.delete(); }
    return { support: (mask&1)+((mask>>1)&1)+((mask>>2)&1)+(mask>>3), feet:mask, bodyOnFloor };
  }

  function reset() {
    mujoco.mj_resetDataKeyframe(model,data,0);
    if (name==="landing") data.qpos[2]+=0.13;
    if (initialPose) {
      data.qpos[2] = initialPose.height;
      const half = initialPose.rollDeg * Math.PI / 360;
      data.qpos.set([Math.cos(half), Math.sin(half), 0, 0], 3);
    }
    step=0;
    struck=false;
    mujoco.mj_forward(model,data);
    startParcel=go2?null:Array.from(data.geom_xpos.slice(3*cube,3*cube+3));
  }

  function advanceTo(seconds) {
    const end=Math.round(Math.min(spec.duration,seconds)/stepSeconds);
    while (step<end) {
      const t=step*stepSeconds;
      if (controller) controller({ time: t, model, data, task: name });
      else if (go2) {
        const crouch=name==="crouch"?smooth((t-0.65)/0.85)*(1-smooth((t-2.1)/0.9)):0;
        for (const [i,{q,v}] of actuated.entries()) {
          const target=home[i]+crouch*[0,0.23,-0.46][i%3];
          data.ctrl[i]=34*(target-data.qpos[q])-2.4*data.qvel[v];
        }
      } else {
        data.ctrl[0]=(name==="push"?0.70:-0.70)*smooth((t-0.24)/1.95);
      }
      if (!go2 && step % 5 === 0) readContacts();
      mujoco.mj_step(model,data);
      step++;
    }
    mujoco.mj_fwdPosition(model,data);
  }

  function observe() {
    const contacts=readContacts();
    const displacement=go2?0:Math.hypot(...startParcel.map((value,i)=>data.geom_xpos[3*cube+i]-value));
    return { elapsed:step*stepSeconds,...contacts,height:go2?data.qpos[2]:0,struck,displacement };
  }

  reset();
  return { mujoco, model, data, spec, reset, advanceTo, observe,
    dispose(){data.delete();model.delete();} };
}
