import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync,statSync} from "node:fs";
import {join,dirname,resolve} from "node:path";
import {runInNewContext} from "node:vm";
import {experiments} from "./public/explore/experiments.js";
import {engineBytes} from "./public/robots/download.js";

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

test("each English exercise and answer choice has two classroom translations",()=>{
  const dir=join(root,"classroom");
  const local={window:{MossMessages:{}}};
  runInNewContext(readFileSync(join(dir,"strings.js"),"utf8"),local);
  const html=readFileSync(join(dir,"index.html"),"utf8");
  for(const [text,versions] of Object.entries(local.window.MossMessages)){
    assert.equal(versions.length,2,text);
    assert.match(versions[0],/[가-힣]/,text);
    assert.match(versions[1],/[ぁ-ヿ一-龯]/,text);
  }
  for(const [,word,display] of html.matchAll(/data-source="([^"]+)">([^<]+)<\/option>/g)){
    assert.equal(word,display);
    assert.ok(Object.hasOwn(local.window.MossMessages,word));
  }
});

test("all hosted pages link the preference scripts and theme relative to the site",()=>{
  const files=readdirSync(root,{recursive:true}).filter(file=>file.endsWith(".html"));
  assert.equal(files.length,52);
  assert.ok(files.includes("robots/charge/index.html"));
  assert.ok(files.includes("robots/relay/index.html"));
  assert.ok(files.includes("motion/index.html"));
  assert.ok(files.includes("motion/transfer.html"));
  assert.ok(files.includes("why-ja.html"));
  assert.ok(files.includes("why-ko.html"));
  assert.ok(files.includes("why.html"));
  assert.ok(files.includes("lab/oscillator.html"));
  assert.ok(files.includes("robots/workspace/terrain.html"));
  assert.ok(files.includes("reports/04/index.html"));
  assert.ok(files.includes("robots/workspace/index.html"));
  assert.ok(files.includes("reports/03/index.html"));
  assert.ok(files.includes("lab/shapes/pilot.html"));
  for (const file of files) {
    const html=readFileSync(join(root,file),"utf8");
    for (const asset of ["boot.js","theme.css","locale.js","messages.js"]) {
      const links=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
      // The catalog has a smaller text file of its own, made by build-catalog-messages.js.
      const target=file==="explore/index.html"&&asset==="messages.js"?join(root,"explore",asset):join(root,"ui",asset);
      assert.ok(links.some(url=>resolve(root,dirname(file),url)===target),file+" "+asset);
    }
  }
});

test("every page starts with the same header and a way back to the catalog",()=>{
  const files=readdirSync(root,{recursive:true}).filter(file=>file.endsWith(".html")&&file!=="index.html");
  const hubs=["explore/index.html","research/index.html","reports/index.html","reports/03/index.html","reports/04/index.html"];
  for (const file of files) {
    const nav=readFileSync(join(root,file),"utf8").match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)[0];
    const at=url=>resolve(root,dirname(file),url.split(/[?#]/)[0]);
    const [brand,...links]=[...nav.matchAll(/<a\b[^>]*href="([^"]+)"/g)];
    assert.match(brand[0],/class="lab-brand" data-reports/,file);
    assert.equal(at(brand[1]),join(root,"explore"),file);
    // Two groups after the site mark keep the links in one row on small screens.
    assert.match(nav,/<\/a>\s*<div>\s*<a\b[\s\S]*<\/a>\s*<\/div>\s*<\/nav>$/,file);
    if (hubs.includes(file)) continue;
    assert.match(links[0][0],/class="catalog-return"/,file);
    assert.match(links[0][1],/explore\/#catalog$/,file);
    assert.equal(at(links[0][1]),join(root,"explore"),file);
  }
});

test("the site address opens the catalog and old cable links keep working",()=>{
  const code=readFileSync(join(root,"index.html"),"utf8").match(/<script>([\s\S]*?)<\/script>/)[1];
  const open=(search,hash)=>{
    let target;
    runInNewContext(code,{location:{search,hash,replace:url=>target=url}});
    return target;
  };
  assert.equal(open("",""),"explore/");
  assert.equal(open("?lang=ko&theme=light",""),"explore/?lang=ko&theme=light");
  assert.equal(open("?lang=ja","#catalog"),"explore/?lang=ja#catalog");
  assert.equal(open("?lang=ja","#simulation-heading"),"cable/?lang=ja#simulation-heading");
});

test("motion pages follow the device until the reader chooses a theme",()=>{
  for(const name of ["index","transfer"]){
    assert.match(readFileSync(join(root,"motion",name+".html"),"utf8"),/data-initial-palette="system"/);
  }
  function visit(light,stored,search=""){
    const page={dataset:{initialPalette:"system"}};
    const values=new Map([["moss.theme",stored]]);
    const localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
    runInNewContext(script("boot"),{document:{documentElement:page},location:{search},
      URLSearchParams,localStorage,matchMedia:()=>({matches:light})});
    return page.dataset.theme;
  }
  assert.equal(visit(true),"light");
  assert.equal(visit(false),"dark");
  assert.equal(visit(true,"dark"),"dark");
  assert.equal(visit(false,"light"),"light");
  assert.equal(visit(true,"light","?theme=dark"),"dark");
});

test("first visit, explicit preferences, invalid links and blocked storage",()=>{
  const store=new Map();
  function visit(search,disabled=false,languages) {
    const page={dataset:{}};
    const localStorage={
      getItem:key=>store.get(key),
      setItem:(key,value)=>store.set(key,value),
    };
    runInNewContext(script("boot"),{document:{documentElement:page},location:{search},
      URLSearchParams,localStorage:disabled?null:localStorage,navigator:languages&&{languages}});
    return [page.lang,page.dataset.theme];
  }
  // Without a link or a saved choice the browser's own order decides.
  assert.deepEqual(visit("",false,["ko-KR","en-US"]),["ko","dark"]);
  assert.deepEqual(visit("",false,["fr-FR","JA","en"]),["ja","dark"]);
  assert.deepEqual(visit("",false,["de","kok-IN"]),["en","dark"]);
  assert.deepEqual(visit("",true,["ja"]),["ja","dark"]);
  assert.deepEqual(visit("?lang=en",true,["ko"]),["en","dark"]);
  assert.equal(store.size,0);
  assert.deepEqual(visit(""),["en","dark"]);
  assert.deepEqual(visit("?lang=ko&theme=light"),["ko","light"]);
  assert.deepEqual(visit("?lang=bad&theme=bad"),["ko","light"]);
  assert.deepEqual(visit("?lang=ja&theme=dark",true),["ja","dark"]);
  assert.deepEqual(visit(""),["ko","light"]);
  assert.deepEqual(visit("",false,["ja-JP"]),["ko","light"]);
});

test("a translated page waits for its texts and ends the wait even without them",()=>{
  const open=search=>{
    const page={dataset:{}},timers=[],parsed=[];
    runInNewContext(script("boot"),{location:{search},URLSearchParams,localStorage:null,
      document:{documentElement:page,addEventListener:(type,call)=>{assert.equal(type,"DOMContentLoaded");parsed.push(call);}},
      setTimeout:(call,ms)=>timers.push([call,ms])});
    return [page,timers,parsed];
  };
  for(const lang of ["ko","ja"]){
    // Long enough for the texts on a 400 kbit/s line, so English does not flash up.
    for(const end of [([,[[call,ms]]])=>{assert.ok(ms>=10000&&ms<=20000);call();},([,,[call]])=>call()]){
      const visit=open("?lang="+lang),[page]=visit;
      assert.ok("wait" in page.dataset);
      end(visit);
      assert.ok(!("wait" in page.dataset));
    }
  }
  const [page,timers]=open("?lang=en");
  assert.ok(!("wait" in page.dataset));
  assert.equal(timers.length,0);
  const css=readFileSync(join(root,"ui/theme.css"),"utf8");
  assert.match(css,/\[data-wait\] body::before \{\s*content:"불러오는 중…"/);
  assert.match(css,/\[data-wait\]:lang\(ja\) body::before \{content:"読み込み中…"/);
  assert.match(script("locale"),/delete root\.dataset\.wait/);
  assert.match(readFileSync(join(root,"explore/main.js"),"utf8"),/delete document\.documentElement\.dataset\.wait/);
});

test("a 3D view takes the wheel only after a press, with a modifier or from a pinch",()=>{
  const listeners={};
  runInNewContext(script("boot"),{document:{documentElement:{dataset:{}}},location:{search:""},
    URLSearchParams,localStorage:null,addEventListener:(type,call)=>{listeners[type]=call;}});
  const view={tagName:"CANVAS"},other={tagName:"CANVAS"},text={tagName:"P"};
  const zooms=(target,keys={})=>{
    let reaches=true;
    listeners.wheel({target,...keys,stopPropagation(){reaches=false;}});
    return reaches;
  };
  assert.equal(zooms(view),false);
  assert.equal(zooms(text),true);
  assert.equal(zooms(view,{ctrlKey:true}),true);
  assert.equal(zooms(view,{metaKey:true}),true);
  listeners.pointerdown({target:view});
  assert.equal(zooms(view),true);
  assert.equal(zooms(other),false);
  listeners.pointerout({target:text});
  assert.equal(zooms(view),true);
  listeners.pointerout({target:view});
  assert.equal(zooms(view),false);
  assert.match(readFileSync(join(root,"ui/theme.css"),"utf8"),/^canvas \{touch-action:pan-y !important\}$/m);
});

test("simulated cable results are not called measurements",()=>{
  for(const page of ["cable","retry"]){
    const html=readFileSync(join(root,page,"index.html"),"utf8").replace(/href="[^"]*"/g,"");
    assert.doesNotMatch(html,/\bmeasure(d|ments)\b|unclassified</i,page);
    for(const [,text] of html.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g))assert.ok(Object.hasOwn(labels,text),text);
    assert.match(html,/<h2[^>]*>Simulat/);
  }
});

test("oscillator embeds the verified sampling model without changes",()=>{
  const html=readFileSync(join(root,"lab/oscillator.html"),"utf8");
  const model=readFileSync(join(root,"../../experiments/seismic/sampling.js"),"utf8");
  assert.equal(html.split('<script id="model">\n')[1].split('</script>')[0],model);
});

test("paired samples compare absolute peaks at a shared initial velocity",()=>{
  const html=readFileSync(join(root,"lab/oscillator.html"),"utf8");
  const sandbox={};
  for(const id of ["model","comparison"]){
    runInNewContext(html.split(`<script id="${id}">`)[1].split("</script>")[0],sandbox);
  }
  const {comparePeaks,seismicOscillator}=sandbox;
  const model=seismicOscillator(0);
  const a=model.samplingError(0.21,500,0);
  const b=model.samplingError(0.21,500,0.5);
  assert.equal(comparePeaks(a,b).best,"B");
  assert.equal(comparePeaks(b,a).best,"A");
  assert.ok(Math.abs(comparePeaks(a,b).delta-210/(2*Math.PI))<1e-10);
  assert.equal(comparePeaks(b,model.samplingError(0.21,250,0)).best,"");
  assert.equal(comparePeaks(model.samplingError(0,1),model.samplingError(0,500,359/360)).best,"");
});

test("the loading note knows the size of the engine",()=>{
  assert.equal(engineBytes,statSync(join(import.meta.dirname,"node_modules/@mujoco/mujoco/mujoco.wasm")).size);
});

test("no page blames the browser for a simulation that did not arrive",()=>{
  for(const file of readdirSync(root,{recursive:true}).filter(name=>/\.(js|html)$/.test(name)))
    assert.doesNotMatch(readFileSync(join(root,file),"utf8"),/could not load[^"]*WebGL/,file);
  for(const text of ["The simulation could not open. Check your connection and try again.",
    "This browser cannot show the 3D views. They need WebGL 2.","Try again"]){
    assert.ok(script("locale").includes(text));
    assert.ok(Object.hasOwn(labels,text),text);
  }
});
