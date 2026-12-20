const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const base=process.argv[2]||"http://127.0.0.1:46502/";
(async()=>{
 const b=await launch();
 try{
 const p=await b.newPage({viewport:{width:1400,height:1020}});
 p.on("pageerror",console.error);
 p.on("console",msg=>{if(msg.type()==="error")console.error(msg.text().slice(0,300));});
 await p.goto(base+"robots/workspace/?lang=en&theme=dark");
 const ready=async()=>{
   await p.waitForSelector("#play:enabled",{timeout:60000});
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
 console.log("OK",p.url());
 }finally{await b.close();}
})();
