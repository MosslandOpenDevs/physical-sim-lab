import loadMujoco from "@mujoco/mujoco";

let runtime;

export async function createExperiment(xml, { setupSeconds, insertionSeconds, timestep, retry = false }) {
  runtime ??= loadMujoco();
  const mujoco = await runtime;
  const model = mujoco.MjModel.from_xml_string(xml);
  const data = new mujoco.MjData(model);
  const observed = new mujoco.MjData(model);
  const actuator = name => mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_ACTUATOR.value, name);
  const alignment = actuator("alignment-offset-mm");
  const slackChange = actuator("slack-change-mm");
  const insertion = actuator("insert-mm");
  const insertGoal = model.actuator_ctrlrange[2 * insertion + 1];
  const geom = name => mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM.value, name);
  const plug = geom("Plug");
  const socketFaces = new Map([
    [geom("BoreNear"), "near wall"],
    [geom("BoreFar"), "far wall"],
    [geom("BoreTop"), "top wall"],
    [geom("BoreBottom"), "bottom wall"],
    [geom("BoreStop"), "backstop"],
  ]);
  const setupSteps = Math.round(setupSeconds / timestep);
  const finalStep = setupSteps + Math.round(insertionSeconds / timestep);
  const stop = geom("BoreStop");
  const mouth = geom("BoreNear");
  const modelObject = mujoco.mjtObj;
  const slide = mujoco.mj_name2id(model, modelObject.mjOBJ_JOINT.value, "insert");
  const slidePosition = model.jnt_qposadr[slide];
  const slideVelocity = model.jnt_dofadr[slide];
  const poll = Math.max(1, Math.round(0.01 / timestep));
  let step = 0;
  let phase = "Settling";
  let correctionStep = 0;
  let retries = 0;

  function observe() {
    // Refresh contact geometry at the integrated pose without changing solver state.
    observed.qpos.set(data.qpos);
    mujoco.mj_fwdPosition(model, observed);
  }

  function plugContacts() {
    observe();
    const contacts = observed.contact;
    const hits = [];
    try {
      for (let i = 0; i < contacts.size(); i++) {
        const contact = contacts.get(i);
        try {
          const [first, second] = contact.geom;
          const face = socketFaces.get(first === plug ? second : second === plug ? first : -1);
          if (face) hits.push({ face, point: Array.from(contact.pos) });
        } finally {
          contact.delete();
        }
      }
    } finally {
      contacts.delete();
    }
    return hits;
  }

  function runRecovery() {
    if (phase === "Inserting" && plugContacts().some(hit => hit.face !== "backstop")) {
      data.ctrl[insertion] = 0;
      phase = "Retracting";
    } else if (phase === "Retracting" && data.qpos[slidePosition] < 0.012) {
      data.ctrl[alignment] = 0;
      correctionStep = step;
      phase = "Aligning to datum";
    } else if (phase === "Aligning to datum" && step - correctionStep >= Math.round(0.65 / timestep)) {
      data.ctrl[insertion] = insertGoal;
      phase = "Retrying";
      retries++;
    }
  }

  return {
    mujoco, model, observed, setupSeconds,
    get elapsed() { return step * timestep; },
    get complete() { return step === finalStep; },
    reset({ offset, slack }) {
      mujoco.mj_resetData(model, data);
      data.ctrl[alignment] = offset;
      data.ctrl[slackChange] = slack;
      step = 0;
      phase = "Settling";
      retries = 0;
    },
    advanceTo(seconds) {
      const limit = Math.min(finalStep, Math.floor(seconds / timestep + 1e-9));
      while (step < limit) {
        if (step === setupSteps) {
          data.ctrl[insertion] = insertGoal;
          phase = "Inserting";
        }
        if (retry && step > setupSteps && step % poll === 0 && phase !== "Retrying") runRecovery();
        mujoco.mj_step(model, data);
        step++;
      }
    },
    observe,
    plugContacts,
    result() {
      const hits = plugContacts();
      const tip = observed.geom_xpos[3 * plug] + model.geom_size[3 * plug];
      const entrance = observed.geom_xpos[3 * mouth] - model.geom_size[3 * mouth];
      const target = observed.geom_xpos[3 * stop] - model.geom_size[3 * stop];
      return {
        depth: 1000 * Math.max(0, tip - entrance),
        seated: hits.some(hit => hit.face === "backstop") && Math.abs(tip - target) < 0.004
          && Math.abs(data.qvel[slideVelocity]) < 0.01,
        retries,
        phase,
      };
    },
    dispose() {
      observed.delete();
      data.delete();
      model.delete();
    },
  };
}
