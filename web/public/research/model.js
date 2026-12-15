// One state for the chart, the link to the native demo, and sharing.
export const experiments = ["g1", "go2", "fr3"];
export const courses = ["reference", "slick", "fast"];

export function readChoice(params, rows) {
  const experiment = experiments.includes(params.get("case")) ? params.get("case") : "g1";
  const course = courses.includes(params.get("course")) ? params.get("course") : "reference";
  const {exitMs,fallMs} = rows.g1[course];
  function integer(key,min,max,unit,otherwise) {
    const values = params.getAll(key);
    const n = Number(values[0]);
    return values.length === 1 && /^\d{1,5}$/.test(values[0]) && n >= min && n <= max && n % unit === 0 ? n : otherwise;
  }
  return {
    experiment, course, ms: integer("ms",exitMs,fallMs,2,fallMs-2),
    deadline: integer("deadline",0,2600,2,500), phase: integer("phase",0,1750,250,250)
  };
}

export function writeChoice(url, state, lang, theme) {
  const {experiment, course, ms, deadline, phase} = state;
  const next = new URL(url);
  const keys = experiment === "g1" ? {course,ms} : experiment === "go2" ? {deadline} : {phase};
  next.search = new URLSearchParams({case:experiment, ...keys, lang, theme});
  return next;
}

export function cumulative(times) {
  const bins = Array(1301).fill(0);
  for (const ms of times) if (ms !== null) bins[ms / 2]++;
  for (let i = 1; i < bins.length; ++i) bins[i] += bins[i-1];
  return bins;
}

export function peak(row) {
  return row.lastN > row.earlyPeakN ? {us:row.lastUs, n:row.lastN} : {us:row.earlyPeakUs, n:row.earlyPeakN};
}

export function replay(state, readings) {
  const {experiment, course, ms, deadline, phase} = state;
  if (experiment === "g1") {
    return "../robots/slip/?" + new URLSearchParams({
      course, ...(course === "reference" ? {case:"after"} : {}), ms
    }) + "#replay";
  }
  if (experiment === "go2") {
    return "../robots/landing-grid/?height=40&roll=31&ms=1742&preset=example&base=reference&deadline=" + deadline;
  }
  const {us} = peak(readings.fr3[phase / 250]);
  const query = {family:"square",x:-3.2,c:0.4,seed:17,a:"straight-joints",b:"straight-both",
    ms:Math.floor(us/2000)*2,us,phase,frame:us,magnify:2};
  return "../lab/shapes/?" + new URLSearchParams(query) + "#replay";
}
