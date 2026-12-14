// Optional full browser sweep. Each worker advances and records only its
// shard. Run on the built site, using a local server for the full audit.
const {launch}=require("./check-browser.cjs");
const fs=require("node:fs/promises");
const path=require("node:path");
const assert=require("node:assert/strict");
const root=new URL("robots/foothold/",process.argv[2]||"http://127.0.0.1:8997/");
const folder=process.argv[3],parts=Number(process.argv[4]||2);
const site=process.argv[5]!=null?Number(process.argv[5]):null;

async function check(){
  assert.ok(Number.isInteger(parts)&&parts>0&&parts<=16&&(!Number.isInteger(site)||parts===1));
  if(folder)await fs.mkdir(folder,{recursive:true});
  const browser=await launch(),start=Date.now();
  try{
    const page=await browser.newPage(),pending=Array(parts).fill(0),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    let last=0;
    await page.exposeFunction("countTrials",({rank,trials})=>{
      pending[rank]=trials;
      const total=pending.reduce((a,b)=>a+b,0);
      if(total-last>20000){console.log(total,Math.round((Date.now()-start)/1000)+" s");last=total;}
    });
    await page.goto(root.href);
    await page.waitForSelector("#stage[data-loaded=true]");
    const shards=await page.evaluate(async({parts,site})=>Promise.all(Array.from({length:parts},(_,rank)=>
      new Promise((resolve,reject)=>{
        const worker=new Worker(new URL("audit-worker.js",location.href),{type:"module"});
        worker.onmessage=({data})=>{
          if(data.progress){window.countTrials(data.progress);return;}
          worker.terminate();
          if(data.error)reject(new Error(data.error));else resolve(data.result);
        };
        worker.onerror=e=>reject(new Error(e.message));
        worker.postMessage({rank,parts,site});
      })
    )),{site,parts});
    const {mergeAudits}=await import("./public/robots/foothold/audit.js");
    const result=mergeAudits(shards);
    result.browser=process.env.LAB_BROWSER||"chromium";result.version=browser.version();
    result.engine=shards[0].engine;result.site=site;result.parts=parts;
    result.checksums=shards.every(item=>item.checksumAvailable);
    if(site!==null)result.details=shards[0].details;
    const {totals}=result;
    const expected=site===null?993792:384;
    if(folder)await fs.writeFile(path.join(folder,"audit.json"),JSON.stringify(result,null,2)+"\n");
    console.log(JSON.stringify({browser:result.browser,version:result.version,seconds:(Date.now()-start)/1000,...totals,worst:undefined}));
    assert.deepEqual(errors,[]);
    assert.equal(totals.trials,expected);
    assert.equal(totals.frames,expected*451);
    assert.equal(totals.flagChanges,0);
    assert.equal(totals.outcomeChanges,0);
    assert.equal(totals.holdChanges,0);
    assert.equal(totals.webHeld,totals.nativeHeld);
    if(site===null)assert.equal(totals.webHeld,258501);
  }finally{await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
