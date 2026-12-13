export const courseLength = 12;
export const hurdles = [3.2, 6.4, 9.4];
const offsets = [-0.035, 0, 0.035];
export const hurdleHeight = (height, index) => height + offsets[index];

export function buildRun(height, cautious) {
  let position = 0;
  let elapsed = 0;
  let falls = 0;
  let recovery = 0;
  const segments = [];
  function move(end, speed, phase, lift = 0) {
    const seconds = (end - position) / speed;
    segments.push({ start: elapsed, end: elapsed + seconds, from: position, to: end, phase, lift, falls, recovery });
    position = end;
    elapsed += seconds;
  }
  hurdles.forEach((hurdle, index) => {
    const actualHeight = hurdleHeight(height, index);
    const speed = cautious ? 0.92 : 1.65;
    move(hurdle - 0.67, 1.65, "Approach");
    move(hurdle + 0.58, speed, cautious ? "Controlled step" : "Maintain pace", actualHeight);
    const demand = actualHeight * speed ** 2;
    if (demand > 0.57) {
      const seconds = 2.1;
      falls++;
      segments.push({ start: elapsed, end: elapsed + seconds, from: position, to: position,
        phase: "Fall and recover", lift: 0, falls, recovery });
      recovery += seconds;
      elapsed += seconds;
    }
  });
  move(courseLength, 1.65, "Finish straight");
  return { segments, finish: elapsed, falls, recovery };
}

export function sample(run, time) {
  const segment = run.segments.find(item => time < item.end);
  if (!segment) return { position: courseLength, phase: "Finished", lift: 0, tilt: 0,
    walking: false, falls: run.falls, recovery: run.recovery, finish: run.finish };
  const fraction = Math.max(0, (time - segment.start) / (segment.end - segment.start));
  const stopped = segment.phase === "Fall and recover";
  return {
    position: segment.from + (segment.to - segment.from) * fraction,
    phase: segment.phase,
    lift: segment.lift * Math.sin(Math.PI * fraction),
    tilt: stopped ? Math.sin(Math.PI * fraction ** 0.44) * 1.46 : 0,
    walking: !stopped,
    falls: segment.falls, recovery: segment.recovery + (stopped ? time - segment.start : 0), finish: null,
  };
}
