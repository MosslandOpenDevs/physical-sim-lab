import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {analysis} from "../reports/2026-12-02/analysis.mjs";
import {drawings} from "../reports/2026-12-02/drawing.mjs";
import {chapters} from "../reports/2026-12-02/chapters.mjs";
import {buildReader,edition,labels,menu,pictures,records} from "../reports/2026-12-02/build.mjs";
import {rowId,selection} from "./public/lab/shapes/records.js";
import {recording,readClock} from "./public/lab/shapes/clock.js";
import {aperture} from "./public/lab/shapes/geometry.js";
import {matchFixtures} from "./public/lab/data/split.js";

const read=f=>readFileSync(new URL(f,import.meta.url),"utf8");
const art=pictures(),qr=JSON.parse(read("../reports/2026-12-02/qr.json"));
const rows=f=>{
  const [fields,...body]=read("./public/"+f).trimEnd().split("\n");
  const keys=fields.split(",");
  return body.map(line=>Object.fromEntries(line.split(",").map((val,i)=>[keys[i],val])));
};
const d=records(),lab=analysis(d),r=d.results;
const runs=rows("lab/shapes/data/runs.csv"),dense=rows("lab/shapes/data/sampling.csv");
const language=["en","ko","ja"];
const seconds=[2000,1000,500,250];
const f=v=>Number(v.toFixed(6));
function compose(lang="en",state={}){
  const t=Object.fromEntries(Object.entries(labels).map(([k,v])=>[k,v[language.indexOf(lang)]]));
  const s=lab.valid(state);
  const href=(path,settings={},hash="")=>{
    const u=new URL(path,edition.site);u.search=new URLSearchParams(settings);if(hash)u.hash=hash;return u.href;
  };
  const ctx={s,lang,d,lab,qr,edition,t,href,art:Object.fromEntries(Object.entries(art).map(
    ([name,{w,h}])=>[name,{w,h,url:name+".webp"}])),num:String,plus:String,escape:String};
  return chapters(ctx,drawings(ctx));
}
test("the site and standalone edition embed the checked measurements and three complete localizations",()=>{
  const web=buildReader(),local=buildReader(true);
  assert.equal(edition.pages,13);
  assert.equal(Object.keys(art).length,25);
  const pub=menu();
  for(const page of [web,local]){
    const manifest=JSON.parse(page.html.split('id="issue">')[1].split("</script>")[0]);
    assert.deepEqual(manifest.d,d);
    assert.doesNotMatch(page.html,/file:\/\/|<script src=|\/Users\/|\/home\//);
    assert.equal(manifest.offline,page===local);
    for(const [id,{url}] of Object.entries(manifest.art)){
      if(manifest.offline)assert.deepEqual(Buffer.from(url.split(",")[1],"base64"),art[id].bytes);
      else assert.equal(url,"assets/"+id+".webp");
    }
  }
  assert.equal(pub.envelope.length,250);
  assert.deepEqual(pub.moments.map(([us,v])=>[us,v.toFixed(3)]),[[3240000,"167.450"],[3998000,"147.527"],[3998250,"264.448"]]);
  for(const lang of language){
    assert.equal(pub.contents[lang].length,13);
    const print=compose(lang);
    for(let i=1;i<=13;i++){
      const page=print(i);
      assert.ok(page.includes(pub.contents[lang][i-1][1]));
      assert.doesNotMatch(page,/NaN|undefined|null|Infinity|href="http:/);
      for(const [,h] of page.matchAll(/href="([^"]+)"/g))assert.match(h,/^https:\/\/|^#p\d{1,2}$/);
    }
  }
});
test("malformed query parameters cannot select data outside the validated grid",()=>{
  assert.deepEqual(lab.valid({}),lab.defaults);
  for(const k of Object.keys(lab.defaults)){
    for(const value of ["",null,"<script>","--2",3.3,100000,undefined]){
      assert.equal(lab.valid({[k]:value})[k],lab.defaults[k],k);
    }
  }
  assert.equal(lab.valid({phase:1750,every:1000}).phase,0);
  assert.equal(lab.valid({every:250}).phase,0);
  assert.equal(lab.valid({deadline:"667"}).deadline,500);
  assert.equal(lab.valid({deadline:"0"}).deadline,0);
  assert.equal(lab.valid({test:"coarse"}).test,"coarse");
});
test("all 780 Go2 poses, all 1,301 deadlines and both mirrored margin rows",()=>{
  const files=["reference","example"].map(k=>rows("robots/landing-grid/data/"+k+".csv"));
  for(let n=1;n<=780;n++){
    const p=lab.pose(n);
    for(const [j,file] of files.entries()){
      const record=file[n-1],convert=v=>v===""?null:Number(v);
      assert.deepEqual([p.cm,p.roll,p.stable[j],p.flags[j],p.final[j]],
        [+record.baseCm,+record.rollDeg,...[record.stableMs,record.nonFootMs,record.finalStableMs].map(convert)]);
    }
  }
  const delta=lab.differences();
  assert.equal(delta.length,r.go2.deadlines.n);
  for(const [i,val] of delta.entries()){
    const [a,c]=lab.byTime(i*2);assert.equal(c-a,val);
  }
  assert.deepEqual([Math.min(...delta),Math.max(...delta),2*delta.indexOf(-16),2*delta.indexOf(4)],[-16,4,686,672]);
  const margins=rows("robots/landing-grid/margins/native.csv");
  for(const m of d.margins){
    const [roll,mm,first,changed,flag,original,rerun]=m.event;
    const entry=margins[m.row-1];
    assert.deepEqual([entry.id,+entry.heightCm,+entry.rollDeg,+entry.firstOtherMs],["A",40,roll,flag]);
    assert.equal(m.points.find(([t,a,b])=>a!==b)[0],changed);
    assert.equal(m.points.find(([t,a])=>a<1)[0],first);
    assert.equal(m.points.find(([t,a,b])=>b<mm)[0],flag);
    assert.ok(original>mm&&rerun<mm);
  }
});
test("every exit is a strip checkpoint and every fall is the first 2 ms height threshold",()=>{
  assert.equal(d.slip.length,8);
  for(const row of d.slip){
    assert.equal(row.exit%20,0);
    assert.equal(row.exit-row.from,120);
    const j=row.baseMm.findIndex(z=>z<500);
    assert.equal(row.fall,j<0?null:row.from+2*j);
    assert.equal(row.status,j<0?"Clear":"Fall");
  }
  assert.deepEqual([d.slip[4].entry,d.slip[4].exit,d.slip[4].fall],[2100,4320,4502]);
});
test("5,184 learned FR3 outcomes retain the exact training, integration and input conditions",()=>{
  const ids=new Set();
  for(const test of lab.blocks)for(const freeze of [0,50]){
    const run=lab.compare({test,freeze});
    const expected=r.effects[test+"-"+freeze];
    assert.equal(run.delta,expected.delta);
    for(const demo of ["probe","straight"]){
      const p=lab.population({test,freeze,demo});
      assert.deepEqual(lab.changes(p),expected[demo]);
      for(const [i,line] of p.entries()){
        const cfg={block:test,freeze,...lab.trial(i+1)};
        for(const side of [0,1]){
          const sample=runs[line[side]-1];
          assert.equal(sample.id,rowId(cfg,demo+(side?"-both":"-joints")));
          assert.equal(["held","shallow","interference","late"][line[2+side]],sample.outcome);
          assert.equal(line[4+side],f(+sample.peakContactN));
          ids.add(sample.id);
        }
      }
    }
  }
  assert.equal(ids.size,5184);
  assert.deepEqual(lab.trial(138),{family:"skew",x:-1.6,seed:17,c:.7});
  assert.equal(lab.outcome(lab.population(lab.defaults)[137]),1);
  assert.equal(lab.outcome(lab.population(lab.defaults)[141]),2);
  for(const shape of d.conditions.families){
    const a=aperture(shape,.7);
    for(const [i,[x,y]] of a.normals.entries())assert.ok(Math.abs(a.half[i]-5*(Math.abs(x)+Math.abs(y))-.7)<1e-10);
  }
});
test("16,000 raw samples, at four rates, two windows and every offset match the 3D recorder",()=>{
  const signal={wall:d.trace,us:250};
  assert.equal(d.trace.length,16000);
  const samples=d.phases.find(row=>row[0]===11)[1];
  for(const every of seconds)for(const trim of [0,1]){
    const state={every,trim};
    const values=lab.signal(state);
    assert.deepEqual(lab.peaks(samples,every,trim),values);
    const sim=recording(signal,{every,trim:Boolean(trim),phase:0});
    assert.deepEqual(sim.offsets,values.map(({us,n,phase})=>({time:us,peak:n,phase})));
    for(const {phase,us} of values){
      const page=compose("en",{...state,phase})(9);
      const scene=new URL([...page.matchAll(/href="([^"]+#sampling)"/g)][0][1]);
      assert.equal(+scene.searchParams.get("frame"),us);
      const opts=readClock(scene.search);
      assert.deepEqual([opts.phase,opts.every,+opts.trim,opts.side],[phase,every,trim,1]);
    }
  }
});
test("10,368 ranked comparisons use command IDs to join learned and dense rows, including ties",()=>{
  for(const every of seconds)for(const trim of [0,1])for(const metric of ["spread","miss"]){
    const s={every,trim,metric},summary=lab.spectrum(s);
    const expected=r.clocks[every+(trim?"-trim":"")];
    const fields=metric==="spread"?["over1","over10","p95","max"]:["alignedOver1","alignedOver10","alignedP95","alignedMax"];
    assert.deepEqual([summary.over1,summary.over10,f(summary.p95),f(summary.max.width)],fields.map(k=>expected[k]));
    let previous=null;
    for(let rank=1;rank<=648;rank++){
      const record=lab.ranked({...s,rank}),{row,run,low,high,side,demo,width}=record;
      assert.equal(width,high.n-low.n);
      assert.equal(dense[row-1].id,runs[run-1].id);
      assert.equal(runs[run-1].id,rowId({...record,block:"primary",freeze:0},demo+(side?"-both":"-joints")));
      if(previous)assert.ok(previous.width>width||previous.width===width&&previous.row<row);
      for(const value of [low,high]){
        if(value.us===null)assert.equal(value.n,0);
        else {
          assert.equal(value.us%every,value.phase);
          assert.ok(value.us<(trim?3998000:4000000));
        }
      }
      previous=record;
    }
    const selected=lab.ranked({...s,rank:1});
    const page=compose("ja",s)(10);
    for(const [,href] of page.matchAll(/href="([^"]+#replay)"/g)){
      const u=new URL(href),{state,repaired}=selection(u.search);
      assert.equal(repaired,false);
      const selectedSide=readClock(u.search).side?"b":"a";
      assert.equal(rowId(state,state[selectedSide]),dense[selected.row-1].id);
    }
  }
});
test("source row numbers survive a change of join keys across 10,368 fixtures",()=>{
  const tables=["probe","transfer"].map(set=>rows("lab/"+set+"/data/fixtures.csv"));
  for(const [i,name] of ["xy","clearance","full"].entries()){
    const key=i+2,expected=matchFixtures(...tables,name),actual=lab.join(key);
    assert.deepEqual(actual.rows.map(r=>r.slice(0,2)),expected.pairs.map(({a,b})=>[tables[0].indexOf(a)+1,tables[1].indexOf(b)+1]));
    assert.deepEqual([actual.rows.length,actual.different.length,actual.cross.length,actual.windows],
      [expected.pairs.length,expected.different.length,expected.cross.length,expected.windows]);
    assert.ok(lab.fixture({key,pair:99999}).item);
  }
  assert.deepEqual(lab.fixture(lab.defaults).item,[4609,4592,291,3515,250,1000,10,30,0,1,1]);
});

test("the three guides open both issues, the matching PDF, data, exercises and actual screenshots",()=>{
  const root=edition.site+"reports/",reader=root+edition.edition+"/";
  const files=edition.repository+"/releases/download/"+edition.tag+"/";
  const manual=read("../reports/"+edition.edition+"/README.md");
  const urls=s=>new Set([...s.matchAll(/\]\(([^)\s]+)\)/g)].map(m=>m[1]));
  const references=urls(manual);
  for(const lang of language){
    const text=read("../README"+(lang==="en"?"":"."+lang)+".md");
    const links=urls(text),suffix="?lang="+lang;
    const theme=lang==="ko"?"light":"dark";
    for(const href of [reader+suffix,reader+"checks/"+suffix,
      root+"?issue=1&lang="+lang+"&theme="+theme,root+"?issue=2&lang="+lang+"&theme="+theme,
      "reports/"+edition.edition+"/README.md", "docs/display/between-"+lang+".webp",
      ...[edition.kit,edition.releaseName+"-"+lang+".pdf",edition.releaseName+".html","SHA256SUMS"].map(v=>files+v)])
      assert.ok(links.has(href),lang+" "+href);
    assert.ok(references.has(files+edition.releaseName+"-"+lang+".pdf"));
    for(const kind of ["","page7-","page9-","page10-","notebook-"]){
      const name="docs/display/between-"+kind+lang+".webp";
      const data=readFileSync(new URL("../"+name,import.meta.url));
      assert.equal(data.toString("ascii",8,12),"WEBP",name);
      if(kind)assert.ok(references.has("../../"+name),name);
    }
  }
  for(let n=1;n<=10;n++)assert.ok(references.has(reader+"checks/#e"+n));
  for(const name of [edition.course,edition.kit,edition.releaseName+".bib","SHA256SUMS"])
    assert.ok(references.has(files+name),name);
});
