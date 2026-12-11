import loadMujoco from "@mujoco/mujoco";

let runtime;

export async function createExperiment(xml, { setupSeconds, insertionSeconds, timestep }) {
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
  let step = 0;

  function observe() {
    // Refresh contact geometry at the integrated pose without changing solver state.
    observed.qpos.set(data.qpos);
    mujoco.mj_fwdPosition(model, observed);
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
    },
    advanceTo(seconds) {
      const limit = Math.min(finalStep, Math.floor(seconds / timestep + 1e-9));
      while (step < limit) {
        if (step === setupSteps) data.ctrl[insertion] = insertGoal;
        mujoco.mj_step(model, data);
        step++;
      }
    },
    observe,
    plugContacts() {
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
    },
    dispose() {
      observed.delete();
      data.delete();
      model.delete();
    },
  };
}
