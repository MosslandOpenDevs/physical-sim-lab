const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const base=process.argv[2]||"http://127.0.0.1:46502/";
(async()=>{
 const b=await launch();
 try{
 for(const [width,height,lang,pair,ms,force] of [
   [1440,900,"en","247.5/0",864,"346.8"],
   [820,1180,"ja","225/50",1012,"351.1"],
   [390,844,"ko","247.5/50",848,"332.2"],
   [844,390,"ko","225/100",1024,"489.2"]
 ]){
   const touch=width<1000;
   const page=await b.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:touch?"reduce":"no-preference"});
   await page.goto(base+"robots/workspace/?rate=1&lang="+lang);
   const activate=selector=>touch?page.tap(selector):page.press(selector,"Enter");
   await page.waitForSelector("#play:enabled",{timeout:60000});
   await activate('[data-pair="'+pair+'"]');
   await page.waitForSelector("#watch:enabled",{timeout:60000});
   assert.match(await page.innerText("#status"),/✓/);
   assert.equal(await page.innerText("#time"),"+"+ms+" ms");
   assert.match(await page.innerText("#footKey"),new RegExp("◆.*"+ms+" ms"));
   assert.match(await page.innerText("#fallKey"),new RegExp("▼.*"+(pair.startsWith("225")?1056:892)+" ms"));
   assert.ok(await page.isVisible("#footPin")&&await page.isVisible("#fallPin"));
   assert.ok((await page.innerText("#elapsed")).includes("+"+ms+" ms"));
   assert.ok((await page.locator(".loads .loaded").allTextContents()).some(text=>text.includes(force)));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
     [...document.querySelectorAll(".examples,.robot,.loads,#watch")].every(n=>{
       const r=n.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;
     })),lang+" "+width+" comparison in view");
   await activate("#zero");
   await activate("#watch");
   await page.waitForFunction(ms=>document.querySelector("#time").textContent==="+"+ms+" ms"&&
     new URL(location.href).searchParams.get("ms")===String(ms),ms);
   assert.equal(await page.inputValue("#rate"),"1");
   console.log(width,lang,pair,ms,force);
   await page.close();
 }
 const p=await b.newPage({viewport:{width:1400,height:1020}});
 p.on("pageerror",console.error);
 p.on("console",msg=>{if(msg.type()==="error")console.error(msg.text().slice(0,300));});
 // Hold the model back: the archive alone must fill the page at its full height.
 for(const [width,height] of [[1400,1020],[820,1180],[390,844]]){
   const page=await b.newPage({viewport:{width,height}});
   let open,held=0;const gate=new Promise(resolve=>{open=resolve;});
   await page.route("**/g1.mjb.gz",async route=>{held++;await gate;await route.continue();});
   await page.goto(base+"robots/workspace/?lang=en&theme=dark");
   await page.waitForFunction(()=>document.querySelector(".cap strong").textContent);
   await page.waitForTimeout(1500);
   assert.equal(held,1);
   assert(await page.isDisabled("#play"));
   assert.deepEqual(await page.locator(".cap strong").allTextContents(),["Fell +862 ms","Upright"]);
   assert.equal(await page.innerText("#time"),"+762 ms");
   assert.equal(await page.locator(".robot.still .wait:visible").count(),2);
   const tall=()=>page.evaluate(()=>document.documentElement.scrollHeight);
   const before=await tall();
   open();
   await page.waitForSelector("main:not([aria-busy]) #play:enabled",{timeout:60000});
   assert.equal(await page.locator(".still,.wait:visible").count(),0);
   assert.equal(await tall(),before,"Height after loading at "+width+" px");
   await page.click("#play");await page.waitForTimeout(200);
   assert(parseInt(await page.innerText("#time"))<0,"A first press starts before the push");
   await page.close();
 }
 {
   // Without the model the page keeps the archive, labels the still and says what failed.
   const page=await b.newPage({viewport:{width:390,height:844}});
   await page.route("**/g1.mjb.gz",route=>route.abort());
   await page.goto(base+"robots/workspace/?lang=en&theme=dark");
   await page.waitForSelector("#pending:visible");
   assert.deepEqual(await page.locator(".wait:visible span").allTextContents(),["Recorded frame","Recorded frame"]);
   assert.equal(await page.locator(".wait progress:visible").count(),0);
   assert.deepEqual(await page.locator(".cap strong").allTextContents(),["Fell +862 ms","Upright"]);
   assert(await page.isDisabled("#play"));
   await page.close();
 }
 // Changing the push timing on a small screen keeps both robots and outcomes in sight.
 for(const [width,height] of [[320,640],[390,844],[820,1180]]){
   const page=await b.newPage({viewport:{width,height}});
   await page.goto(base+"robots/workspace/?lang=en&theme=dark");
   await page.waitForSelector("main:not([aria-busy]) #play:enabled",{timeout:60000});
   assert.ok(await page.evaluate(()=>document.querySelector("#watch").getBoundingClientRect().bottom<=innerHeight),"First action on screen: "+width);
   const button=page.locator("#strip button").nth(12);
   await button.evaluate(e=>e.scrollIntoView({block:"center"}));
   await button.click();
   assert.deepEqual(await page.locator(".cap strong").allTextContents(),["Upright","Fell +728 ms"]);
   for(const node of await page.locator(".cap,.robot").all()){
     const box=await node.boundingBox();
     assert(box.y>=0&&box.y+box.height<=height,"Robots at "+width+" px: "+box.y);
   }
   await page.close();
 }
 await p.goto(base+"robots/workspace/?lang=en&theme=dark");
 const ready=async()=>{
   await p.waitForSelector("#play:enabled",{timeout:60000});
   // The level walk for the overlay is computed after the pair.
   await p.waitForSelector("#ghost:enabled",{state:"attached",timeout:60000});
   console.log(await p.innerText("#status"),await p.innerText("#time"));
   assert.match(await p.innerText("#status"),/✓/);
 };
 await ready();
 assert.equal(await p.innerText("#time"),"+762 ms");
 assert.equal(await p.locator(".robot canvas").count(),2);
 const [download]=await Promise.all([p.waitForEvent("download"),p.click("#export")]);
 const csv=await require("node:fs/promises").readFile(await download.path(),"utf8");
 const data=csv.trim().split("\n").slice(1).map(row=>row.split(",").map(Number));
 assert.equal(data.length,5950);
 assert(data.every(row=>row.length===14&&row.every(Number.isFinite)));
 const [a,bTrace]=data.filter(row=>row[4]===762);
 assert.equal(a[6]+a[7],0);
 assert(Math.abs(bTrace[6]-333)<1);
 console.log("CSV",data.length,a[6],bTrace[6]);
 for(const lang of ["en","ko","ja"]){
   await p.selectOption("#lab-language",lang);
   await p.waitForTimeout(300);
   if(!process.argv[2])await p.screenshot({path:"../output/ws-"+lang+".png"});
 }
 await p.click("#fall");assert.equal(await p.innerText("#time"),"+862 ms");
 await p.click("#before");await p.check("#ghost");
 await p.selectOption("#metric","torque");
 await p.selectOption("#camera","feet");
 await p.click(".plot",{position:{x:30,y:40}});
 const time=await p.innerText("#time");
 await p.reload();await ready();
 assert.equal(await p.innerText("#time"),time);
 assert.equal(await p.inputValue("#metric"),"torque");
 assert(await p.isChecked("#ghost"));
 await p.click("#play");await p.waitForTimeout(500);await p.click("#play");
 assert.notEqual(await p.innerText("#time"),time);
 await p.click("#lab-theme");
 await p.setViewportSize({width:390,height:844});
 await p.click("#next");await ready();
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await p.selectOption("#camera","oblique");await p.uncheck("#ghost");
 if(!process.argv[2])await p.screenshot({path:"../output/ws-mobile.png",fullPage:true});
 await p.selectOption("#j","4");await ready();
 assert(await p.isDisabled("#fall"));
 assert(await p.isHidden("#fallPin"));
 console.log("OK",p.url());
 }finally{await b.close();}
})();
