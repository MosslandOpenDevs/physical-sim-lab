import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {courses, readChoice, writeChoice, cumulative, peak, replay} from "./public/research/model.js";
import {t} from "./public/research/labels.js";

const text = path => readFileSync(new URL(path, import.meta.url), "utf8");
const rows = JSON.parse(text("../research/aeb8c50/evidence/readings.json"));
const base = "https://example.org/physical-sim-lab/research/?extra=discard";
const parse = query => readChoice(new URLSearchParams(query),rows);

function roundTrip(query,field,value) {
  const state=parse(query);
  const link=writeChoice(base,state,"ja","light");
  const params=link.searchParams;
  assert.equal(params.has("extra"),false);
  assert.equal(params.get("lang"),"ja");
  assert.equal(params.get("theme"),"light");
  assert.equal(params.get(field),String(value));
  assert.equal(readChoice(params,rows)[field],value);
  assert.deepEqual(["ms","deadline","phase"].filter(k=>params.has(k)),[field]);
  return new URL(replay(state,rows),link);
}

test("Every G1 sample links to the same course, instant and fall rule",()=>{
  let frames=0;
  for (const course of courses) {
    const {profile,exitMs,fallMs,pelvisM}=rows.g1[course];
    assert.equal(parse("course="+course).ms,fallMs-2);
    for(const [i,z] of pelvisM.entries()) {
      const ms=exitMs+2*i;
      const url=roundTrip({case:"g1",course,ms},"ms",ms);
      assert.equal(url.pathname,"/physical-sim-lab/robots/slip/");
      assert.equal(url.searchParams.get("course"),course);
      assert.equal(url.searchParams.get("case"),profile==="after"?"after":null);
      assert.equal(url.searchParams.get("ms"),String(ms));
      assert.equal(z<.50,ms===fallMs);
      frames++;
    }
  }
  assert.equal(frames,206);
});

test("Go2 counts include equality at every deadline and exclude failed trials",()=>{
  for (const times of Object.values(rows.go2StableMs)) {
    const curve=cumulative(times);
    assert.equal(curve.length,1301);
    for (const [i,count] of curve.entries()) {
      const expected=times.filter(x=>x!==null && x<=i*2).length;
      assert.equal(count,expected);
    }
  }
  for (const deadline of [0,500,672,686,700,2600]) {
    const url=roundTrip({case:"go2",deadline},"deadline",deadline);
    assert.equal(url.pathname,"/physical-sim-lab/robots/landing-grid/");
    assert.equal(url.searchParams.get("deadline"),String(deadline));
  }
});

test("Each FR3 record and replay points at the actual maximum of its own sampling grid",()=>{
  const data=text("../docs/fr3-recording/evidence/force.csv").trim().split(/\r?\n/).slice(1)
    .map(line=>line.split(",").map(Number));
  assert.equal(data.length,16000);
  for(const {phaseUs:phase} of rows.fr3) {
    const [us,n]=data.filter(([us])=>us%2000===phase).reduce((a,b)=>a[1]>=b[1]?a:b);
    assert.deepEqual(peak(rows.fr3[phase/250]),{us,n});
    const url=roundTrip({case:"fr3",phase},"phase",phase);
    assert.equal(url.pathname,"/physical-sim-lab/lab/shapes/");
    assert.equal(url.hash,"#replay");
    for(const key of ["frame","us"]) assert.equal(url.searchParams.get(key),String(us));
    assert.equal(url.searchParams.get("phase"),String(phase));
    assert.equal(url.searchParams.get("b"),"straight-both");
  }
});

test("Unknown cases, duplicate values and off-grid times fall back to valid readings",()=>{
  const defaults=parse("");
  for(const bad of ["case=invented&course=__proto__","ms=4501","ms=4502&ms=4500",
    "ms=4504","ms=4318","deadline=2602","deadline=-2","deadline=1e2","phase=100",
    "phase=2000","phase=","phase=0&phase=250"]) assert.deepEqual(parse(bad),defaults);
});

test("Translated controls, screenshots, reports and release links exist in all three guides",()=>{
  const html=text("./public/research/index.html");
  for(const language of ["en","ko","ja"]) {
    for(const [,key] of html.matchAll(/data-t="([^"]+)"/g)) assert.ok(t(key,language).trim());
    const file=language==="en"?"README.md":"README."+language+".md";
    const guide=text("../"+file);
    assert.ok(guide.includes("research/aeb8c50/"+file));
    assert.ok(guide.includes("releases/tag/validation-aeb8c50"));
    const asset="docs/research/research-"+language+".webp";
    assert.ok(guide.includes(asset));
    const bytes=readFileSync(new URL("../"+asset,import.meta.url));
    assert.equal(bytes.toString("ascii",8,12),"WEBP");
    for(const id of ["g1","go2","fr3"]) assert.ok(guide.includes("/research/?lang="+language+"&case="+id));
  }
});
