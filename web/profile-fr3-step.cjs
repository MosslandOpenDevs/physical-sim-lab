// Five independent repetitions per runtime. This writes local observations
// only when an output path is specified and never transmits measurements.
const fs=require("node:fs/promises");
const {cpus,arch,release,platform}=require("node:os");
const assert=require("node:assert/strict");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const base=process.argv[2]||"http://127.0.0.1:8995/";
const output=process.argv[3];
const repeats=5;
const report={machine:{cpu:cpus()[0].model,arch:arch(),os:platform(),release:release()},repeats,runtimes:[]};

function summarize(name,version,sessions){
  const stats={};
  for(const key of Object.keys(sessions[0].results)){
    const summaries=sessions.map(r=>r.results[key]);
    const ordered=summaries.map(s=>s.median).sort((a,b)=>a-b);
    const blocks=summaries.flatMap(s=>s.samples).sort((a,b)=>a-b);
    assert.ok(sessions.every(r=>!r.background&&r.plan.rounds===31&&r.plan.calls===128&&r.plan.stride===367));
    assert.ok(blocks.every(x=>x>0),"Timer resolution is insufficient");
    assert.equal(blocks.length,155);
    stats[key]={median:blocks[(blocks.length-1)/2],p95:blocks[Math.ceil(blocks.length*.95)-1],
      fastestMedian:ordered[0],slowestMedian:ordered.at(-1)};
  }
  console.log(name,version,JSON.stringify(stats));
  report.runtimes.push({name,version,stats,sessions});
}
async function web(name){
  process.env.LAB_BROWSER=name;
  delete require.cache[require.resolve("./check-browser.cjs")];
  const {launch}=require("./check-browser.cjs");
  const browser=await launch();
  const sessions=[];
  try{
    for(let i=0;i<repeats;i++){
      const page=await browser.newPage({viewport:{width:1440,height:1024},acceptDownloads:true});
      try{
        await page.goto(base+"lab/step/?lang=en&theme=dark");
        await page.waitForSelector('#state[data-state="ready"]',{timeout:60000});
        await page.click("#bench");
        await page.waitForSelector("#timingData:visible",{timeout:30000});
        const [event]=await Promise.all([page.waitForEvent("download"),page.click("#timingData")]);
        assert.equal(await event.failure(),null);
        sessions.push(JSON.parse(await fs.readFile(await event.path())));
      }finally{await page.close();}
    }
    summarize(name,browser.version(),sessions);
  }finally{await browser.close();}
}
(async()=>{
  summarize("node",process.version,Array.from({length:repeats},()=>JSON.parse(execFileSync(
    process.execPath,[path.join(__dirname,"benchmark-fr3-step.js"),"1731"]))));
  await web("chromium");
  await web("webkit");
  const all=report.runtimes.flatMap(x=>x.sessions);
  assert.ok(all.every(r=>Math.abs(r.check-all[0].check)<1e-6));
  if(output)await fs.writeFile(output,JSON.stringify(report,null,2)+"\n");
})().catch(e=>{console.error(e);process.exitCode=1;});
