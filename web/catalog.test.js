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
import {fileURLToPath} from "node:url";
import {choose,groups,indexItems,listLink,protocols,savedIds,unknownIds} from "./public/explore/catalog.js";
import {stories,destination,readFeature,clock,validate,restore,closest} from "./public/explore/stories.js";
import {collections} from "./public/lab/data/library.js";
import {pack,reopen,returns,unpack} from "./public/explore/place.js";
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

test("Every experiment is in one group and has a small picture with a reserved size",()=>{
  const members=groups.flatMap(group=>group.items);
  assert.equal(members.length,experiments.length);
  assert.deepEqual(new Set(members),new Set(experiments.map(item=>item.id)));
  assert.equal(new Set(groups.map(group=>group.id)).size,groups.length);
  for(const {title,about} of groups)for(const text of [title,about])assert.ok(translations[text],text);
  const webp=path=>{
    const file=asset(path);
    assert.equal(file.subarray(8,12).toString(),"WEBP",path);
    assert.equal(file.subarray(12,16).toString(),"VP8 ",path);
    return [file.readUInt16LE(26)&0x3fff,file.readUInt16LE(28)&0x3fff,file.length];
  };
  let bytes=0;
  for(const {id} of experiments){
    const [width,height,size]=webp("thumbs/"+id+".webp");
    assert.deepEqual([width,height],[216,144],id);
    bytes+=size;
  }
  assert.ok(bytes<100*1024,bytes+" bytes of small pictures");
  for(const id of stories.keys())assert.deepEqual(webp("thumbs/tab-"+id+".webp").slice(0,2),[140,92],id);
});

test("The opening questions name catalog experiments, open a page and are translated",()=>{
  const html=asset("index.html").toString().match(/<section id="picks"[\s\S]*?<\/section>/)[0];
  const cards=[...html.matchAll(/<article data-id="([^"]+)"><a href="([^"]+)">([\s\S]*?)<\/article>/g)];
  assert.equal(cards.length,8);
  assert.equal(new Set(cards.map(card=>card[1])).size,8);
  for(const [,id,url,body] of cards){
    assert.ok(experiments.some(item=>item.id===id),id);
    assert.ok(asset(url.endsWith("/")?url+"index.html":url).length,url);
    assert.ok(body.includes('srcset="thumbs/'+id+'.webp"')&&body.includes('src="art/'+id+'.webp" width="540" height="300"'),id);
    const [,question,line]=body.match(/<strong>([^<]+)<\/strong><span>([^<]+)<\/span>/);
    assert.match(question,/\?$/);
    for(const text of [question,line])assert.equal(translations[text]?.length,2,text);
    assert.match(translations[question][0],/\?$/);
    assert.match(translations[question][1],/？$/);
  }
  assert.ok(translations[html.match(/<h2[^>]*>([^<]+)</)[1]]);
});

test("Only the return link of another page goes back to the pressed row",()=>{
  const list=new URL("?lang=ko#catalog",site);
  const page=new URL("../robots/reach/?lang=ko",site).href;
  assert.equal(returns(list,page),true);
  assert.equal(returns(new URL("?lang=ko",site),page),false);
  assert.equal(returns(new URL("?domain=Challenges#catalog",site),page),false);
  assert.equal(returns(new URL("?list=oscillator#catalog",site),page),false);
  assert.equal(returns(list,""),false);
  assert.equal(returns(list,"https://example.org/robots/reach/"),false);
  assert.equal(returns(list,site.href+"?lang=en"),false);
  assert.equal(returns(list,site.href+"index.html"),false);
  assert.equal(reopen(list,"?domain=Industry&q=wafer&theme=dark&lang=en"),site.href+"?lang=ko&domain=Industry&q=wafer");
  const place=pack('#cards [data-id="fr3-obstacle-reach"]',310.4,["fr3"],"?q=arm");
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(place))),{at:'#cards [data-id="fr3-obstacle-reach"]',top:310,open:["fr3"],search:"?q=arm"});
  for(const bad of [null,"x",{at:"body",top:1},{at:'#cards [data-id="a"],*',top:1},{at:"#open",top:"1"}])assert.equal(unpack(bad),null);
});

test("The catalog's own text file holds every text of the page and stays small",async()=>{
  const {catalogMessages}=await import("./build-catalog-messages.js");
  const own=catalogMessages(fileURLToPath(new URL("./public/",import.meta.url)));
  const html=asset("index.html").toString();
  assert.match(html,/<script defer src="messages\.js">/);
  const shown=[...html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,"").matchAll(/>([^<]+)<|(?:aria-label|alt|title|placeholder)="([^"]+)"/g)]
    .map(match=>(match[1]??match[2]).replaceAll("&amp;","&").replace(/\s+/g," ").trim());
  for(const item of experiments)shown.push(item.title,item.description,item.domain,item.method);
  for(const {title,about} of groups)shown.push(title,about);
  for(const story of stories.values())shown.push(...Object.values(story).filter(value=>typeof value==="string"));
  for(const values of Object.values(protocols))shown.push(...values);
  for(const text of shown)if(translations[text])assert.deepEqual([...own[text]],[...translations[text]],text);
  assert.ok(JSON.stringify(own).length<JSON.stringify(translations).length/4);
});

test("Falls and recoveries are found by the plain words for them",()=>{
  const idx=indexItems(translations);
  const search=q=>choose(idx,{domain:"All",method:"",q,list:null}).map(item=>item.id);
  for(const q of ["낙상","넘어짐","넘어지","robot falls","転倒"]){
    const found=search(q);
    for(const id of ["g1-balance","g1-walking-challenge","go2-landing"])assert.ok(found.includes(id),q+" "+id);
  }
  for(const q of ["landing recovery","착지 회복"])
    for(const id of ["go2-landing","go2-recovery"])assert.ok(search(q).includes(id),q+" "+id);
});

test("A damaged list link names its unknown entries",()=>{
  assert.deepEqual(unknownIds("oscilator,g1-balance"),["oscilator"]);
  assert.deepEqual(unknownIds("g1-balance,,fr3-wrist"),[]);
  assert.deepEqual(unknownIds(null),[]);
});
