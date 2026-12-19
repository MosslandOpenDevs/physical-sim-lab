import test from "node:test";
import assert from "node:assert/strict";
import {studyData as data,json,asset} from "./foothold-files.js";
import {sha} from "./fr3-weights.js";
import {flag,code} from "./public/robots/foothold/protocol.js";
import {names,keys,scores,readPredictions} from "./public/robots/foothold/unseen/scores.js";

const meta=json("../unseen/folds.json");
const {rows,flat}=readPredictions(String(asset("../unseen/predictions.csv",meta.predictions)));
test("family excluded from fitting, normalization inputs and validation",()=>{
  for(const [path,hash] of Object.entries(meta.hashes))asset(path,hash);
  const {groups}=json("fitting.json");
  for(const name of names){
    const fold=meta.folds[name];
    for(const kind of ["train","validation"]){
      const ids=groups.filter(g=>g.shape.name!==name&&(g.split==="train")===(kind==="train"))
        .flatMap(g=>Array.from({length:g.rows},(_,i)=>g.offset+i));
      assert.equal(ids.length,kind==="train"?102400:5120);
      const buf=Buffer.alloc(ids.length*4);
      ids.forEach((id,i)=>buf.writeInt32LE(id,4*i));
      assert.equal(sha(buf),fold[kind+"Index"]);
    }
    assert.equal(rows.filter(r=>r.fold===name).length,fold.sites);
    assert.deepEqual(flat.filter(r=>r.fold===name).map(r=>r.id),[0,1,2,3]);
  }
});
test("independent 48-draw recount of probabilities, scores and calibration",()=>{
  for(const r of [...flat,...rows]){
    const p=data.positions[r.id];
    assert.deepEqual([p.terrain,p.yaw,Math.round(p.x*1000)||0,Math.round(p.y*1000)||0],[r.family,r.yaw,r.x,r.y]);
    r.actual=Array.from({length:48},(_,i)=>Number(code(flag(data,2000,3,r.id,i))===0));
    assert.equal(r.actual.reduce((a,b)=>a+b),r.holds);
  }
  for(const key of keys)for(const balanced of [true,false]){
    const bins=Array(10).fill(0);
    let brier=0;
    for(const r of rows){
      const w=1/(48*(balanced?6*meta.folds[r.fold].sites:rows.length));
      for(const outcome of r.actual){
        brier+=w*(r[key]-outcome)**2;
        bins[Math.min(9,Math.floor(10*r[key]))]+=w*(r[key]-outcome);
      }
    }
    const s=scores(rows,key,balanced);
    assert.ok(Math.abs(s.brier-brier)<1e-11);
    assert.ok(Math.abs(s.ece-bins.reduce((x,y)=>x+Math.abs(y),0))<1e-11);
  }
});
test("all seeds change Brier ordering when the unit of weighting changes",()=>{
  for(const key of keys.slice(3)){
    assert.ok(scores(rows,key).brier<scores(rows,"linear").brier);
    assert.ok(scores(rows,key,true).brier>scores(rows,"linear",true).brier);
    assert.equal(rows[489-4][key],rows[505-4][key]);
  }
});

test("published score rows match all six folds, aggregate weights and flat controls",()=>{
  const csv=String(asset("../unseen/scores.csv")).trim().split("\n").slice(1);
  assert.equal(csv.length,54);
  const expected=new Set([...names,"equal-sites","equal-terrains","flat"].flatMap(g=>keys.map(k=>g+","+k)));
  for(const line of csv){
    const [group,k,n,brier,ece]=line.split(",");
    assert.ok(expected.delete(group+","+k));
    const sample=group==="flat"?flat:group.startsWith("equal")?rows:rows.filter(r=>r.family===group);
    assert.equal(sample.length,+n);
    const result=scores(sample,k,group==="equal-terrains");
    assert.ok(Math.abs(result.brier-Number(brier))<1e-12);
    assert.ok(Math.abs(result.ece-Number(ece))<1e-12);
  }
});
