const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const base=process.argv[2]||"http://127.0.0.1:19721/";
(async()=>{
 const browser=await launch();
 try{
 for(const [width,height,lang,mode] of [
   [320,640,"en","job"],[390,844,"ko","archive"],[820,1180,"ja","job"],
   [844,390,"en","archive"],[1366,768,"ko","job"],[1440,900,"ja","archive"]
 ]){
   const touch=width<1000;
   const p=await browser.newPage({viewport:{width,height},locale:lang,hasTouch:touch,
     colorScheme:mode==="job"?"dark":"light",reducedMotion:touch?"reduce":"no-preference"});
   const errors=[];
   p.on("pageerror",e=>errors.push(e.message));
   const click=s=>touch?p.tap(s):p.press(s,"Enter");
   const check=async pass=>{
     await p.waitForSelector("#saveReview:enabled",{timeout:60000});
     assert.equal(await p.getAttribute("#verdict","data-pass"),String(pass));
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+" overflow");
   };
   if(width===390||width===1366){
     await p.goto(base+"explore/");
     await p.waitForSelector("#lab-language:enabled");
     await click('.review-entry a[href*="review='+mode+'"]');
   }else await p.goto(base+"robots/workspace/?review="+mode+"&lang="+lang);
   await check(true);
   assert.equal(await p.getAttribute("html","lang"),lang);
   assert.equal(await p.locator("#proof>*").count(),4);
   await click("#audit details summary");
   assert.equal(await p.locator("#audit .sources a").count(),4);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"metadata at "+width);
   await click("#audit details summary");
   if(mode==="job"){
     assert.match(await p.innerText("#proof"),/Δ 0\.\d{3} µN/);
     const images=await p.locator(".posePair canvas").evaluateAll(frames=>frames.map(frame=>{
       const data=frame.getContext("2d").getImageData(0,0,frame.width,frame.height).data;
       const colors=[new Set(),new Set()];
       for(let i=0;i<data.length;i+=32)colors[(i/4)%frame.width>=frame.width/2?1:0].add(data[i]);
       return colors.every(side=>side.size>=20);
     }));
     assert.deepEqual(images,[true,true,true,true]);
     await click('[data-time="892"]');
     assert.equal(await p.getAttribute('#proof [aria-current="time"]','data-time'),"892");
     await click("#backReview");
     assert.equal(await p.evaluate(()=>document.activeElement.id),"scenario");
     await p.selectOption("#scenario","outcome");
     await check(false);
     assert.equal(await p.getAttribute("#proof [data-diff]","data-time"),"892");
     await p.selectOption("#scenario","load");
     await check(false);
     const mark='[data-time="864"]';
     assert.match(await p.innerText(mark),/346.8[\s\S]*0.0 → 80.0/);
     assert.equal(await p.getAttribute(mark,"data-diff"),"true");
     await click(mark);
   }else{
     await p.selectOption("#target","terms");
     await p.selectOption("#scenario","lost");
     await check(false);
     assert.ok(await p.isDisabled("#restore"));
     await p.selectOption("#scenario","missing");
     await check(false);
     await click("#restore");
     await check(true);
     await click("#inspectReview");
   }
   assert.match(await p.innerText("#elapsed"),/\+864 ms/);
   const [download]=await Promise.all([p.waitForEvent("download"),click("#saveReview")]);
   const buffer=await require("node:fs/promises").readFile(await download.path());
   const upload=async bytes=>p.setInputFiles("#receiptFile",{name:"receipt.json",mimeType:"application/json",buffer:bytes});
   await upload(buffer);
   await p.waitForFunction(()=>document.querySelector("#recheck").textContent.includes(" · "));
   await upload(Buffer.from("{}"));
   await p.waitForFunction(()=>!document.querySelector("#recheck").textContent.includes(" · "));
   await click("#resetReview");
   await check(true);
   if(mode==="archive"){
     const exportBundle=async()=>{
       const [file]=await Promise.all([p.waitForEvent("download"),click("#saveBundle")]);
       return JSON.parse(await require("node:fs/promises").readFile(await file.path(),"utf8"));
     };
     const open=async(input,pass,invalid=false)=>{
       await p.setInputFiles("#bundleFile",{name:"records.json",mimeType:"application/json",buffer:Buffer.from(input)});
       await p.waitForSelector(invalid?"#reason:not(:empty)":"#saveBundle:enabled");
       assert.equal(await p.getAttribute("#verdict","data-pass"),String(pass));
       assert.ok(await p.isDisabled("#saveReview"));
       assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     };
     const bundle=await exportBundle();
     await open(JSON.stringify(bundle),true);
     delete bundle.original.B;
     bundle.original.protocol.engine="<img id=untrusted>";
     bundle.backup.terms.code="other";
     await open(JSON.stringify(bundle),false);
     assert.equal(await p.locator("#untrusted").count(),0);
     assert.equal(await p.locator("#proof [data-state=repairable]").count(),2);
     await click("#restore");
     await p.waitForSelector("#saveBundle:enabled");
     const repaired=await exportBundle();
     assert.deepEqual(repaired.original.B,bundle.backup.B);
     assert.equal(repaired.original.protocol.engine,"MuJoCo WASM 4.1.0");
     assert.equal(repaired.backup.terms.code,"other");
     await open(JSON.stringify(repaired),false);
     assert.ok(await p.isDisabled("#restore"));
     repaired.backup.terms=repaired.original.terms;
     await open(JSON.stringify(repaired),true);
     for(const bad of ["{",buffer," ".repeat(65537)])await open(bad,false,true);
     assert.ok(await p.isDisabled("#saveBundle"));
     await click("#resetReview");
     await check(true);
   }
   if(width===390||width===1366){
     await click('.review-menu [data-review="back"]');
     await p.waitForSelector(".entry");
     assert.equal(new URL(p.url()).searchParams.has("review"),false);
   }
   assert.deepEqual(errors,[]);
   console.log(width,lang,mode,"OK");
   await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
