import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {join,dirname,resolve} from "node:path";
import {runInNewContext} from "node:vm";
import {experiments} from "./public/explore/experiments.js";

const root = join(import.meta.dirname,"public");
const script = name => readFileSync(join(root,"ui",name+".js"),"utf8");
const context = {window:{}};
runInNewContext(script("messages"),context);
const labels = context.window.MossMessages;

test("catalog metadata and prose have Korean and Japanese entries",()=>{
  for (const item of experiments) {
    for (const source of [item.title,item.method,item.domain,item.art && item.description]) {
      if (source) assert.ok(Object.hasOwn(labels,source),source);
    }
  }
  for (const [key,translations] of Object.entries(labels)) {
    assert.equal(translations.length,2,key);
    const [ko,ja]=translations;
    assert.ok(ko.trim() && ja.trim(),key);
    assert.doesNotMatch(ko,/[ぁ-ヿ一-龯]/,key);
    assert.doesNotMatch(ja,/[가-힣]/,key);
  }
});

test("all hosted pages link the preference scripts and theme relative to the site",()=>{
  const files=readdirSync(root,{recursive:true}).filter(file=>file.endsWith(".html"));
  assert.equal(files.length,35);
  for (const file of files) {
    const html=readFileSync(join(root,file),"utf8");
    for (const asset of ["boot.js","theme.css","locale.js","messages.js"]) {
      const links=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
      assert.ok(links.some(url=>resolve(root,dirname(file),url)===join(root,"ui",asset)),file+" "+asset);
    }
  }
});

test("first visit, explicit preferences, invalid links and blocked storage",()=>{
  const store=new Map();
  function visit(search,disabled=false) {
    const page={dataset:{}};
    const localStorage={
      getItem:key=>store.get(key),
      setItem:(key,value)=>store.set(key,value),
    };
    runInNewContext(script("boot"),{document:{documentElement:page},location:{search},
      URLSearchParams,localStorage:disabled?null:localStorage});
    return [page.lang,page.dataset.theme];
  }
  assert.deepEqual(visit(""),["en","dark"]);
  assert.deepEqual(visit("?lang=ko&theme=light"),["ko","light"]);
  assert.deepEqual(visit("?lang=bad&theme=bad"),["ko","light"]);
  assert.deepEqual(visit("?lang=ja&theme=dark",true),["ja","dark"]);
  assert.deepEqual(visit(""),["ko","light"]);
});
