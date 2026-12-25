// Exercise the actual browser worker, model comparison, records, links and CSV.
// Never writes scores or sends local files to a service.
const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {join}=require("node:path");
const base=process.argv[2]||"http://127.0.0.1:9037/",folder=process.argv[3];
const root=base+"robots/landing-grid/margins/";
const ready=p=>p.waitForSelector('#play:enabled',{timeout:45000});
const failures=[];
async function exercise(b,width,lang,theme){
  const p=await b.newPage({viewport:{width,height:width<600?882:1080},...mobile(width<600),acceptDownloads:true});
  p.on("pageerror",e=>failures.push(e.stack));
  p.on("response",r=>{if(r.status()>=400)failures.push(r.url());});
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>window.shared=text}});
  });
  const get=s=>p.locator(s);
  const act=async s=>{await p.click(s);await ready(p);};
  const url=()=>new URL(p.url());
  const guard=async()=>{
    assert.equal(await get("#status").getAttribute("data-error"),"false");
    assert.equal(await get(".viewport canvas").count(),2);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  };
  const shot=async(name,selector,fullPage=false)=>{
    if(!folder)return;
    const path=join(folder,name+"-"+lang+"-"+theme+"-"+width+".png");
    if(selector)await get(selector).screenshot({path});else await p.screenshot({path,fullPage});
  };
  await p.goto(root+"?lang="+lang+"&theme="+theme);
  await ready(p);await guard();
  assert.deepEqual(await get(".distance").allInnerTexts(),["1.031913 mm","0.949766 mm"]);
  assert.equal(await get("#delta1").innerText(),"-0.234 µm");
  assert.equal(await get("#separation").innerText(),"1,742 ms");
  assert.equal(await get("#source").evaluate(a=>new URL(a.href).searchParams.get("row")),"1190");
  assert.deepEqual(await get(".outcome").evaluateAll(items=>items.map(b=>b.dataset.fail)),["false","true"]);
  await shot("margins");
  if(width===1440){await shot("evidence","#evidence");await shot("art","#pair");}
  if(width===390)await shot("mobile",null,true);
  await act("#back");assert.equal(await get("#clock").innerText(),"1,748 ms");
  await act("#next");await p.click(".scales button:last-child");
  await get("#gaps").click({position:{x:60,y:110}});
  assert.ok(Number(url().searchParams.get("ms"))<220);
  await act("#opposite");await guard();
  assert.equal(url().searchParams.get("margin"),"0.99");
  assert.equal(await get("#clock").innerText(),"1,744 ms");
  assert.deepEqual(await get(".outcome").evaluateAll(items=>items.map(b=>b.dataset.fail)),["false","true"]);
  await p.click('[data-window="40"]');await p.selectOption("#angle","detail");
  await act("#shapes");await shot("opposite");
  await act("#link");
  const shared=await p.evaluate(()=>window.shared);
  const params=new URL(shared).searchParams;
  assert.deepEqual(["roll","view","shapes","ms","lang","theme"].map(k=>params.get(k)),["31","detail","1","1744",lang,theme]);
  await p.goto(shared);await ready(p);await guard();
  assert.equal(await get("#angle").inputValue(),"detail");
  assert.equal(await get("#shapes").getAttribute("aria-pressed"),"true");
  const [download]=await Promise.all([p.waitForEvent("download"),p.click("#trace")]);
  const rows=(await fs.readFile(await download.path(),"utf8")).trim().split("\n");
  assert.equal(rows.length,1502);
  assert.deepEqual(rows[873].split(",").slice(0,7),["40","31","A","0.99","20","RR_thigh","1744"]);
  await act("#twin");
  assert.deepEqual(await get(".outcome").evaluateAll(items=>items.map(b=>b.dataset.fail)),["false","false"]);
  await act("#same");assert.equal(await get("#separation").innerText(),"—");
  await act("#foot");assert.equal(await get("#original").innerText(),"—");
  assert.equal(await get("#fixed-min").innerText(),"—");
  await p.click("#play");await p.waitForFunction(()=>Number(document.getElementById("scrub").value)>330);
  await p.click("#play");assert.ok(+url().searchParams.get("ms")>330);
  await p.selectOption("#controller","C");
  await p.selectOption("#height","80");await p.selectOption("#roll","-32");
  await act('[data-mode="noBodyMargin"]');await guard();
  assert.deepEqual(["height","roll","controller","margin"].map(k=>url().searchParams.get(k)),["80","-32","C","0"]);
  await p.selectOption("#lab-language",lang==="en"?"ja":"en");
  await p.click("#lab-theme");await guard();
  assert.equal(await get("#controller").inputValue(),"C");
  await p.close();
  console.log(width,lang,theme,"both split verdicts, shared view, replay and trace");
}

async function fallback(b){
  const p=await b.newPage({viewport:{width:390,height:850}});
  await p.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,...args){return String(k).startsWith("webgl")?null:get.call(this,k,...args);};
    Object.defineProperty(window,"localStorage",{get:()=>{throw new Error("Off");}});
    Object.defineProperty(navigator,"clipboard",{value:undefined});
  });
  await p.goto(root+"?controller=constructor&ms=50&ms=51&margin=0.333&lang=ja&theme=light");await ready(p);
  assert.ok(await p.locator("#warning").isVisible());
  assert.equal(await p.locator(".scene canvas").count(),0);
  assert.equal(await p.innerText("#new-min"),"0.949766 mm");
  await p.click("#link");await p.locator("#moss-say:not(:empty)").waitFor();
  await p.route(root+"native.csv",r=>r.fulfill({body:"invalid\n",contentType:"text/csv"}));
  await p.goto(root+"?lang=en");
  await p.waitForSelector("#status[data-error=true]");
  assert.ok(await p.locator("#trace").isDisabled());
  assert.ok(await p.locator("#source").isHidden());
  await p.close();console.log("No storage, WebGL or clipboard, invalid settings and hash failure");
}
(async()=>{
  if(folder)await fs.mkdir(folder,{recursive:true});
  const browser=await launch();
  try{
    for(const layout of [[1440,"en","dark"],[1440,"ko","dark"],[1440,"ja","light"],[768,"en","light"],[390,"ko","light"],[320,"ja","dark"]])
      await exercise(browser,...layout);
    await fallback(browser);assert.deepEqual(failures,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
