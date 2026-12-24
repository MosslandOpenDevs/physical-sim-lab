const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const base=process.argv[2]||"http://127.0.0.1:46502/";
(async()=>{
 const b=await launch();
 try{
 for(const [path,outcome] of [["cable/",".outcome"],["retry/",".run-status"]])
  for(const [width,height] of [[320,640],[390,844],[820,1180],[1440,900]])for(const lang of ["en","ko","ja"]){
   const label=[path,width,lang].join(" ");
   const p=await b.newPage({viewport:{width,height},...mobile(width<900)});
   p.on("pageerror",e=>{throw e;});
   await p.goto(base+path+"?lang="+lang);
   await p.waitForSelector("#replay:enabled",{timeout:60000});
   const body=await p.innerText("main");
   assert.match(body,/Simulat|시뮬레이션|シミュレーション/,label);
   assert.doesNotMatch(body,/Measured|Unclassified|측정|미분류|測定|未分類/,label);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label);
   // Both views and outcomes are on the screen when a cell far down the map is pressed.
   const cell=p.locator("#heatmap tbody tr").nth(18).locator(".cell").nth(9);
   await cell.evaluate(e=>e.scrollIntoView({block:"center"}));
   const before=(await cell.boundingBox()).y;
   await cell.click();
   await p.waitForFunction(()=>document.querySelector("#progress").value>.2);
   assert(Math.abs((await cell.boundingBox()).y-before)<1,label+" map moves");
   for(const selector of [".viewport",outcome])for(const node of await p.locator(selector).all()){
     const box=await node.boundingBox();
     assert(box.y>=0&&box.y+box.height<=height,label+" "+selector+" "+box.y);
   }
   if(width===390){
     // A reload opens the chosen cells again.
     await p.reload();await p.waitForSelector("#replay:enabled",{timeout:60000});
     assert.equal(await cell.getAttribute("aria-pressed"),"true",label);
   }
   await p.close();
  }
 // A failed download asks for a reload next to the title, not for another browser.
 for(const path of ["cable/","retry/"])for(const file of ["sweep.json","mujoco.wasm"]){
   const p=await b.newPage({viewport:{width:390,height:844},...mobile(true)});
   await p.route("**/"+file,route=>route.abort());
   await p.goto(base+path+"?lang=en");
   await p.waitForSelector("#error:visible",{timeout:60000});
   assert.match(await p.innerText("#error"),/data could not be loaded\. Reload the page/);
   const box=await p.locator("#error").boundingBox();
   assert(box.y+box.height<844);
   await p.close();
 }
 console.log("OK cable and retry pages: views beside the map, outcomes, links and failures");
 }finally{await b.close();}
})();
