// Optional audit against a locally built site. See docs/display.md.
// axe-core stays in the development environment and is never shipped.
const {launch,mobile,hostedRoutes,waitForDemo}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const base=new URL(process.argv[2]||"http://127.0.0.1:8995/").href;
const output=process.argv[3];
const widths=process.argv.length>4?process.argv.slice(4).map(Number):[320,390,768,1440];
const tags=["wcag2a","wcag2aa","wcag21a","wcag21aa"];
const engine=require("axe-core");
const results=[],errors=[];
const extra="lab/data/?set=clocks&file=switches.csv#viewer";
const dataViews=[extra,
  "reports/?issue=1",
  "reports/2026-12-02/checks/#e5",
  "reports/2026-12-02/?rank=52&deadline=686&sign=31&test=coarse&demo=straight&trim=1&phase=0&metric=miss&key=4&slip=0&flip=1.6",
  "lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling",
  "classroom/?stage=1&baseCm=40&rollDeg=28&ms=618",
  "classroom/?stage=2&baseCm=40&rollDeg=31&ms=1742",
  "classroom/?stage=3&baseCm=40&rollDeg=31&ms=1742&criterion=byTime",
  "classroom/?stage=4&baseCm=40&rollDeg=31&ms=1742#compare",
  "lab/data/?set=shapes&file=data/sampling.csv&row=11#record",
  "lab/data/?set=landing&file=margins/native.csv&row=1190#record",
  "lab/data/?set=foothold&file=support.csv&row=3719#record",
  "lab/data/?set=clocks&file=switches.csv&row=1796#record",
  "lab/data/?set=probe&join=xy&pair=4609#overlap",
];
const browsers=process.env.LAB_BROWSER||"chromium";
async function waitForLayout(page){
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  });
}
async function keyboard(page){
  const region=page.locator(".overflow").filter({has:page.locator("#exchange")});
  const metrics=await region.evaluate(el=>[el.tabIndex,el.scrollWidth-el.clientWidth]);
  if(metrics[1]>1){
    assert.equal(metrics[0],0);
    const cursor=await page.inputValue("#scrub");
    const pos=()=>region.evaluate(el=>el.scrollLeft);
    await region.focus();
    await page.keyboard.press("Home");
    assert.equal(await pos(),0);
    await page.keyboard.press("ArrowRight");
    assert.ok(await pos()>0);
    await page.keyboard.press("End");
    assert.ok(Math.abs(await pos()-metrics[1])<=1);
    await page.keyboard.press("ArrowLeft");
    assert.ok(await pos()<metrics[1]);
    await page.keyboard.press("Home");
    assert.equal(await pos(),0);
    assert.equal(await page.inputValue("#scrub"),cursor);
  }else assert.equal(metrics[0],-1);
}
async function compactFeedback(page,width){
  const report=page.locator("#report");
  const rows=await report.locator("table tr").evaluateAll(list=>list.map(tr=>Array.from(tr.cells,c=>c.textContent)));
  const [labels,...data]=rows;
  assert.equal(data.length,4);
  assert.equal(await report.locator("table").isVisible(),width>540);
  assert.equal(await report.locator(".compact").isVisible(),width<=540);
  assert.deepEqual(await report.locator(".compact h3").allTextContents(),data.map(row=>row[0]));
  assert.deepEqual(await report.locator(".compact dt").allTextContents(),data.flatMap(()=>labels.slice(1)));
  assert.deepEqual(await report.locator(".compact dd").allTextContents(),data.flatMap(row=>row.slice(1)));
}
async function examine(browser,{route,width}){
  const phone=width<600;
  const p=await browser.newPage({viewport:{width,height:phone?844:960},...mobile(phone),reducedMotion:"reduce"});
  p.on("pageerror",e=>errors.push({route,width,message:e.message}));
  p.on("response",res=>{if(res.status()>=400)errors.push({route,width,url:res.url(),code:res.status()});});
  try{
    await p.goto(base+route);
    await waitForDemo(p,route);
    if(route.startsWith("lab/shapes/")&&route.includes("frame="))await p.waitForSelector("#exact:visible");
    if(route==="explore/")await p.locator("#cards summary").evaluateAll(list=>list.forEach(node=>{if(!node.parentElement.open)node.click();}));
    if(route===extra)await p.waitForSelector("#rows a");
    if(route.endsWith("checks/#e5"))await p.click("article:not([hidden]) summary");
    if(route.startsWith("classroom/")&&route.endsWith("#compare")){
      await p.locator("#teaching details:first-of-type summary").click();
    }
    if(route.endsWith("#overlap"))await p.waitForSelector("#pair-cards a");
    if(route.startsWith("lab/data/")&&route.endsWith("#record")){
      await p.waitForSelector("#receipt:enabled");
      await p.locator("#record-details summary").click();
      await p.locator("#provenance summary").click();
      if(await p.locator("#recalculate").isVisible()){
        await p.click("#recalculate");
        await p.waitForSelector("#basis-status[data-status=match]");
        await p.click("#basis summary");
      }
    }
    if(route==="robots/foothold/clocks/")await p.waitForSelector("#ulpChart:visible");
    await p.addScriptTag({content:engine.source});
    for(const lang of ["en","ko","ja"]){
      await p.selectOption("#lab-language",lang);
      for(const theme of ["dark","light"]){
        if(await p.getAttribute("html","data-theme")!==theme)await p.click("#lab-theme");
        await waitForLayout(p);
        const detail=await p.evaluate(async tags=>{
          const findings=await window.axe.run(document,{runOnly:{type:"tag",values:tags},resultTypes:["violations"]});
          const violations=findings.violations.map(x=>({
            rule:x.id,impact:x.impact,count:x.nodes.length,
            examples:x.nodes.slice(0,3).map(n=>({target:n.target,reason:n.failureSummary})),
          }));
          const root=document.documentElement;
          return {violations,lang:root.lang,theme:root.dataset.theme,
            overflow:root.scrollWidth-window.innerWidth,passes:findings.passes.length};
        },tags);
        // Every option can be the selected one, so its text must also be readable then.
        detail.violations.push(...await p.evaluate(async()=>{
          const options=[...document.querySelectorAll("[aria-pressed=false]")].filter(node=>node.checkVisibility());
          if(!options.length)return [];
          options.forEach(node=>node.setAttribute("aria-pressed","true"));
          await new Promise(done=>setTimeout(done,250));
          const {violations}=await window.axe.run({include:options},{runOnly:{type:"rule",values:["color-contrast"]},resultTypes:["violations"]});
          options.forEach(node=>node.setAttribute("aria-pressed","false"));
          return violations.map(x=>({rule:x.id+" when selected",impact:x.impact,count:x.nodes.length,
            examples:x.nodes.slice(0,3).map(n=>({target:n.target,reason:n.failureSummary}))}));
        }));
        assert.equal(detail.lang,lang);
        assert.equal(detail.theme,theme);
        results.push({route,width,...detail});
        if(route==="robots/balance/feedback/")await compactFeedback(p,width);
        if(detail.violations.length||detail.overflow>1)
          console.error(width,lang,theme,route,JSON.stringify(detail.violations),detail.overflow);
      }
    }
    if(route==="lab/step/")await keyboard(p);
    console.log(width,route||"/");
  }catch(e){
    errors.push({width,route,message:e.message});
    console.error(width,route,e.message);
  }finally{await p.close();}
}
(async()=>{
  const local=new URL(base);
  assert.ok(["127.0.0.1","localhost","[::1]"].includes(local.hostname)&&/^https?:$/.test(local.protocol),
    "Serve a local build for this audit");
  assert.ok(base.endsWith("/")&&widths.every(n=>Number.isInteger(n)&&n>=320&&n<=4096));
  const routes=await hostedRoutes(base);
  dataViews.forEach(route=>routes.add(route));
  const queue=widths.flatMap(width=>[...routes].map(route=>({width,route})));
  const browser=await launch(),version=browser.version();
  try{
    async function worker(){
      while(queue.length)await examine(browser,queue.shift());
    }
    await Promise.all([worker(),worker()]);
  }finally{await browser.close();}
  const summary={browser:browsers,version,axe:engine.version,tags,widths,routes:routes.size,views:results.length,
    issues:results.reduce((n,d)=>n+d.violations.length,0),overflow:results.filter(r=>r.overflow>1).length,errors};
  console.log(JSON.stringify(summary));
  if(output){
    await fs.mkdir(output,{recursive:true});
    const sorted=results.sort((a,b)=>a.width-b.width||a.route.localeCompare(b.route,"en"));
    await fs.writeFile(path.join(output,"accessibility.json"),JSON.stringify({summary,results:sorted},null,2)+"\n");
  }
  assert.deepEqual(errors,[]);
  assert.equal(results.length,routes.size*widths.length*6);
  assert.equal(summary.issues+summary.overflow,0);
})().catch(e=>{console.error(e);process.exitCode=1;});
