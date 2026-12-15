// Cross-engine audit with the browser's solver, all learned corrections and both references.
// Set LAB_BROWSER to chromium, webkit or firefox and serve a local site build.
const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const {writeFile}=require("node:fs/promises");
const link=new URL("lab/shapes/",process.argv[2]||"http://127.0.0.1:9037/");
const output=process.argv[3],workers=Number(process.argv[4]??4);
assert.ok(["localhost","127.0.0.1","[::1]"].includes(link.hostname)&&Number.isInteger(workers)&&workers>0&&workers<=8);
async function run({worker,workers}){
  const [{createRig},{decode},{tables,read,json},{crosscheck}]=await Promise.all([
    import("./physics.js"),import("./policy.js"),import("./source.js"),import("./records.js")]);
  const {rows,meta}=await tables();
  const [bytes,fits,raw]=await Promise.all([
    read("../../robots/assets/fr3-probe.mjb",meta.modelSha256),json("fits/fits.json",meta.fitsSha256),
    read("data/packets.f32",meta.files["packets.f32"].sha256)]);
  const sampling=await json("data/sampling.json");
  const lines=new TextDecoder().decode(await read("data/sampling.csv",sampling.samplingSha256)).trim().split("\n");
  const fields=lines.shift().split(",");
  const table=new Map(lines.map(line=>{const v=line.split(",");return [v[0],{
    wall:Number(v[fields.indexOf("wallPeakN")]),wrist:Number(v[fields.indexOf("wristPeakN")]),
    peak:v[fields.indexOf("peakUs")]||null
  }];}));
  const sensor=new DataView(raw.buffer);
  const rig=await createRig(bytes);
  const models=await Promise.all(Object.entries(fits.policies).map(async ([id,p])=>
    [id,decode((await read("fits/"+id+".bin",p.sha256)).buffer,p.signals)]));
  const policies=new Map(models);
  const result=[];
  try{
    for(let i=worker;i<216;i+=workers){
      const group=[...rows.values()].filter(r=>r.packet===i);
      if(group.length!==26)throw new Error("Unmatched packet");
      const input=rig.prepare(group[0],{dense:true});
      let changed=0;
      for(let k=0;k<500;k++)changed+=Number(input[k]!==sensor.getFloat32(4*(i*500+k),true));
      const tests=[];
      for(const r of group){
        const shift=r.reference?r.reference==="knownOffset"?[-r.xMm,0]:[0,0]:policies.get(r.policy)(input,r.freezeMs);
        const {summary:actual,fine}=rig.finish(shift);
        const sub=table.get(r.id);
        const high=Math.max(...fine.wall),densePeak=high?String(fine.wall.indexOf(high)*fine.us):null;
        for(let k=0;k<2000;k++)if(fine.wall[k*2000/fine.us]>actual.peakContactN+1e-10)throw new Error("Wrong ordinate");
        const dt=densePeak===sub.peak?0:Math.abs(Number(densePeak)-Number(sub.peak));
        const flags=crosscheck(actual,r);
        tests.push({id:r.id,match:actual.outcome===r.outcome,flags,dt,
          denseWall:Math.abs(high-sub.wall),denseWrist:Math.abs(Math.max(...fine.wrist)-sub.wrist),
          impulse:Math.abs(actual.contactImpulseNs-r.contactImpulseNs),depth:Math.abs(actual.depthMm-r.depthMm),
          force:Math.abs(actual.peakContactN-r.peakContactN)});
      }
      result.push({i,changed,tests});
    }
  }finally{rig.dispose();}
  return result;
}

(async()=>{
  const b=await launch();
  try{
    const items=await Promise.all(Array.from({length:workers},async(_,worker)=>{
      const p=await b.newPage();
      try{
        await p.goto(link.href);await p.waitForSelector("#play:enabled",{timeout:45000});
        return await p.evaluate(run,{worker,workers});
      }finally{await p.close();}
    }));
    const packets=items.flat().sort((a,b)=>a.i-b.i);
    const rows=packets.flatMap(g=>g.tests);
    assert.equal(rows.length,5616);assert.equal(new Set(rows.map(r=>r.id)).size,5616);
    const audit={browser:process.env.LAB_BROWSER||"chromium",version:b.version(),runs:rows.length,
      outcomeMatches:rows.filter(r=>r.match).length,changedPacketValues:packets.reduce((n,r)=>n+r.changed,0),
      maxDepthMm:Math.max(...rows.map(r=>r.depth)),maxWallLoadN:Math.max(...rows.map(r=>r.force)),
      maxImpulseNs:Math.max(...rows.map(r=>r.impulse)),
      maxDenseWallN:Math.max(...rows.map(r=>r.denseWall)),maxDenseWristN:Math.max(...rows.map(r=>r.denseWrist)),
      changedDensePeakTimes:rows.filter(r=>r.dt!==0).length,
      denseDifferences:rows.filter(r=>r.dt||r.denseWall>.02||r.denseWrist>.02).map(({id,dt,denseWall,denseWrist})=>
        ({id,timeChangeUs:dt,wallChangeN:denseWall,wristChangeN:denseWrist})),
      warnings:rows.filter(r=>r.flags.length).map(({id,flags,impulse})=>({id,flags,impulse}))};
    console.log(JSON.stringify({...audit,warnings:audit.warnings.length,denseDifferences:audit.denseDifferences.length}));
    if(output)await writeFile(output,JSON.stringify(audit,null,2)+"\n",{flag:"wx"});
    assert.equal(audit.outcomeMatches,5616);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
