// Recalculate paired counts and numerical sensitivity without rerunning physics.
import assert from "node:assert/strict";
import {loadFiles} from "./fr3-weights.js";
import {parseResults,groupResults,pairedCounts,summarize,keyOf} from "./public/lab/probe/results.js";
import {policies,learned,seeds} from "./public/lab/transfer/protocol.js";

const {asset}=loadFiles("transfer");
const read=name=>parseResults(String(asset(name+".csv")));
const steps=[2000,1000,500,250];
const tables=["scores","dt-1000us","dt-500us","dt-250us"].map(name=>groupResults(read(name),policies));
const primary=tables[3];
for(const table of tables){
  assert.equal(table.length,1024);
  assert.ok(table.every((r,i)=>keyOf(r.Oracle)===keyOf(primary[i].Oracle)));
}
function compare(rows,a,b){
  const [neither,onlyFixed,onlyMixed,both]=pairedCounts(rows,a,b);
  return {onlyFixed,onlyMixed,both,neither};
}
const report={stepsUs:steps,policies:{},regimes:{}};
for(const name of policies){
  const snapshots=tables.map(t=>t.map(g=>g[name]));
  const rows=snapshots[3];
  const perStep=snapshots.map(t=>t.filter(r=>r.held).length);
  const every=rows.filter((_,i)=>snapshots.every(t=>t[i].held)).length;
  const any=rows.filter((_,i)=>snapshots.some(t=>t[i].held)).length;
  const finestChanges=rows.filter((r,i)=>r.held!==snapshots[2][i].held).length;
  const strata={};
  for(const r of rows){
    const key=r.clearanceMm+"mm-"+r.timeMs+"ms";
    const group=strata[key]??={held:0,n:0};
    group.n++;
    if(r.held)group.held++;
  }
  report.policies[name]={perStep,every,changed:any-every,finestChanges,
    primary:summarize(rows),primaryByClearanceAndTime:strata};
}
for(const name of ["Wrench","Joints","Fusion"]){
  report.regimes[name]=tables.map(t=>compare(t,name,name+"Mix"));
}
if(!process.argv.includes("--ensemble-only")){
  const members=read("seeds");
  for(const mode of learned){
    const values=seeds.map(seed=>members.filter(r=>r.controller===mode&&r.seed===seed));
    for(const group of values)assert.ok(group.length===1024&&group.every((row,i)=>keyOf(row)===keyOf(primary[i][mode])));
    const held=values.map(group=>group.filter(r=>r.held).length);
    const changed=primary.filter((_,i)=>values.some(g=>g[i].held!==values[0][i].held)).length;
    report.policies[mode].individual={seeds,held,changed};
  }
}
console.log(JSON.stringify(report,null,2));
