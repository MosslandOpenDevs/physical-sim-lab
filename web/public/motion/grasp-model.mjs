// SO-101 joint origins and nominal bounds (mm / rad).
// https://github.com/TheRobotStudio/SO-ARM100/blob/main/Simulation/SO101/so101_new_calib.urdf
// The recordings contain normalised servo positions. This kinematic replay
// cannot recover a particular unit's zero offsets or its camera calibration.
const PI = Math.PI;
const frames = [
  [[38.835, 0, 62.4], [PI, 0, -PI], 1.91986],
  [[-30.399, -18.278, -54.2], [-PI / 2, -PI / 2, 0], 1.74533],
  [[-112.57, -28, 0], [0, 0, PI / 2], 1.69],
  [[-134.9, 5.2, 0], [0, 0, -PI / 2], 1.65806],
  [[0, -61.1, 18.1], [PI / 2, .04868, PI], 2.79253],
  [[-7.9, -.218, -98.127], [0, PI, 0], 0]
];
const plus = (a,b) => a.map((v,i) => v+b[i]);
const mix = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const median = values => [...values].sort((a,b) => a-b)[values.length >> 1];
function turn(v,axis,angle) {
  const a = (axis+1)%3, b = (axis+2)%3, c = Math.cos(angle), s = Math.sin(angle);
  const q = v.slice();
  q[a] = c*v[a]-s*v[b];
  q[b] = s*v[a]+c*v[b];
  return q;
}
const apply = (axes,v) => v.map((_,i) => axes[0][i]*v[0]+axes[1][i]*v[1]+axes[2][i]*v[2]);

export function armPose(joints) {
  if (!Array.isArray(joints) || joints.length !== 6 || !joints.every(Number.isFinite)) {
    throw new TypeError('Expected six finite joint readings');
  }
  const basis = [[1,0,0],[0,1,0],[0,0,1]];
  let axes = basis, end = [0,0,0];
  const nodes = [];
  for (const [j,[origin,angles,limit]] of frames.entries()) {
    end = plus(end,apply(axes,origin));
    nodes.push(end);
    const swing = (j === 4 ? .04868 : 0)+joints[j]*.01*limit;
    axes = basis.map(unit => apply(axes,angles.reduce((v,r,a) => turn(v,a,r),turn(unit,2,swing))));
  }
  return {nodes, tip:end, across:axes[0], up:axes[2]};
}

// A red-mask observation stores centroid, pixel area and integer bounding box.
// Only the fixed view can establish the final location on the table.
export function qualified(box, wrist=false) {
  if (!Array.isArray(box) || box.length !== 7 || !box.every(Number.isFinite)) return false;
  const [u,v,area,,,w,h] = box;
  return area >= (wrist ? 700 : 126) && area <= (wrist ? 35000 : 1180) &&
    Math.min(w,h) >= (wrist ? 17 : 8) && Math.max(w,h) <= (wrist ? 265 : 58) &&
    u >= 0 && u < 640 && v >= 0 && v < 480;
}
const inBin = ([u,v]) => u > 332 && u < 464 && v > 48 && v < 237;
// Finger alignment is constrained across the image. The contact depth
// along the fingers varies even with a fixed wrist camera.
const candidate = b => b && b[2] > 7300 && Math.abs(b[0]-359) < 34 && b[1] > 248 && b[1] < 417;
const follows = (b,lock) => !!(candidate(b) && lock && distance(b,lock)<45 &&
    b[2] > lock[2]*.52 && b[2] < lock[2]*1.8);
const xy = b => b && b.slice(0,2);
const elapsed = (a,b,fps) => (a-b)/fps;
const floorPoint = ([u,v]) => [207-(v-174)*.89,90-(u-212)*.89,11];

export function analyse(record, {mode='both', mask=null}={}) {
  if (!record || !['fixed','both'].includes(mode) || (mask!==null &&
      (!Array.isArray(mask) || mask.length!==2 || !mask.every(Number.isInteger) || mask[0]<0 || mask[0]>=mask[1]))) {
    throw new TypeError('Invalid observation mode or frame interval');
  }
  const {rate,frames:input} = record;
  if (!Number.isFinite(rate) || rate < 5 || rate > 240 || !Array.isArray(input) || !input.length) {
    throw new TypeError('Missing samples or unsupported time base');
  }
  const events = {}, rows = [], startSamples = [], landingWindow = [];
  const wait = n => Math.ceil(n * rate);
  const mark = (name,i) => { events[name] ??= i; };
  let origin, point, heldStart, riseBase, target, lastSeen = -Infinity, lost = false;
  let closing = false, previous = Infinity, low = Infinity, stable = 0;
  let peak = 0, widerAt, wristLock;
  let lastAtOrigin=-Infinity,lastAtWrist=-Infinity,departing=0;
  const settling=[];
  let gripped = false, rising = false, released = false, landed = false;
  let onset, releaseTip, departure, suspended = false;
  for (const [i,entry] of input.entries()) {
    const hidden = mask && i >= mask[0] && i < mask[1];
    const fixed = !hidden && qualified(entry.fixed) ? entry.fixed : null;
    const wrist = !hidden && mode !== 'fixed' && qualified(entry.wrist,true) ? entry.wrist : null;
    const {tip,nodes,across,up} = armPose(entry.joints);
    const gap = entry.joints[5];
    if (!origin && fixed && !inBin(fixed)) {
      startSamples.push(fixed);
      if (startSamples.length >= wait(.18)) {
        origin = [0,1].map(k => median(startSamples.map(v => v[k])));
      }
    }
    const home = origin || xy(fixed);
    if(fixed && origin && distance(fixed,origin)<25)lastAtOrigin=i;
    const tableEvidence=origin && (fixed?lastAtOrigin===i:
      !hidden && mode!=='fixed' && i-lastAtOrigin<=wait(.25) && candidate(wrist));
    if (gap > 38 && !gripped && !released) {
      widerAt ??= i;
      peak = Math.max(peak,gap);
      if(gap>49)mark('open',i);
      closing = true;
      low = Infinity;
      onset = undefined;
    }
    if (closing && gap < 33 && peak-gap >= 12 && gap < previous-.2 && !gripped && !released) {
      onset ??= i;
    }
    if (onset !== undefined && !gripped && !released && gap < 31 && gap > 10 &&
        tip[2] < 38 && tableEvidence &&
        distance(tip,floorPoint(origin))<52 && (mode === 'fixed' || candidate(wrist))) {
      if(mode!=='fixed'){
        if(settling.some(p=>distance(p,wrist)>14)){
          stable=0;settling.length=0;
        }
        settling.push(wrist);
      }
      stable++;
      if (stable >= wait(.09)) {
        if(mode!=='fixed')wristLock=[0,1,2].map(k=>median(settling.map(box=>box[k])));
        mark('open',widerAt);
        gripped = true;
        heldStart = i;
        riseBase = tip[2];
        mark('grip',i);
      }
    } else {
      stable=0;settling.length=0;
    }
    if (!gripped && !released && gap < 7) {
      closing = false;
      onset = widerAt = undefined;
      peak = 0;
    }
    const rise = gripped ? Math.max(0,tip[2]-riseBase) : 0;
    const tracks = follows(wrist,wristLock);
    if (gripped) {
      low = Math.min(low,gap);
      if (fixed || tracks) lastSeen = i;
      if (tracks)lastAtWrist=i;
      if (!rising && rise > 19 && fixed && distance(fixed,origin) > 6 && (tracks || mode === 'fixed')) {
        rising = true;
        mark('lift',i);
      }
      if (rising && elapsed(i,lastSeen,rate) > .19) {
        lost = true;
        suspended = true;
      }
      const transverse = rows[heldStart]?.tip[1]-tip[1];
      if (rising && rise > 27 && (fixed && distance(fixed,origin)>51 || tracks && tip[1]<35 && transverse>30)) {
        mark('carry',i);
      }
      // A small opening can release the payload too. Require a change
      // relative to the locked region and a destination observation.
      const slipsFree=gap>=low+4 && wrist && !tracks && i-lastAtWrist<=wait(.16) &&
        wristLock && wrist[2]<wristLock[2]*.62 && distance(wrist,wristLock)>42 &&
        fixed && inBin(fixed) && distance(floorPoint(fixed),tip)<85;
      departing=rising && slipsFree ? departing+1 : 0;
      if (rising && ((gap > low+13 && gap > previous) || departing >= wait(.06))) {
        mark('release',i);
        released = true;
        gripped = false;
        releaseTip = point || tip;
        departure = i;
      } else if (gap < 7 || (!rising && gap > low+16)) {
        gripped = false;
        closing = false;
        lost = true;
        suspended = true;
      }
    }
    const evidence = fixed && tracks ? 'pair' : fixed ? 'fixed' : tracks ? 'wrist' : 'none';
    // Once the attachment evidence is lost, a stationary block in the bin
    // establishes an endpoint, never the missing part of its route.
    if (released && !landed) {
      if (fixed && inBin(fixed) && !tracks) {
        landingWindow.push(fixed);
        if (landingWindow.length > wait(.40)) landingWindow.shift();
        if (landingWindow.length === wait(.40)) {
          const p = [0,1].map(k => median(landingWindow.map(v => v[k])));
          if (landingWindow.every(v => distance(p,v) <= 4)) {
            target = p;
            landed = true;
            suspended = false;
            mark('rest',i);
          }
        }
      } else landingWindow.length = 0;
    }
    let status = landed ? 'rest' : released ? 'release' :
      rising ? events.carry != null ? 'carry' : 'lift' : gripped ? 'grip' : 'reach';
    let source = fixed ? 'fixed' : 'none';
    if (gripped) {
      const correction = floorPoint(origin);
      const seed = rows[heldStart]?.tip || tip;
      const tight = Math.max(0,1-rise/29);
      point = [tip[0]+(correction[0]-seed[0])*tight,tip[1]+(correction[1]-seed[1])*tight,11+rise];
      source = tracks ? fixed ? 'pair' : 'wrist' : fixed ? 'fixed' : 'coast';
      if (suspended) point = null;
    } else if (landed) {
      point = fixed && inBin(fixed) && distance(fixed,target)<13 ? floorPoint(target) : null;
      if (!point) status = 'unknown';
    } else if (released) {
      // Impact timing and bounce are not measured. Show a distinct estimate
      // while waiting for the fixed camera to establish a stable endpoint.
      const dt = elapsed(i,departure,rate);
      if (fixed && inBin(fixed) && dt > .075) {
        const floor = floorPoint(fixed);
        const time = Math.sqrt(2*Math.max(0,releaseTip[2]-11)/9810);
        const u = Math.min(1,dt/Math.max(.12,time));
        point = mix(releaseTip,floor,u*u);
        source = u < 1 ? 'fall' : 'fixed';
      } else {
        source = 'none';
        point = null;
      }
    } else point = fixed && home && distance(fixed,home)<32 ? floorPoint(home) : null;
    if (suspended || (!point && !released) || (gripped && !fixed && !tracks)) {
      status = 'unknown';
    }
    if (status === 'unknown') {
      point = null;
      source = 'none';
    }
    rows.push({i,tip,nodes,across,up,gap,evidence,source,fixed,wrist,point,status,gripped,rise,hidden:!!hidden});
    previous = gap;
  }
  const passage = rows.filter(r => r.i>=events.lift && r.i<events.release);
  const count = test => passage.filter(test).length;
  const coverage = {
    total: passage.length,
    withoutFixed: count(row => !row.fixed),
    wristOnly: count(row => row.source==='wrist' && !!row.point),
    unknown: count(row => !row.point)
  };
  const continuous = landed && !lost && coverage.total>0 && coverage.unknown===0;
  return {rows,events,rate,origin,target,continuous,landed,coverage};
}
