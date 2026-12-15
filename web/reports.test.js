import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildReader} from "../reports/2026-12/build.mjs";
import {contents,languages} from "../reports/2026-12/copy.mjs";
import {edition, data} from "../reports/2026-12/figures.mjs";
import {readGrid} from "./public/robots/landing/probes.js";

test("the three report editions share a page index, controls and HTTPS sources",()=>{
  const {html,images}=buildReader();
  assert.equal(images.size,27);
  assert.deepEqual(languages,["en","ko","ja"]);
  const blocks=[...html.matchAll(/<template id="copy-(\w+)">([\s\S]+?)<\/template>/g)];
  assert.deepEqual(blocks.map(m=>m[1]),languages);
  const ids=[];
  for (const [,lang,block] of blocks) {
    const pages=[...block.matchAll(/<section id="p(\d+)"/g)].map(m=>Number(m[1]));
    assert.deepEqual(pages,Array.from({length:13},(_,i)=>i+1));
    assert.equal(contents(lang).length,pages.length);
    const controls=[...block.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(controls.length,new Set(controls).size);
    if (!ids.length) ids.push(...controls);
    else assert.deepEqual(controls,ids);
    for(const [,path] of block.matchAll(/ href="([^"]+)"/g)){
      if(path.startsWith("#"))assert.ok(controls.includes(path.slice(1)),path);
      else assert.match(path,/^https:\/\//);
    }
    for (const [,key] of block.matchAll(/<img src="assets\/([\w-]+)\.webp"/g))
      assert.ok(images.has(key),key);
    assert.ok(block.includes(edition.commit));
    assert.ok(block.includes("/releases/tag/"+edition.tag));
  }
});

test("a downloaded report carries the same images and trial tables without remote scripts",()=>{
  const {html,images}=buildReader(true);
  assert.doesNotMatch(html,/<(?:img|script) [^>]*\bsrc=|<link rel="stylesheet"/);
  assert.doesNotMatch(html,/file:\/\/\/|\/Users\/|localhost|127\.0\.0\.1/);
  const extract=id=>JSON.parse(html.split('id="'+id+'" type="application/json">')[1].split("</script>")[0]);
  const artwork=extract("artwork");
  for(const [key,{bytes}] of images)assert.equal(artwork[key],"data:image/webp;base64,"+bytes.toString("base64"));
  const manifest=extract("manifest");
  assert.equal(manifest.live,edition.site+"reports/"+edition.edition+"/");
  assert.deepEqual(manifest.poses,data.poses);
  assert.deepEqual(manifest.rates,data.timing);
  assert.equal(manifest.rates.length,21);
  for (const [i,[ms,,,full,cuts]] of manifest.rates.entries()){
    assert.equal(ms,560+2*i);
    assert.equal(cuts.length,48);
    assert.ok([full,...cuts].every(pair=>pair.length===2&&pair.every(Number.isFinite)));
  }
  const [,a,b,full,cuts]=manifest.rates.at(-1);
  assert.equal(b-a,84);
  assert.deepEqual(cuts.flatMap((pair,i)=>pair[1]*full[1]<0?[i]:[]),[45]);
});

test("every pose on the report map matches both reference outcomes",()=>{
  const grid=readGrid(readFileSync(new URL("./public/robots/landing/recovery.csv",import.meta.url),"utf8"));
  assert.equal(data.poses.length,780);
  for (const [i,pair] of data.poses.entries()) {
    const h=80-4*Math.floor(i/65),r=i%65-32;
    assert.deepEqual(pair,grid.get(h+"/"+r).map(row=>row.stableMs));
  }
});

test("the catalog, report hub and translated guides point to the same publication",()=>{
  const text=file=>readFileSync(new URL(file,import.meta.url),"utf8");
  assert.match(text("./public/explore/index.html"),/href="\.\.\/reports\/" data-reports/);
  const hub=text("./public/reports/index.html");
  assert.ok(hub.includes('href="'+edition.edition+'/"'));
  for(const lang of languages) {
    const guide=text("../README"+(lang==="en"?"":"."+lang)+".md");
    for(const bit of [edition.site+"reports/",edition.releaseName+"-"+lang+".pdf",edition.kit,
        edition.tag+"/SHA256SUMS","docs/display/reports-"+lang+".webp"]) assert.ok(guide.includes(bit),lang+" "+bit);
    assert.ok(readFileSync(new URL("../docs/display/reports-"+lang+".webp",import.meta.url)).length>10000);
  }
});
