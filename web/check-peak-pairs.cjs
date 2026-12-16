// Exercise the built site. Pass its root URL and optionally a capture folder.
// With --matrix, check all 24 display combinations in the selected engine.
const assert=require("node:assert/strict");
const {mkdir,readFile}=require("node:fs/promises");
const {join}=require("node:path");
const {launch,mobile}=require("./check-browser.cjs");
const root=new URL("lab/shapes/",process.argv[2]);
const out=process.argv[3]?.startsWith("--")?null:process.argv[3];
const matrix=process.argv.includes("--matrix");
const scene="family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&magnify=2&compare=peak";
const errors=[];
const times=["3.69450 s","2.93850 s"],loads=["158.418 N","203.466 N"];
const data=(p,cls)=>p.locator("#pair ."+cls).allTextContents();
const ready=p=>p.waitForSelector('#replay[aria-busy=false] #peak-json:enabled:visible',{timeout:60000});
async function fit(p){
  const over=await p.evaluate(()=>{
    const bad=[...document.querySelectorAll("#replay button,#replay label,.event-stats,.peak-change,.instant,.inspect-files,#inspector")].filter(el=>
      el.clientWidth&&(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2));
    return [Math.max(0,document.documentElement.scrollWidth-innerWidth-1),...bad.map(e=>e.id||e.innerText)];
  });
  assert.deepEqual(over,[0]);
}
async function download(p,selector){
  const [d]=await Promise.all([p.waitForEvent("download"),p.click(selector)]);
  return readFile(await d.path(),"utf8");
}
async function open(browser,width,flat=false){
  const p=await browser.newPage({viewport:{width,height:width<800?900:980},acceptDownloads:true,...mobile(width<600)});
  p.on("pageerror",e=>errors.push(e.message));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.url());});
  await p.addInitScript(flat=>{
    Object.defineProperty(window,"localStorage",{get(){throw Error("No storage");}});
    Object.defineProperty(navigator,"clipboard",{value:undefined});
    if(flat){
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        return kind.startsWith("webgl")?null:get.call(this,kind,...args);
      };
    }
  },flat);
  return p;
}
async function check(browser,width,lang,theme){
  const p=await open(browser,width);
  const label=[lang,theme,width].join("-");
  const act=async selector=>{await p.click(selector);await ready(p);};
  const capture=async name=>{
    if(!out)return;
    await p.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    await p.locator("#replay").screenshot({animations:"disabled",path:join(out,name+"-"+label+".png")});
  };
  try{
    await p.goto(root+"?"+scene+"&phase=500&theme="+theme+"&lang="+lang+"#replay");
    await ready(p);await fit(p);
    assert.equal(await p.getAttribute("html","lang"),lang);
    assert.equal(await p.getAttribute("html","data-theme"),theme);
    assert.equal(await p.locator(".viewport canvas").count(),2);
    assert.equal(await p.locator("#starts button").count(),8);
    assert.equal(await p.innerText("#compare-peaks"),{en:"Compare contacts",ko:"접촉 비교",ja:"接触を比較"}[lang]);
    assert.equal(await p.innerText("#peak-delta"),"+45.048 N");
    assert.equal(await p.innerText("#time-difference"),"−756.00 ms");
    assert.deepEqual(await data(p,"instant"),times);
    assert.deepEqual(await data(p,"peak-time"),times);
    assert.deepEqual(await data(p,"load"),loads);
    assert.deepEqual(await data(p,"peak-value"),loads);
    const outcome=await data(p,"result");
    assert.equal(outcome[0],outcome[1]);assert.ok(outcome[0]);
    await capture("peaks");
    if(width<600)await p.tap("[data-start='0']");
    else await p.click("[data-start='0']");
    await ready(p);
    assert.equal(await p.innerText("#peak-delta"),"−1.709 N");
    assert.deepEqual(await data(p,"load"),["158.524 N","156.814 N"]);
    assert.deepEqual(await data(p,"instant"),["3.69400 s","2.72400 s"]);
    assert.deepEqual(await data(p,"result"),outcome);
    await capture("before");
    await act("#peak-example");
    assert.equal(await p.innerText("#start-time"),"500 µs");
    await act("[data-sync=b]");
    assert.deepEqual(await data(p,"instant"),[times[1],times[1]]);
    assert.equal(await p.innerText("#time-difference"),"0.00 ms");
    assert.deepEqual(await data(p,"load"),["117.295 N",loads[1]]);
    assert.deepEqual(await data(p,"peak-value"),loads);
    await act("[data-event=first]");
    assert.deepEqual(await data(p,"instant"),["1.86250 s","1.86250 s"]);
    assert.deepEqual(await data(p,"load"),["20.687 N","20.687 N"]);
    await fit(p);
    await act("#micro-prev");
    assert.deepEqual(await data(p,"instant"),["1.86225 s","1.86225 s"]);
    await act("#micro-home");
    await act("[data-sync=each]");
    if(width===1440)await capture("first");
    await act("[data-event=retry]");
    assert.deepEqual(await data(p,"instant"),["2.70450 s","2.70450 s"]);
    assert.deepEqual(await data(p,"load"),["28.202 N","28.363 N"]);
    await fit(p);
    if(width===1440)await capture("retry");
    await act("[data-start='1500']");
    assert.deepEqual(await data(p,"instant"),["2.70550 s","2.70350 s"]);
    assert.equal(await p.innerText("#time-difference"),"−2.00 ms");
    await act("[data-start='500']");
    await act("[data-event=peak]");
    await act("[data-sync=a]");
    assert.deepEqual(await data(p,"instant"),[times[0],times[0]]);
    await act("[data-sync=each]");
    if(width===1440&&lang==="en"&&theme==="dark")await detailed(p,act);
    console.log(label,"OK");
  }catch(e){
    if(out)await p.screenshot({path:join(out,"error-"+label+".png")}).catch(()=>{});
    console.error(label,p.url());throw e;
  }finally{await p.close();}
}
async function detailed(p,act){
  const json=JSON.parse(await download(p,"#peak-json"));
  assert.deepEqual(json.alignment.instants,[3694500,2938500]);
  assert.ok(json.pair.every(r=>r.sample.us===r.recorded.peakUs&&r.outcome==="shallow"&&r.sample.point.length===3));
  const csv=(await download(p,"#peak-csv")).trim().split("\n").slice(1).map(line=>line.split(","));
  assert.equal(csv.length,8);
  assert.equal(Number(csv[2].at(-1)),json.deltaN);
  assert.deepEqual(csv.filter(r=>Number(r.at(-1))>0).map(r=>r[5]),["500"]);
  await p.focus("[data-start='500']");
  await p.keyboard.press("ArrowRight");await ready(p);
  assert.equal(await p.innerText("#start-time"),"750 µs");
  await p.evaluate(()=>{
    for(const button of document.querySelectorAll("#starts button"))button.click();
    document.querySelector("[data-start='500']").click();
  });
  await ready(p);assert.deepEqual(await data(p,"load"),loads);
  await p.selectOption("#compare-period","1000");await ready(p);
  assert.equal(await p.locator("#starts button").count(),4);
  await p.check("#compare-trim");await ready(p);
  assert.equal(await p.isChecked("#trim"),true);
  await p.selectOption("#compare-period","250");await ready(p);
  assert.equal(await p.locator("#starts button").count(),1);
  assert.ok(await p.isVisible("#one-start"));
  assert.equal(await p.innerText("#start-time"),"0 µs");
  await act("#peak-example");
  assert.equal(await p.isChecked("#trim"),false);
  assert.equal(await p.inputValue("#period"),"2000");
  await act("[data-sync=b]");await act("#micro-next");
  const box=await p.locator(".viewport canvas").first().boundingBox();
  await p.mouse.move(box.x+box.width*.52,box.y+box.height*.5);await p.mouse.down();
  await p.mouse.move(box.x+box.width*.52+30,box.y+box.height*.5-14,{steps:3});await p.mouse.up();
  await p.click("#share");
  const shared=new URL(await p.inputValue("#url"));
  for(const [k,v] of Object.entries({compare:"peak",phase:"500",sync:"b",shiftUs:"250",lang:"en",theme:"dark",magnify:"2"}))
    assert.equal(shared.searchParams.get(k),v,k);
  assert.ok(shared.searchParams.has("yaw")&&shared.searchParams.has("pitch"));
  assert.ok(!shared.searchParams.has("frame")&&!shared.searchParams.has("us"));
  const before=await data(p,"load");
  await p.goto(shared.href);await p.reload();await ready(p);
  assert.deepEqual(await data(p,"instant"),["2.93875 s","2.93875 s"]);
  assert.deepEqual(await data(p,"load"),before);
  assert.equal(new URL(p.url()).searchParams.get("yaw"),shared.searchParams.get("yaw"));
  await p.selectOption("#lab-language","ko");await p.click("#lab-theme");
  assert.deepEqual(await data(p,"load"),before);
  await act("#reset");assert.equal(new URL(p.url()).searchParams.has("yaw"),false);
  await act("[data-view=front]");await act("[data-view=arm]");await act("[data-view=section]");
  await p.click("#sweep");
  await p.waitForFunction(()=>Number(document.querySelector("#micros").value)>-7000);
  await p.click("#sweep");await ready(p);
  const paused=Number(await p.inputValue("#micros"));
  assert.ok(paused<8000);
  await p.click("#sweep");
  assert.ok(Number(await p.inputValue("#micros"))>paused);
  await p.waitForFunction(()=>document.querySelector("#sweep").getAttribute("aria-pressed")==="false",null,{timeout:30000});
  await ready(p);assert.equal(await p.inputValue("#micros"),"8000");
  await act("#micro-home");
  await act("#phase-bars [data-phase='0']");
  assert.equal(await p.innerText("#start-time"),"0 µs");
  await p.click("#fast-link");
  assert.equal(new URL(await p.inputValue("#fast-url")).searchParams.has("compare"),false);
  await act("#record-pair");await p.click("#regular");
  assert.equal(await p.isVisible("#inspector"),false);
  assert.equal(await p.isVisible("#time"),true);
  assert.ok(!new URL(p.url()).searchParams.has("compare"));
  await act("#compare-peaks");
  await act("#swap");
  assert.equal(await p.innerText("#peak-delta"),"+1.709 N");
  await p.selectOption("#block","coarse");await ready(p);
  assert.equal(await p.locator("#starts button").count(),1);
  await act("#peak-example");assert.deepEqual(await data(p,"load"),loads);
}
async function fallback(browser){
  const p=await open(browser,390,true);
  try{
    await p.goto(root+"?"+scene.replace("x=-1.6&c=0.4","x=0&c=0.7")+"&sync=b&shiftUs=125#replay");
    await ready(p);await fit(p);
    assert.ok(await p.locator("#pair.flat").count());
    assert.equal(await p.isDisabled("[data-sync=b]"),true);
    assert.equal(await p.locator(".absent:visible").count(),1);
    assert.equal((await data(p,"load"))[1],"—");
    assert.equal(await p.inputValue("#micros"),"0");
    await p.click("[data-sync=a]");await ready(p);
    assert.equal(await p.locator(".absent:visible").count(),0);
    assert.equal((await data(p,"load"))[1],"0.000 N");
    await p.selectOption("#a","probe-joints");await ready(p);
    assert.equal(await p.locator(".absent:visible").count(),2);
    assert.equal(await p.isDisabled("#sweep"),true);
    assert.ok(JSON.parse(await download(p,"#peak-json")).pair.every(r=>r.sample===null));
    await p.click("#peak-example");await ready(p);
    assert.deepEqual(await data(p,"load"),loads);
    console.log("Flat views, missing loads, malformed times OK");
  }finally{await p.close();}
}
(async()=>{
  if(out)await mkdir(out,{recursive:true});
  const browser=await launch();
  try{
    for(const lang of ["en","ko","ja"])for(const theme of ["dark","light"]){
      for(const width of matrix?[1440,768,390,320]:[theme==="dark"?1440:390])
        await check(browser,width,lang,theme);
    }
    await fallback(browser);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
