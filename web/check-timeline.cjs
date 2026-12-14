// Optional. Run against a built site with the setup in docs/display.md.
const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const crypto=require("node:crypto");
const root=(process.argv[2]||"http://127.0.0.1:8997/")+"lab/";
const folder=process.argv[3];
const sha=data=>crypto.createHash("sha256").update(data).digest("hex");
const saved=(value)=>({name:"comparison.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(value))});
async function exercise(browser,width,lang,theme){
  const p=await browser.newPage({viewport:{width,height:1250},...mobile(width===390),acceptDownloads:true});
  const errors=[],requests=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("request",r=>requests.push(r.method()+" "+r.url()));
  const find=s=>p.locator(s);
  const text=s=>find(s).innerText();
  const ready=()=>find("#play:enabled").waitFor({timeout:40000});
  const option=(id,value)=>find("#"+id).selectOption(value);
  const fetchFile=async id=>{
    const [file]=await Promise.all([p.waitForEvent("download"),find("#"+id).click()]);
    assert.equal(await file.failure(),null);
    return fs.readFile(await file.path());
  };
  const load=async args=>{
    await p.goto(root+"?lang="+lang+"&theme="+theme+"&"+args);await ready();
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  };
  const stamp=()=>find(".stamp").allInnerTexts();
  const shot=async name=>{
    if(!folder)return;
    const file=path.join(folder,name+"-"+lang+".png");
    const end=await find("#verify-traces").boundingBox();
    const y=await p.evaluate(()=>window.scrollY);
    await p.screenshot({path:file,fullPage:true,clip:{x:0,y:0,width,height:Math.ceil(end.y+y-3)}});
  };
  await load("a=3.2&b=3.2&bc=Search&zoom=1&target=A&layer=Continuous");
  assert.equal(await find(".row button").count(),33);
  await option("sync","peak");
  await option("rate","0.1");
  await option("span","40");
  assert.equal(await text("#clock"),"0 ms");
  assert.deepEqual(await stamp(),["A 2.416 s","B 1.866 s"]);
  assert.equal(await find("#scrub").getAttribute("min"),"1188");
  assert.equal(await find("#scrub").getAttribute("max"),"1228");
  assert.deepEqual((await find("dd").allInnerTexts()).filter((_,i)=>i%3===2),["146.5 N","67.0 N"]);
  if(lang!=="en"){
    assert.doesNotMatch(await text(".transport"),/Align by|trial|relative|save|traces|peak|jump|Plot|window/i);
    assert.doesNotMatch(await text("#verify-traces"),/saved|comparison|current|both/i);
  }
  await shot("fr3-peaks");
  const image=await fetchFile("figure");
  assert.equal(image.readUInt32BE(16),1800);assert.equal(image.readUInt32BE(20),1240);
  if(folder)await fs.writeFile(path.join(folder,"fr3-figure-"+lang+".png"),image);
  const table=await fetchFile("traceCsv");
  const csv=table.toString().trim().split(/\r?\n/);
  const columns=csv.shift().split(",");
  assert.equal(csv.length,4002);
  const get=(row,name)=>row.split(",")[columns.indexOf(name)];
  assert.ok(csv.every(row=>row.split(",").length===columns.length));
  const selected=csv.filter(row=>get(row,"cursor")==="true");
  assert.deepEqual(selected.map(r=>get(r,"relativeMs")),["0","0"]);
  assert.deepEqual(selected.map(r=>Number(get(r,"frame"))),[1208,933]);
  assert.equal(csv.filter(row=>get(row,"inView")==="true").length,82);
  const snap=JSON.parse(await fetchFile("export"));
  const {verify}=await import("./verify-fr3-comparison.js");
  if(folder&&lang==="en"){
    await fs.writeFile(path.join(folder,"fr3-comparison.json"),JSON.stringify(snap));
    await fs.writeFile(path.join(folder,"fr3-traces.csv"),table);
  }
  const check=await verify(snap,table);
  assert.equal(check.samples,4002);
  if(lang==="en")console.log("Node comparison",JSON.stringify(check));
  assert.equal(snap.schema,"mossland.fr3-comparison.v2");
  assert.equal(snap.modelVerified,true);
  assert.equal(snap.timeline.spanMs,40);
  assert.equal(snap.display.lang,lang);
  assert.equal(snap.display.theme,theme);
  assert.equal(snap.runs[1].settings.controller,"Search");
  assert.equal(snap.runs[1].weights,null);
  assert.ok(snap.runs.every(row=>row.trial.path==="study.json"&&row.trial.sha256.length===64));
  assert.equal(Number(get(selected[1],"q7Rad")),snap.runs[1].trace[933].q[6]);
  assert.equal(Number(get(selected[0],"loadN")),snap.runs[0].summary.peak);
  const frame=await find("#scrub").inputValue();
  await find("#scrub").press("ArrowRight");
  assert.equal(await text("#clock"),"+2 ms");
  await find("#origin").click();
  assert.equal(await find("#scrub").inputValue(),frame);
  await find("#play").click();
  await find("#clock").filter({hasText:"+40 ms"}).waitFor();
  await find("#origin").click();
  await option("signal","depth");
  await find("#share").click();
  await p.waitForURL(/sync=peak/);
  const url=new URL(p.url());
  assert.equal(url.searchParams.get("target"),"A");
  assert.equal(url.searchParams.get("speed"),"0.1");
  assert.equal(url.searchParams.get("layer"),"Continuous");
  await p.reload();await ready();
  assert.equal(await find("#signal").inputValue(),"depth");
  assert.equal(await find("#threshold").innerText(),"≥ 24 mm");
  assert.deepEqual(await stamp(),["A 2.416 s","B 1.866 s"]);
  await option("sync","contact");
  assert.deepEqual(await stamp(),["A 1.864 s","B 1.864 s"]);
  assert.equal(await find('#sync [value="retry"]').isDisabled(),true);
  await option("signal","lateral");
  assert.equal(await text("#threshold"),"≤ 2 mm");
  await p.goto(snap.replayUrl);await ready();
  assert.deepEqual(await stamp(),["A 2.416 s","B 1.866 s"]);
  await find("#verify-traces summary").click();
  const before=requests.length;
  await find("#saved").setInputFiles(saved(snap));
  await find("#checked[data-match=true]").waitFor();
  assert.match(await text("#checked"),/4,002/);
  snap.runs[1].trace[1402].load+=.1;
  await find("#saved").setInputFiles(saved(snap));
  await find("#checked[data-match=false]").waitFor();
  await find("#saved").setInputFiles(saved({replayUrl:"https://example.invalid/not-followed"}));
  await find("#checked").filter({hasText:/JSON/}).waitFor();
  assert.equal(requests.length,before);
  await load("a=0&b=3.3&sync=contact&signal=bad&span=23&speed=-1&frame=no");
  assert.ok(await find("#sync").isDisabled());
  assert.equal(await find("#sync").inputValue(),"elapsed");
  assert.equal(await find("#signal").inputValue(),"load");
  assert.equal(await find("#span").inputValue(),"0");
  assert.equal(await find("#rate").inputValue(),"1");
  assert.equal(await text("#clock"),"4.000 s");
  await load("a=3.3&b=3.3&ac=Search&bc=Continuous&sync=retry&span=200&signal=depth");
  assert.equal(await text("#clock"),"0 ms");
  assert.equal(await find("#sync").inputValue(),"retry");
  const retry=JSON.parse(await fetchFile("export"));
  assert.equal(retry.runs[1].trial.path,"feedback/continuous.csv");
  assert.ok(retry.runs.every((run,i)=>run.trace[retry.timeline.anchors[i]].attempt===1));
  await load("study=policy&ac=Affine&bc=Flow&bias=0.75&signal=lateral");
  const policy=JSON.parse(await fetchFile("export"));
  assert.ok(policy.runs.every(item=>item.trial.path==="feedback/bias.csv"&&item.weights.path==="feedback/weights.json"));
  await load("study=stress&replicas=1&ac=Flow+1731&bc=Flow+37&sync=peak&signal=depth&span=200");
  const stress=JSON.parse(await fetchFile("export"));
  if(lang==="en")for(const bundle of [retry,policy,stress])assert.equal((await verify(bundle)).samples,4002);
  assert.equal(stress.runs[0].weights.path,"feedback/weights.json");
  assert.equal(stress.runs[1].weights.path,"seeds/flow-37.json");
  assert.equal(stress.runs[1].trial.path,"seeds/flow-37.csv");
  const weight=await p.request.get(root+stress.runs[1].weights.path);
  assert.equal(sha(await weight.body()),stress.runs[1].weights.sha256);
  assert.ok(requests.every(k=>k.startsWith("GET ")));
  assert.deepEqual(errors,[]);
  console.log("OK",width,lang,theme,"aligned events, three signals, JSON, CSV, PNG, seed hashes, local file checks");
  await p.close();
}
async function fallback(browser){
  const page=await browser.newPage();
  await page.addInitScript(()=>{
    window.Worker=undefined;
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.startsWith("webgl")?null:get.call(this,type,...args);
    };
  });
  await page.goto(root+"?a=3.2&b=3.2&bc=Search&sync=peak&span=40&speed=0.1");
  await page.waitForSelector("#play:enabled",{timeout:45000});
  assert.match(await page.locator("#note").innerText(),/WebGL unavailable/);
  assert.equal(await page.locator("#clock").innerText(),"0 ms");
  for(const id of ["figure","traceCsv"]){
    const [file]=await Promise.all([page.waitForEvent("download"),page.locator("#"+id).click()]);
    assert.equal(await file.failure(),null);
    const bytes=await fs.readFile(await file.path());
    if(id==="figure")assert.equal(bytes.readUInt32BE(16),1800);
    else assert.equal(bytes.toString().trim().split(/\r?\n/).length,4003);
  }
  console.log("OK fallback without WebGL or workers");
  await page.close();
}
(async()=>{
  const browser=await launch();
  try{
    if(folder)await fs.mkdir(folder,{recursive:true});
    for(const args of [[1440,"en","dark"],[390,"ko","light"],[768,"ja","dark"]])await exercise(browser,...args);
    await fallback(browser);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
