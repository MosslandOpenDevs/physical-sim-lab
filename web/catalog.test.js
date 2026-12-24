import test from "node:test";
import assert from "node:assert/strict";
import {access,readFile} from "node:fs/promises";
import {experiments} from "./public/explore/experiments.js";

test("Catalog routes cover the public demo table and have local assets",async()=>{
  const root=new URL("./public/explore/",import.meta.url);
  const site="https://mosslandopendevs.github.io/physical-sim-lab/";
  const readme=String(await readFile(new URL("../README.md",import.meta.url)));
  const table=readme.split("## Run the 3D demos")[1].split("| Browser demo |")[1].split("In the MuJoCo Live demos")[0];
  const links=[...table.matchAll(/^\| \[.*?\]\((https:\/\/[^)]+)\)/gm)].map(match=>match[1]);
  const routes=new Set();
  for(const item of experiments){
    if(item.art){
      await access(new URL(item.art,root));
      await access(new URL(item.url.split(/[?#]/)[0].replace(/\/$/,"/index.html"),root));
    }else{
      const filename=item.url.split("/main/")[1];
      await access(new URL("../"+filename,import.meta.url));
    }
    routes.add(new URL(item.url,site+"explore/").href);
  }
  assert.equal(routes.size,experiments.length);
  assert.deepEqual(routes,new Set(links));
  assert.equal(experiments.filter(x=>x.challenge).length,5);
});

import {runInNewContext} from "node:vm";
import {readFileSync} from "node:fs";
import {choose,indexItems,listLink,savedIds} from "./public/explore/catalog.js";
import {stories,destination,readFeature,clock,validate,restore,closest} from "./public/explore/stories.js";
import {collections} from "./public/lab/data/library.js";
const site=new URL("https://mosslandopendevs.github.io/physical-sim-lab/explore/");
const asset=path=>readFileSync(new URL("./public/explore/"+path,import.meta.url));
const context={window:{}};
runInNewContext(asset("../ui/messages.js").toString(),context);
const translations=context.window.MossMessages;

test("Every preview matches a catalog entry, uses actual frame keys and has two localized captions",()=>{
  const routes=new Set(experiments.filter(item=>item.art).map(item=>new URL(item.url,site).pathname));
  assert.equal(stories.size,5);
  let count=0;
  for(const story of stories.values()){
    const {id}=story;
    const data=validate(story,JSON.parse(asset("reels/"+id+".json")));
    const {frames,index}=data;
    const entry=destination(site,story);
    assert.ok(routes.has(entry.pathname),entry.href);
    assert.equal(restore(data,null),index);
    assert.equal(restore(data,3.14159),index);
    const sheet=asset("reels/"+id+"-sheet.webp"),still=asset("reels/"+id+".webp");
    for(const image of [sheet,still])assert.equal(image.subarray(8,12).toString(),"WEBP");
    assert.ok(still.length<50*1024 && sheet.length<1.5*1024*1024);
    for(const field of ["title","text","alt","category","time","metric","name","event"]){
      assert.ok(translations[story[field]],story[field]);
    }
    const link=new URL("../"+story.data,site);
    if(id==="sun")assert.equal(link.hash,"#loads");
    else{
      assert.ok(collections.some(source=>source.key===link.searchParams.get("set")));
      assert.ok(link.searchParams.get("file").endsWith(".csv"));
    }
    const original=structuredClone(data);
    original.frames[0][0]=original.frames[1][0];
    assert.throws(()=>validate(story,original));
    for(const [i,[time]] of frames.entries()){
      assert.equal(restore(data,String(time)),i);
      assert.equal(closest(frames,time),i);
      const url=destination(site,story,time);
      assert.equal(url.pathname,entry.pathname);
      assert.equal(Number(url.searchParams.get(story.key)),time);
      for(const [key,value] of entry.searchParams)assert.equal(url.searchParams.get(key),value);
      assert.ok(clock(story,time).trim());
      count++;
    }
  }
  assert.equal(count,213);
  assert.equal(readFeature(new URLSearchParams("feature=__proto__")).id,"insert");
  assert.equal(readFeature(new URLSearchParams("feature=sun")).id,"sun");
  assert.equal(clock(stories.get("sun"),144),"12:00");
  assert.equal(clock(stories.get("insert"),932),"1.864 s");
});

test("Bookmark links keep selection order and only accept catalog IDs",()=>{
  assert.equal(new Set(experiments.map(item=>item.id)).size,experiments.length);
  for(const item of experiments){
    assert.match(item.id,/^[a-z][a-z0-9-]*$/);
    assert.ok(translations[item.description],item.title);
    const img=asset(item.art||"art/"+item.id+".webp");
    assert.equal(img.subarray(8,12).toString(),"WEBP");
  }
  const ids=["g1-balance","fr3-wrist","mjcf-fixture-fit"];
  assert.deepEqual(savedIds("unknown,g1-balance,fr3-wrist,g1-balance,constructor,mjcf-fixture-fit"),ids);
  const link=listLink(new URL("?q=private&lang=ko&theme=dark#sample",site),[...ids,"https://example.org/"]);
  assert.equal(link.origin,site.origin);
  assert.equal(link.pathname,site.pathname);
  assert.deepEqual([...link.searchParams.keys()],["list"]);
  assert.deepEqual(savedIds(link.searchParams.get("list")),ids);
  assert.equal(link.hash,"#catalog");
  const idx=indexItems(translations);
  const search=(q,domain="All",list=null,method="")=>choose(idx,{domain,method,q,list}).map(item=>item.id);
  for(const q of ["진동","진동자","1 Hz","oscillator","vibration","振動","振動子"])assert.deepEqual(search(q),["oscillator"],q);
  assert.ok(search("","Fundamentals").includes("oscillator"));
  assert.deepEqual(search("","All",ids),ids);
  assert.deepEqual(search("Ｇ１","All",ids),ids.slice(0,1));
  assert.deepEqual(search("반도체 wafer"),["mjcf-wafer-transfer"]);
  assert.deepEqual(search("半導体 wafer"),["mjcf-wafer-transfer"]);
  assert.deepEqual(search("ユニツリー 着地","Challenges"),["go2-landing","go2-grid"]);
  assert.deepEqual(search("유니트리 착지","Challenges"),["go2-landing","go2-grid"]);
  assert.deepEqual(search("go2","Challenges",null,"Kinematics"),[]);
  assert.equal(search("","Challenges").length,5);
});
