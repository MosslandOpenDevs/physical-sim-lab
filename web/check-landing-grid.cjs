// Optional browser test on a built site, with fresh workers and NO live submission.
const {launch,mobile}=require("./check-browser.cjs");
const {readFile,mkdir,writeFile}=require("node:fs/promises");
const {join}=require("node:path");
const assert=require("node:assert/strict");
const base=process.argv[2]||"http://127.0.0.1:9037/",output=process.argv[3];
const root=new URL("robots/landing-grid/",base);
const errors=[];
const snapshot=async(p,name,opts={})=>{if(output)await p.screenshot({path:join(output,name+".png"),...opts});};
const wait=p=>p.waitForSelector("#play:enabled",{timeout:45000});
const trialEntry={name:"착지 실험 7",kp:[39,34,34],kd:[2.4,2.4,2.4],offset:[0,0,0]};
const save=async(p,sel)=>{
  const [d]=await Promise.all([p.waitForEvent("download"),p.click(sel)]);
  return {name:d.suggestedFilename(),text:await readFile(await d.path(),"utf8")};
};
function listen(p){
  p.on("pageerror",error=>errors.push(error.message));
  p.on("response",r=>{if(r.status()>=400)errors.push([r.status(),r.url()]);});
  p.on("request",r=>{if(r.method()!=="GET")errors.push(r.method()+" "+r.url());});
}
async function check(b,width,lang,theme){
  const p=await b.newPage({viewport:{width,height:width>=1200?970:872},...mobile(width<600),acceptDownloads:true});
  listen(p);
  const text=sel=>p.innerText(sel);
  await p.goto(root+"?lang="+lang+"&theme="+theme);await wait(p);
  assert.equal(await p.locator(".viewport canvas").count(),2);
  assert.equal(await p.locator("#grid .cell").count(),width<850?132:780);
  assert.equal(await text("#clock"),"1,742 ms");
  assert.deepEqual(await p.locator(".distance").allTextContents(),["0.994 mm","18.943 mm"]);
  assert.deepEqual(await p.locator(".support").allTextContents(),["3 / 4","4 / 4"]);
  assert.equal(await text("#passes"),"754");
  assert.equal(await text("#failures"),"26");
  assert.equal(await text("#p90"),"690 ms");
  await p.evaluate(()=>document.fonts.ready);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const key=lang+"-"+theme+"-"+width;
  await snapshot(p,"go2-grid-"+key);
  const [sheet]=await Promise.all([p.waitForEvent("download"),p.click("#snapshot")]);
  assert.equal(sheet.suggestedFilename(),"go2-40cm-31deg-1742ms.png");
  const image=await readFile(await sheet.path());
  assert.equal(image.readUInt32BE(16),1600);assert.ok(image.length>40000);
  if(output)await sheet.saveAs(join(output,"sheet-"+key+".png"));
  const sample=await p.locator("#pair").boundingBox();
  if(width===1440)await snapshot(p,"go2-grid-pair",{clip:sample});
  await p.click("#next");assert.equal(await text("#clock"),"1,744 ms");
  await p.click("#back");assert.equal(await text("#clock"),"1,742 ms");
  await p.click("[data-time='1966']");assert.deepEqual(await p.locator(".support").allTextContents(),["4 / 4","4 / 4"]);
  await p.click("[data-time='124']");assert.deepEqual(await p.locator(".support").allTextContents(),["2 / 4","2 / 4"]);
  await p.click("#play");await p.waitForFunction(()=>+document.querySelector("#scrub").value>140);await p.click("#play");
  await p.click("[data-time='1742']");await p.selectOption("#angle","detail");await p.click("#shapes");
  await p.click("#diagnostics summary");await p.click("#lock");
  assert.equal(await p.locator(".lane canvas").count(),12);
  if(width===1440){
    await p.evaluate(()=>scrollTo(0,0));await snapshot(p,"go2-grid-detail",{clip:sample});
    const lines=(await save(p,"#trace")).text.trimEnd().split("\n");
    assert.equal(lines.length,3003);
    assert.equal(lines[872].split(",")[10],"1");
    assert.equal(lines[2373].split(",")[10],"0");
    assert.equal(lines[1501].split(",")[14],"1");
  }
  await p.waitForSelector("#nativeReport button");
  assert.deepEqual(await p.locator("#effects b").allTextContents(),["A  752","B  754","A  754","B  754","A  753","B  754"]);
  await p.click("#nativeReport button");await wait(p);assert.equal(await text("#clock"),"1,740 ms");
  await p.locator("#cutoffs button").nth(2).click();
  assert.equal(await p.locator("#effects b").nth(2).textContent(),"A  753");
  assert.equal(await p.locator("#effects b").nth(4).textContent(),"A  752");
  assert.equal(await p.locator("#passes").textContent(),"754");
  await p.click("#nativeReport button");await wait(p);
  assert.equal(await text("#clock"),"1,742 ms");
  await p.click("#split");await wait(p);assert.equal(await p.inputValue("#roll"),"-31");
  assert.equal(await text("#clock"),"1,740 ms");
  await p.locator(".cell[aria-pressed=true]").press("ArrowRight");await wait(p);
  assert.equal(await p.inputValue("#roll"),"-30");
  await p.click("#start");await wait(p);
  assert.deepEqual([await p.inputValue("#height"),await p.inputValue("#roll"),await text("#clock")],["40","8","166 ms"]);
  await p.selectOption("#base","damped");await wait(p);
  assert.match(await p.locator(".outcome").first().textContent(),/310 ms/);
  await p.click("[data-ms='800']");assert.equal(await p.inputValue("#layer"),"time");
  assert.deepEqual(await p.locator(".counter b").allTextContents(),["708 / 780","718 / 780"]);
  await p.click("#link");
  const link=new URL(p.url());
  assert.equal(link.searchParams.get("base"),"damped");
  assert.equal(link.searchParams.get("cutoff"),"0.99");
  assert.equal(link.searchParams.has("name"),false);
  const shared=await b.newPage();
  await shared.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw new Error("No storage");}}));
  listen(shared);await shared.goto(link.href);await wait(shared);
  for(const field of ["angle","height","roll","base","lab-language","layer","deadline","scrub"])
    assert.equal(await shared.inputValue("#"+field),await p.inputValue("#"+field),field);
  assert.equal(await shared.getAttribute("html","data-theme"),theme);
  assert.equal(await shared.getAttribute("#lock","aria-pressed"),"true");
  assert.equal(await shared.getAttribute("#shapes","aria-pressed"),"true");
  await shared.close();
  await p.click("#zoom");assert.equal(await p.locator("#grid .cell").count(),width<850?780:132);
  await p.selectOption("#layer","contact");assert.equal(await text("#failures"),"26");
  await p.click("#board button:first-of-type",{strict:false});await wait(p);
  await p.fill("#numbers input","120");assert.ok(await p.isDisabled("#run"));
  await p.fill("#numbers input","40");await wait(p);assert.equal(await text("#passes"),"—");
  await p.click("#run");await p.waitForFunction(()=>document.querySelector("#progress").value>=4);
  await p.click("#stop");await p.waitForSelector("#run:enabled");
  const n=await p.locator("#progress").evaluate(el=>el.value);
  assert.ok(n>=4&&n<780);assert.ok(await p.isDisabled("#results"));
  await p.click("#run");await p.waitForFunction(n=>document.querySelector("#progress").value>n,n);
  await p.fill("#numbers input","38.25");await wait(p);
  assert.ok(await p.isDisabled("#download"));assert.equal(await text("#passes"),"—");
  await p.setInputFiles("#file",{name:"bad.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...trialEntry,rank:1}))});
  await p.waitForFunction(()=>!!document.querySelector("#problem").textContent);
  assert.equal(await p.inputValue("#numbers input"),"38.25");
  await p.setInputFiles("#file",{name:"lab-test.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(trialEntry))});
  await p.waitForFunction(()=>document.querySelector("#name").value==="착지 실험 7");await wait(p);
  assert.equal(await p.inputValue("#handle"),"lab-test");
  await p.click("#link");assert.ok(!decodeURIComponent(p.url()).includes("착지"));assert.ok(!p.url().includes("lab-test"));
  await p.close();
  console.log(key,"pose, trace, sharing, cancellation, import OK");
}
async function withoutWebGL(b){
  const p=await b.newPage({viewport:{width:390,height:880}});
  listen(p);
  await p.addInitScript(()=>{
    const orig=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      if(kind.startsWith("webgl"))return null;
      return orig.call(this,kind,...args);
    };
  });
  await p.goto(root+"?v=unknown&lang=en");await wait(p);
  assert.equal(await p.locator(".viewport canvas").count(),0);
  assert.equal(await p.innerText("#clock"),"1,742 ms");
  assert.ok(await p.isVisible("#warning"));
  assert.ok(await p.isDisabled("#snapshot"));
  assert.equal(await p.locator("#board a[download]").count()>=2,true);
  await p.click("#diagnostics summary");
  assert.equal((await save(p,"#trace")).text.trimEnd().split("\n").length,3003);
  assert.equal(await p.innerText("#passes"),"754");
  await p.close();
  console.log("unavailable WebGL, invalid link and independent downloads OK");
}
async function full(b,id){
  const p=await b.newPage({viewport:{width:1440,height:990},acceptDownloads:true});
  listen(p);
  await p.goto(root+"?preset="+id);await wait(p);
  const hash=data=>require("node:crypto").createHash("sha256").update(data).digest("hex");
  const start=Date.now();await p.click("#preview");
  await p.waitForFunction(()=>document.querySelector("#progress").value===24&&!document.querySelector("#run").disabled);
  const previewMs=Date.now()-start;
  assert.equal(await p.innerText("#passes"),{reference:"22",damped:"20",example:"24"}[id]);
  assert.ok(await p.isDisabled("#download")&&await p.isDisabled("#results"));
  await p.click("#run");
  await p.waitForFunction(()=>document.querySelector("#progress").max===780);
  assert.ok(await p.locator("#progress").evaluate(el=>el.value>=24));
  await p.waitForSelector("#results:enabled",{timeout:180000});
  const elapsedMs=Date.now()-start;
  const expected=await readFile(join(__dirname,"public/robots/landing-grid/data",id+".csv"),"utf8");
  const results=await save(p,"#results");
  const lines=expected.trimEnd().split("\n");
  const compare=results.text.trimEnd().split("\n").filter((line,i)=>line!==lines[i]);
  console.log(id,{previewMs,elapsedMs,hash:hash(results.text),different:compare.length},compare.slice(0,2));
  if(output)await writeFile(join(output,id+".csv"),results.text);
  assert.equal(hash(results.text),hash(expected));
  assert.equal(await p.locator("#auditBar").evaluate(el=>el.value),780);
  assert.match(await p.innerText("#auditCounts"),/780 \/ 780/);
  assert.equal(await p.isVisible("#auditDiff"),false);
  const receipt=JSON.parse((await save(p,"#receipt")).text);
  assert.equal(receipt.sha256,hash(expected));assert.equal(receipt.score.runs,780);
  assert.equal(receipt.mode,"browser");assert.equal(receipt.parameters.length,9);
  await p.fill("#name","검증 研究室 1");await p.fill("#handle","test-lab");
  const entry=await save(p,"#download");
  assert.equal(entry.name,"test-lab.json");assert.equal(JSON.parse(entry.text).name,"검증 研究室 1");
  assert.deepEqual(Object.keys(JSON.parse(entry.text)).sort(),["kd","kp","name","offset"]);
  assert.equal(await p.locator("#board button").filter({hasText:"검증"}).count(),0);
  await p.close();
}
(async()=>{
  if(output)await mkdir(output,{recursive:true});
  const b=await launch();
  try{
    if(process.env.GRID_FULL)for(const id of process.env.GRID_FULL.split(","))await full(b,id);
    else {await withoutWebGL(b);for(const [w,l,m] of [[1440,"en","dark"],[390,"ko","light"],[768,"ja","dark"],[320,"ja","light"]])await check(b,w,l,m);}
    assert.deepEqual(errors,[]);
  }finally{if(errors.length)console.error(errors);await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;})
