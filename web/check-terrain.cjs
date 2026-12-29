const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const base=process.argv[2]||"http://127.0.0.1:46502/";
(async()=>{
 const b=await launch();
 try{
 const p=await b.newPage({viewport:{width:1440,height:1030}});
 p.on("pageerror",console.error);
 p.on("console",m=>{if(m.type()==="error")console.error(m.text().slice(0,200));});
 const ready=async()=>{
   await p.waitForSelector("main:not([aria-busy]) #play:enabled",{timeout:60000});
   await p.waitForSelector("#ghost:enabled",{timeout:60000});
   console.log(await p.innerText("#status"),await p.innerText("#time"),await p.locator(".cap strong").allTextContents());
   assert.match(await p.innerText("#status"),/✓/);
 };
 // Hold the model back: the archive alone must fill the page at its full height.
 for(const [width,height] of [[1440,1030],[820,1180],[390,844]]){
   const page=await b.newPage({viewport:{width,height}});
   let open,held=0;const gate=new Promise(resolve=>{open=resolve;});
   await page.route("**/g1-slip.mjb.gz",async route=>{held++;await gate;await route.continue();});
   await page.goto(base+"robots/workspace/terrain.html?lang=en&theme=dark");
   await page.waitForFunction(()=>document.querySelector(".cap strong").textContent&&document.querySelector("#time").textContent);
   assert.deepEqual(await page.locator(".cap strong").allTextContents(),["Fall","Stopped short"]);
   assert.equal(await page.innerText("#time"),"2422 ms");
   assert.equal(await page.locator(".robot.still .wait:visible").count(),2);
   assert.equal(await page.locator(".events button:disabled").count(),7);
   const tall=()=>page.evaluate(()=>document.documentElement.scrollHeight);
   const before=await tall();
   const supportHeight=async()=>page.locator("#supports").evaluate(el=>el.offsetHeight);
   const reserved=await supportHeight();
   assert(reserved>0);
   assert.equal(await page.locator("#supports button:disabled").count(),3);
   assert.equal(await page.innerText("#windowCount"),"—");
   await page.waitForTimeout(1500);
   assert.equal(held,1);
   assert(await page.isDisabled("#play"));
   open();
   await page.waitForSelector("main:not([aria-busy]) #play:enabled",{timeout:60000});
   assert.equal(await page.locator(".still,.wait:visible,.events button:disabled").count(),0);
   assert.equal(await tall(),before,"Height after loading at "+width+" px");
   console.log(width,"height",before,await tall(),"support",reserved);
   assert.equal(await supportHeight(),reserved);
   await page.focus("#diffFirst");
   await page.keyboard.press("Enter");
   assert.equal(await page.inputValue("#scrub"),"2040");
   assert.equal(await supportHeight(),reserved);
   await page.locator(".cap select").nth(1).selectOption("stairs3");
   await page.waitForSelector("main:not([aria-busy]) #play:enabled",{timeout:60000});
   assert.equal(await page.innerText("#windowCount"),"0");
   assert.equal(await page.locator("#supports button:disabled").count(),3);
   assert.equal(await supportHeight(),reserved);
   await page.close();
 }
 {
   // Without the model the page keeps the archive, labels the still and says what failed.
   const page=await b.newPage({viewport:{width:390,height:844}});
   await page.route("**/g1-slip.mjb.gz",route=>route.abort());
   await page.goto(base+"robots/workspace/terrain.html?lang=en&theme=dark");
   await page.waitForSelector("#pending:visible");
   assert(await page.isVisible("#supports"));
   assert.equal(await page.innerText("#windowCount"),"—");
   assert.equal(await page.locator("#supports button:disabled").count(),3);
   assert.deepEqual(await page.locator(".wait:visible span").allTextContents(),["Recorded frame","Recorded frame"]);
   assert.equal(await page.locator(".wait progress:visible").count(),0);
   assert.deepEqual(await page.locator(".cap strong").allTextContents(),["Fall","Stopped short"]);
   assert(await page.isDisabled("#play"));
   await page.close();
 }
 for(const lang of ["ko","ja","en"]){
   await p.goto(base+"reports/04/?lang="+lang+"&theme=dark");
   await p.waitForSelector("#rows .bar");
   assert.equal(await p.locator("#rows .bar").count(),17);
   assert.equal(await p.locator("#rows .fell").count(),4);
   await p.waitForFunction(()=>document.querySelector("main img").naturalWidth>0);
   if(!process.argv[2])await p.screenshot({path:"../output/report04-"+lang+".png"});
 }
 await p.click(".launch");await ready();
 assert.equal(await p.innerText("#time"),"2398 ms");
 await p.waitForTimeout(300);
 await p.click("#diffFirst");
 assert.equal(await p.inputValue("#scrub"),"2040");
 assert.equal(await p.inputValue("#metric"),"rightN");
 assert.equal(await p.locator("#graph rect").count(),3);
 assert.match(await p.innerText("#loadA"),/257\.5 N/);
 assert(await p.isDisabled("#diffPrev"));
 await p.click("#diffNext");
 assert(+await p.inputValue("#scrub")>2040);
 await p.click("#diffPrev");
 assert.equal(await p.inputValue("#scrub"),"2040");
 await p.selectOption("#metric","clearance");
 await p.click("#before");
 await ready();
 assert.equal(await p.innerText("#time"),"2422 ms");
 for(const lang of ["en","ko","ja"]){
   await p.selectOption("#lab-language",lang);
   await p.waitForTimeout(320);
   if(!process.argv[2])await p.screenshot({path:"../output/terrain-"+lang+".png"});
 }
 const [file]=await Promise.all([p.waitForEvent("download"),p.click("#export")]);
 const csv=await require("node:fs/promises").readFile(await file.path(),"utf8");
 assert.equal(csv.trim().split("\n").length,8001);
 await p.click('[data-key="fall"]');assert.equal(await p.innerText("#time"),"2522 ms");
 await p.click("#before");await p.click("#presets button:nth-child(2)");await ready();
 await p.click(".facts>div:nth-child(2) button[data-key=peakMs]");
 assert.equal(await p.innerText("#time"),"3308 ms");
 await p.selectOption("#camera","feet");await p.check("#ghost");
 await p.reload();await ready();
 assert.equal(await p.inputValue("#metric"),"loadedSpeed");
 assert.equal(await p.inputValue("#camera"),"feet");
 await p.click("#play");await p.waitForTimeout(450);await p.click("#play");
 assert.notEqual(await p.innerText("#time"),"3308 ms");
 await p.setViewportSize({width:390,height:844});await p.click("#lab-theme");
 await p.click("#presets button:nth-child(3)");await ready();
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await p.goto(base+"reports/04/?lang=ko&theme=light");
 await p.waitForSelector("a.bar.short");
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await p.click("a.bar.short");await ready();
 assert.equal(await p.innerText("#time"),"2088 ms");
 console.log("OK");
 }finally{await b.close();}
})();
