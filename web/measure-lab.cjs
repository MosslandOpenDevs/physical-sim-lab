// Local performance sample. Simulate network constraints, not mobile GPU capability.
const {chromium}=require("playwright");
const {strict:assert}=require("node:assert");
const base=process.argv[2]||"http://127.0.0.1:8995/";
const percentile=(values,fraction)=>values.slice().sort((a,b)=>a-b)[Math.ceil(fraction*values.length)-1];

async function sample(browser){
  const page=await browser.newPage({viewport:{width:390,height:860},hasTouch:true,isMobile:true});
  const session=await page.context().newCDPSession(page);
  await session.send("Network.enable");
  await session.send("Network.emulateNetworkConditions",{
    offline:false,latency:40,downloadThroughput:1250000,uploadThroughput:1250000,
  });
  await page.goto(base+"lab/",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelectorAll(".row button").length===303&&
    performance.getEntriesByType("resource").filter(r=>r.name.includes("preview-")).length===2);
  const preview=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(performance.now())))));
  await page.locator("#play:enabled").waitFor();
  assert.ok(page.workers().some(worker=>worker.url().endsWith("/worker.js")));
  const measurements=await page.evaluate(async()=>{
    const ready=performance.now();
    const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const seeks=[];
    for(let i=0;i<8;i++){
      const before=performance.now();
      document.querySelector(i%2?".peak":".first").click();
      await paint();
      seeks.push(performance.now()-before);
    }
    const play=document.querySelector("#play");
    play.click();
    const start=performance.now();
    let frames=0;
    while(performance.now()-start<1200){
      await new Promise(requestAnimationFrame);
      frames++;
    }
    play.click();
    return {ready,seeks,fps:1000*frames/(performance.now()-start)};
  });
  await page.close();
  return {preview,...measurements};
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--enable-unsafe-swiftshader"]});
  try{
    const samples=[];
    for(let i=0;i<5;i++)samples.push(await sample(browser));
    console.log(JSON.stringify({chrome:browser.version(),samples,
      previewP75:percentile(samples.map(s=>s.preview),.75),
      readyP75:percentile(samples.map(s=>s.ready),.75),
      seekP75:percentile(samples.flatMap(s=>s.seeks),.75),
      fpsMedian:percentile(samples.map(s=>s.fps),.5)},null,2));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
