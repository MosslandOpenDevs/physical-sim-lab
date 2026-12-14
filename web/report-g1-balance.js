import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {root,sha256} from "./g1-balance-files.js";
import {angles,category,durations,endpointGap,impulses,key,parse,phases,support} from "./public/robots/balance/protocol.js";

const table=await readFile(new URL("sweep.csv",root),"utf8");
const meta=JSON.parse(await readFile(new URL("protocol.json",root)));
assert.equal(sha256(table),meta.sha256);
const map=parse(table),all=Array.from(map.values());
const upright=row=>row.fallTime===null&&!row.unstable;
const count=(rows,condition)=>rows.filter(condition).length;
const values=rows=>{
  const sorted=rows.slice().sort((a,b)=>a-b),n=sorted.length;
  return {n,median:(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2,
    p95:sorted[Math.ceil(.95*n)-1],max:sorted.at(-1)};
};
const readout=(rows,k)=>values(rows.map(r=>r[k]));
const breakdown=(rows,k,choices)=>choices.map(value=>count(rows,r=>r[k]===value&&upright(r)));
const result={};
for(const durationMs of durations){
  const rows=all.filter(r=>r.durationMs===durationMs);
  const local=(phaseMs,directionDeg,impulseNs)=>map.get(key({durationMs,phaseMs,directionDeg,impulseNs}));
  assert.equal(rows.length,2048);
  assert.ok(rows.every(r=>!r.unstable&&r.time===8));
  const groups=angles.flatMap(angle=>impulses.map(j=>count(phases,p=>upright(local(p,angle,j)))));
  const reversals=angles.flatMap(a=>phases.map(p=>{
    const verdict=impulses.map(j=>upright(local(p,a,j)));
    return verdict.some((v,i)=>i>0&&v&&!verdict[i-1]);
  }));
  const stance=phases.map(p=>{
    const samePhase=all.filter(r=>r.phaseMs===p);
    const {leftN,rightN}=samePhase[0];
    assert.ok(samePhase.every(r=>r.leftN===leftN&&r.rightN===rightN));
    return support(leftN,rightN);
  });
  const errors={};
  for(const k of ["err","roundedErr","rawErr","quietRms","roundedQuietRms","rawQuietRms"])errors[k]=readout(rows,k);
  const successes=rows.filter(upright);
  const returned=successes.filter(r=>r.speedReturn!==null);
  const gaps=returned.map(row=>endpointGap(row,meta.baseline));
  result[durationMs]={
    n:rows.length,upright:successes.length,falls:rows.length-successes.length,
    speedWindows:count(successes,r=>r.speedReturn!==null),
    speedReturnForUpright:readout(successes.filter(r=>r.speedReturn!==null),"speedReturn"),
    exploratoryEndpointGapM:{...values(gaps),over1m:gaps.filter(x=>x>1).length},
    phaseGroups:{all:groups.length,allStay:count(groups,n=>n===phases.length),allFall:count(groups,n=>!n),
      mixed:count(groups,n=>n>0&&n<phases.length)},
    nonmonotonic:count(reversals,Boolean),stance,
    uprightByDirection:breakdown(rows,"directionDeg",angles),
    uprightByPhase:breakdown(rows,"phaseMs",phases),
    uprightByImpulse:breakdown(rows,"impulseNs",impulses),
    errors,smallerError:count(rows,r=>r.err<r.rawErr),
    roundedSmallerError:count(rows,r=>r.roundedErr<r.rawErr),
    slowestReturn:successes.reduce((old,r)=>r.speedReturn>old.speedReturn?r:old),
  };
}
const durationPair={both:0,a:0,b:0,neither:0};
for(const row of all.filter(r=>r.durationMs===100)){
  const other=map.get(key({...row,durationMs:200}));
  durationPair[category(row,other)]++;
}
console.log(JSON.stringify({meta,result,durationPair},null,2));
