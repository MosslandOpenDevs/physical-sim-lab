// Compare the eight 2 ms recording offsets with a fresh browser integration.
// Feed the native shifts back to the same arm so log timing is the only variable.
const {launch}=require("../../web/check-browser.cjs");
const {readFileSync,writeFileSync}=require("node:fs");
const {join}=require("node:path");
const assert=require("node:assert/strict");
const base=new URL("lab/shapes/",process.argv[2]);
const threads=Number(process.argv[4]??3);
assert.ok(["127.0.0.1","localhost","[::1]"].includes(base.hostname));
assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=8);

async function simulate({thread,threads}){
  const [{createRig},{tables,read}]=await Promise.all([import("./physics.js"),import("./source.js")]);
  const {rows,meta}=await tables();
  const arm=await createRig(await read("../../robots/assets/fr3-probe.mjb",meta.modelSha256));
  const records=[...rows.values()].filter(r=>r.block==="primary"&&r.policy&&r.freezeMs===0);
  const packets=[...new Set(records.map(r=>r.packet))];
  if(packets.length!==54||records.length!==648)throw Error("Unexpected input coverage");
  const out=[];
  let frames=0,wallError=0,wristError=0,maxCheckpointBytes=0;
  try{
    for(let q=thread;q<54;q+=threads){
      const group=records.filter(r=>r.packet===packets[q]);
      arm.prepare(group[0],{dense:true,inspectable:true});
      for(const row of group){
        const {summary,fine,checkpoint}=arm.finish([row.shiftXmm,row.shiftYmm]);
        maxCheckpointBytes=Math.max(maxCheckpointBytes,checkpoint.states.byteLength);
        if(summary.outcome!==row.outcome||fine.us!==250||fine.wall.length!==16000)throw Error(row.id);
        for(let start=0;start<8;start++){
          let value=0,peak=null;
          for(let j=start;j<15992;j+=8)if(fine.wall[j]>value){value=fine.wall[j];peak=250*j;}
          for(const t of [peak??start*250,3998000+start*250]){
            const {sample}=arm.inspect(checkpoint,t);
            if(sample.us!==t||!Number.isFinite(sample.depth)||sample.active!==!!sample.point)throw Error("Bad pose");
            wallError=Math.max(wallError,Math.abs(fine.wall[t/250]-sample.load));
            wristError=Math.max(wristError,Math.abs(fine.wrist[t/250]-sample.wrist));
            frames++;
          }
          out.push([row.id,start*250,peak,value,fine.wall[15992+start]]);
        }
      }
    }
    return {out,frames,wallError,wristError,maxCheckpointBytes};
  }finally{arm.dispose();}
}

(async()=>{
  const data=readFileSync(join(__dirname,"evidence/phases.csv"),"utf8").trim().split("\n").slice(1);
  const expected=new Map(data.map(line=>{
    const [id,phase,time,max,last]=line.split(",");
    return [id+"@"+phase,[time===""?null:+time,+max,+last]];
  }));
  assert.equal(expected.size,5184);
  const browser=await launch();
  try{
    const outputs=await Promise.all(Array.from({length:threads},async(_,thread)=>{
      const p=await browser.newPage();
      try{
        await p.goto(base.href);
        await p.waitForSelector("#play:enabled",{timeout:45000});
        return await p.evaluate(simulate,{thread,threads});
      }finally{await p.close();}
    }));
    const rows=outputs.flatMap(o=>o.out);
    const stats={engine:process.env.LAB_BROWSER||"chromium",version:browser.version(),
      recoveredFrames:outputs.reduce((n,r)=>n+r.frames,0),
      maxCheckpointBytes:Math.max(...outputs.map(r=>r.maxCheckpointBytes)),
      replayWallErrorN:Math.max(...outputs.map(r=>r.wallError)),
      replayWristErrorN:Math.max(...outputs.map(r=>r.wristError)),
      commands:648,phases:rows.length,peakTimeChanges:0,peakErrorN:0,terminalErrorN:0};
    for(const [id,phase,t,max,last] of rows){
      const key=id+"@"+phase;
      const [us,v,end]=expected.get(key);
      if(t!==us)stats.peakTimeChanges++;
      stats.peakErrorN=Math.max(stats.peakErrorN,Math.abs(max-v));
      stats.terminalErrorN=Math.max(stats.terminalErrorN,Math.abs(last-end));
      expected.delete(key);
    }
    assert.equal(expected.size,0);
    console.log(stats);
    if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(stats,null,2)+"\n",{flag:"wx"});
    assert.equal(stats.peakTimeChanges,0);
    assert.equal(stats.recoveredFrames,2*5184);
    assert.ok(stats.replayWallErrorN<1e-6&&stats.replayWristErrorN<1e-6);
    assert.ok(stats.peakErrorN<.02&&stats.terminalErrorN<.02);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
