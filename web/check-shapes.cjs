// Interactive browser checks on a built study. No submissions or uploads.
const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const {readFile,mkdir}=require("node:fs/promises");
const {join}=require("node:path");
const root=new URL("lab/shapes/",process.argv[2]||"http://127.0.0.1:9037/");
const dir=process.argv[3],errors=[];
const ready=p=>p.waitForSelector("#play:enabled",{timeout:40000});
const shot=async(p,name,locator)=>{if(dir)await (locator?p.locator(locator):p).screenshot({path:join(dir,name+".png")});};
async function save(p,selector){
  const [d]=await Promise.all([p.waitForEvent("download"),p.click(selector)]);
  return [d.suggestedFilename(),await readFile(await d.path(),"utf8")];
}
const json=async p=>JSON.parse((await save(p,"#receipt"))[1]);
function listen(p){
  p.on("pageerror",e=>errors.push(e.message));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.url());});
  p.on("request",r=>{if(r.method()!=="GET")errors.push(r.method()+" "+r.url());});
}
function compare(r){
  assert.equal(r.pair[0].native.packet,r.pair[1].native.packet);
  assert.equal(r.sensorWindow.raw.length,25);
  for(const row of r.pair){
    assert.equal(row.native.outcome,row.browser.outcome);
    assert.equal(row.native.firstContactMs,row.browser.firstContactMs);
    assert.equal(row.native.heldMs,row.browser.heldMs);
    assert.equal(row.native.peakContactMs,row.browser.peakContactMs);
    assert.ok(Math.abs(row.native.peakContactN-row.browser.peakContactN)<.02);
    assert.ok(Math.abs(row.native.gapMm-row.browser.gapMm)<.001);
  }
}
function trace(csv,score){
  const [header,...rows]=csv.trimEnd().split("\n").map(s=>s.split(","));
  assert.equal(rows.length,2001);
  const at=(i,k)=>rows[i][header.indexOf(k)];
  for(const [i,row] of rows.entries()){
    assert.equal(row.length,header.length);
    assert.equal(+at(i,"ms"),2*i);
  }
  assert.equal(+at(2000,"tipZmm"),score.depthMm);
  assert.equal(at(2000,"normalN"),"");
  assert.equal(+at(score.peakContactMs/2,"normalN"),score.peakContactN);
  assert.equal(rows.slice(1900).filter(r=>r[header.indexOf("seated")]==="1").length,score.seatedSamples);
  return at;
}

async function demo(b,width,lang,theme){
  const p=await b.newPage({viewport:{width,height:width<800?900:1140},...mobile(width<600),acceptDownloads:true});
  listen(p);
  await p.addInitScript(()=>{Object.defineProperty(window,"localStorage",{get(){throw Error("No storage");}});
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async s=>window.sceneLink=s},configurable:true});
  });
  const name=[lang,theme,width].join("-");
  const param=k=>new URL(p.url()).searchParams.get(k);
  const act=async selector=>{await p.click(selector);await ready(p);};
  const guard=async()=>{
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
    assert.equal(await p.inputValue("#lab-language"),lang);
    assert.equal(await p.getAttribute("html","data-theme"),theme);
  };
  await p.goto(root+"?lang="+lang+"&theme="+theme);await ready(p);await guard();
  assert.equal(await p.locator(".viewport canvas").count(),2);
  assert.equal(await p.locator("#grid button").count(),27);
  assert.equal(await p.inputValue("#time"),"3726");
  await shot(p,name+"-gain");await shot(p,name+"-pair","#replay");
  const good=await json(p);compare(good);
  assert.deepEqual(good.pair.map(r=>r.browser.outcome),["shallow","held"]);
  assert.deepEqual(good.pair.map(r=>r.browser.firstContactMs),[1864,1864]);
  assert.equal(good.pair[1].browser.heldMs,700);
  assert.equal(param("seed"),"17");
  await p.click("#first");
  assert.equal(await p.inputValue("#time"),"1864");await shot(p,name+"-first","#replay");
  await p.click("#play");
  await p.waitForFunction(()=>Number(document.querySelector("#time").value)>1920);
  await p.click("#play");
  const pause=Number(await p.inputValue("#time"));
  assert.ok(pause>1920&&pause<4000);
  await p.click("#finish");
  assert.equal(await p.inputValue("#time"),"4000");
  await p.focus("#time");await p.keyboard.press("ArrowLeft");
  assert.equal(await p.inputValue("#time"),"3998");
  await p.click("#highest");assert.equal(param("ms"),"3726");
  await p.click("[data-view=arm]");assert.equal(param("view"),"arm");
  if(width>800)await shot(p,name+"-arm","#replay");
  await p.click("[data-view=front]");await p.click("[data-view=section]");
  await act("#loss");const lost=await json(p);compare(lost);
  assert.deepEqual(lost.pair.map(r=>r.browser.outcome),["held","shallow"]);
  assert.equal(lost.settings.x,1.6);
  if(width>800)await shot(p,name+"-loss","#replay");
  await act("#swap");
  assert.equal(param("b"),"probe-joints");await act("#swap");
  await act("#grid [data-family=diamond][data-x='0.8']");
  assert.equal(param("family"),"diamond");assert.equal(param("x"),"0.8");
  await p.selectOption("#block","medium");await ready(p);await guard();
  await p.selectOption("#block","axial");await ready(p);assert.equal(param("block"),"axial");
  await p.selectOption("#a","knownOffset");await ready(p);
  assert.equal((await json(p)).pair[0].native.reference,"knownOffset");
  await act("#gain");await act("#freeze-toggle");
  const frozen=await json(p);compare(frozen);
  assert.deepEqual(frozen.sensorWindow.raw,good.sensorWindow.raw);
  assert.deepEqual(frozen.pair[0].browser,good.pair[0].browser);
  assert.notEqual(frozen.pair[1].browser.shiftXmm,good.pair[1].browser.shiftXmm);
  if(width>=768){
    const [file,txt]=await save(p,"#csv-b");
    assert.equal(file,frozen.pair[1].id+".csv");
    const at=trace(txt,frozen.pair[1].browser);
    for(let i=0;i<25;i++){
      assert.equal(+at(940+5*i,"inputIndex"),i);
      assert.equal(+at(940+5*i,"wristSourceMs"),Math.min(2070,1880+10*i));
    }
    const [,a]=await save(p,"#csv-a");
    const joint=trace(a,frozen.pair[0].browser);
    assert.equal(joint(1060,"wristSourceMs"),"");
    for(let i=0;i<1150;i++)for(const key of ["normalN","tipXmm","fzN","q4Rad"])assert.equal(joint(i,key),at(i,key));
  }
  await p.selectOption("#channel","3");await shot(p,name+"-window","#inputs");
  await act("#freeze-toggle");
  await shot(p,name+"-map","#map");await shot(p,name+"-tables","#findings");
  await act("#missed");
  assert.equal(await p.innerText("#fast-clock"),"3.99825 s");
  assert.match(await p.innerText("#fast-metrics"),/264.45 N/);
  assert.match(await p.innerText("#fast-metrics"),/167.45 N/);
  await shot(p,name+"-sampling","#sampling");
  await p.focus("#fast-index");await p.keyboard.press("ArrowLeft");
  assert.equal(await p.innerText("#fast-clock"),"3.99800 s");
  await p.click("#fast-link");
  const instant=await p.evaluate(()=>window.sceneLink);
  assert.equal(new URL(instant).searchParams.get("us"),"3998000");
  await p.goto(instant);await ready(p);assert.equal(await p.innerText("#fast-clock"),"3.99800 s");
  if(width>800){
    const [,body]=await save(p,"#fine-csv");
    const lines=body.trim().split("\n");
    assert.equal(lines.length,16001);
    assert.match(lines.at(-7),/^3998250,0,[^,]+,264.448/);
  }
  await act("#gain");
  const gains=p.locator("#slopes article").nth(1).locator("button").first();
  await gains.click();assert.equal(await p.locator("#flips button").count(),8);
  await p.locator("#flips button").first().click();await ready(p);
  const example=await json(p);compare(example);
  assert.equal(example.pair[1].browser.outcome,"held");
  assert.notEqual(example.pair[0].browser.outcome,"held");
  await p.selectOption("#stratum","s17");
  assert.match(await p.innerText("#contrast"),/\/ 54/);
  await p.locator("#robustness button").nth(2).click();
  await ready(p);assert.equal(param("block"),"coarse");
  await p.locator("details summary").click();await act("#difference");
  assert.equal(await p.locator("#warning").isVisible(),true);
  const diff=await json(p);compare(diff);
  assert.equal(diff.pair[0].id,"primary-skew-400--0800-0-17-probe-joints");
  assert.deepEqual(diff.pair[0].flagged,["contactImpulseNs"]);
  await p.selectOption("#metric","gap");
  await p.click("#share");
  const link=await p.evaluate(()=>window.sceneLink);
  assert.equal(new URL(link).searchParams.get("lang"),lang);
  await p.goto(link);await ready(p);await guard();
  assert.deepEqual((await json(p)).settings,diff.settings);
  await p.close();console.log(name,"matched trial, freeze, gains, impulse warning and shared link OK");
}

async function fallback(b){
  const p=await b.newPage({viewport:{width:390,height:844},...mobile(true)});
  listen(p);
  await p.addInitScript(()=>{
    const old=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,...args){return k.includes("webgl")?null:old.call(this,k,...args);};
  });
  await p.goto(root+"?family=bad&ms=6661&lang=ko");await ready(p);
  assert.ok(await p.locator("#notice").isVisible());
  assert.equal(await p.locator(".viewport canvas").count(),0);
  assert.equal(await p.locator(".plan svg").count(),2);
  assert.equal(await p.inputValue("#time"),"3726");
  await p.click("#first");assert.equal(await p.inputValue("#time"),"1864");
  await p.click("#loss");await ready(p);
  assert.equal((await json(p)).pair[0].browser.outcome,"held");
  await p.close();
  console.log("Non-WebGL fallback and malformed settings OK");
}
(async()=>{
  if(dir)await mkdir(dir,{recursive:true});
  const b=await launch();
  try{
    for(const [width,lang,theme] of [[1440,"en","dark"],[1440,"ko","dark"],[1440,"ja","light"],[390,"ko","light"],[320,"ja","dark"]])
      await demo(b,width,lang,theme);
    await fallback(b);assert.deepEqual(errors,[]);
  }finally{await b.close();if(errors.length)console.error(errors);}
})().catch(e=>{console.error(e);process.exitCode=1;});
