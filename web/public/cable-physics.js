import loadMujoco from "@mujoco/mujoco";

export async function createExperiment(xml, { setupSeconds, insertionSeconds, timestep }) {
  const mujoco = await loadMujoco();
  const model = mujoco.MjModel.from_xml_string(xml);
  const data = new mujoco.MjData(model);
  const observed = new mujoco.MjData(model);
  const actuator = name => mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_ACTUATOR.value, name);
  const alignment = actuator("alignment-offset-mm");
  const slackChange = actuator("slack-change-mm");
  const insertion = actuator("insert-mm");
  const insertGoal = model.actuator_ctrlrange[2 * insertion + 1];
  const setupSteps = Math.round(setupSeconds / timestep);
  const finalStep = setupSteps + Math.round(insertionSeconds / timestep);
  let step = 0;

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
      const limit = Math.min(finalStep, Math.floor(seconds / timestep));
      while (step < limit) {
        if (step === setupSteps) data.ctrl[insertion] = insertGoal;
        mujoco.mj_step(model, data);
        step++;
      }
    },
    observe() {
      // Refresh render geometry at the integrated pose without changing solver state.
      observed.qpos.set(data.qpos);
      mujoco.mj_fwdPosition(model, observed);
    },
    dispose() {
      observed.delete();
      data.delete();
      model.delete();
    },
  };
}
