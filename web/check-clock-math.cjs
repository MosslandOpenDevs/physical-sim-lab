// A local, post-hoc arithmetic probe for placement 1947. Import an instrumented
// copy in Playwright only. The page, solver and shared physics code stay intact.
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {launch}=require("./check-browser.cjs");
const base=new URL("robots/foothold/clocks/",process.argv[2]||"http://127.0.0.1:8997/");
const file=process.argv[3];
const hook="const sin=Math.hypot(B[2],B[5])";
async function probe(){
  const src=await fs.readFile(path.join(__dirname,"public/robots/foothold/physics.js"),"utf8");
  assert.ok(src.includes(hook));
  const body=src.replace("async function foot(bytes){","async function foot(bytes,norm){")
    .replace(hook,"const sin=norm(B[2],B[5],i,tilt,B[8])");
  const browser=await launch();
  try{
    const page=await browser.newPage();
    await page.route("**/physics-math.js",r=>r.fulfill({contentType:"text/javascript",body}));
    await page.goto(base.href);
    const encoded=await page.evaluate(async()=>{
      const {readStudy,binary}=await import("../resources.js");
      const {foot}=await import("../physics.js");
      const instrumented=await import("../physics-math.js");
      const data=await readStudy(),site=1947,draw=4,mode=4;
      const model=await binary(data,{site,k:3});
      const run=async(fn,norm)=>{
        const rig=await fn(model,norm);
        try{
          return rig.run(data.positions[site].launch,data.spec.draws[draw],500,true,true,2000,true,true);
        }finally{rig.dispose();}
      };
      const original=await run(foot);
      const direct=(x,y)=>Math.sqrt(x*x+y*y);
      const scaled=(x,y)=>{
        const m=Math.max(Math.abs(x),Math.abs(y));
        return m===0?0:m*Math.sqrt((x/m)*(x/m)+(y/m)*(y/m));
      };
      const baseline=[],variants=[];
      for(const name of ["hypot","direct","scaled","direct34","scaled34"]){
        const rows=[];
        const v=await run(instrumented.foot,(x,y,i,tilt,z)=>{
          const value=(name.endsWith("34")&&i!==68)||name==="hypot"?Math.hypot(x,y):
            name.startsWith("direct")?direct(x,y):scaled(x,y);
          rows.push({i,x,y,z,tilt,value,hypot:Math.hypot(x,y),direct:direct(x,y),scaled:scaled(x,y)});
          return value;
        });
        if(name==="hypot"){
          if(JSON.stringify(original)!==JSON.stringify(v))throw new Error("Probe affected original trace");
          baseline.push(...rows);
        }
        const first=key=>v.trace.findIndex((f,i)=>JSON.stringify(original.trace[i][key])!==JSON.stringify(f[key]));
        variants.push({name,norm:rows.findIndex((f,i)=>f.value!==baseline[i].value),
          sample:rows[17],torque:v.trace[68].torque,
          firstTorque:first("torque"),firstQuat:first("quat"),firstCenter:first("center"),
          changedCounts:v.trace.filter((f,i)=>f.points.length!==original.trace[i].points.length).length,
          flags:v.summary.flags,contacts:v.trace.at(-1).points.length,normalN:v.trace.at(-1).normalN,
          mm2:v.summary.triangleM2*1e6,history:[...v.windows]});
      }
      // One change per run. Restrict to positive, active denominators at
      // control updates which are followed by a physics step.
      if(baseline.length!==301||baseline.slice(0,17).some(f=>f.value>1e-10)||
        baseline.slice(17).some(f=>f.value<=1e-10||f.value>1))throw Error("Unexpected gain branch");
      const buf=new DataView(new ArrayBuffer(8));
      function neighbour(value,sign){
        buf.setFloat64(0,value);
        buf.setBigUint64(0,buf.getBigUint64(0)+BigInt(sign));
        return buf.getFloat64(0);
      }
      const rows=[],launch=data.positions[site].launch,load=data.spec.draws[draw];
      let changeAt,direction,changes;
      const rig=await instrumented.foot(model,(x,y,i)=>{
        const value=Math.hypot(x,y);
        if(i!==changeAt)return value;
        if(value!==baseline[i/4].value)throw Error("Different trajectory before update");
        changes++;
        return neighbour(value,direction);
      });
      try{
        for(let tick=17;tick<300;tick++){
          const {i,value}=baseline[tick];
          if(i!==4*tick)throw Error("Irregular control clock");
          const f=original.trace[i],trials=[];
          for(const sign of [-1,1]){
            changeAt=i;direction=sign;changes=0;
            const {trace,summary,windows}=rig.run(launch,load,500,true,true,2000,true,true);
            const torque=trace[i].torque,delta=torque.map((x,k)=>x-f.torque[k]);
            if(changes!==1||trace.length!==1201||trace[i].center.some((x,k)=>x!==f.center[k]))
              throw Error("Unmatched probe");
            let first=null,different=0,maxUm=0;
            for(let j=0;j<trace.length;j++){
              const a=trace[j],b=original.trace[j];
              if(a.points.length!==b.points.length){first??=j/2;different++;}
              maxUm=Math.max(maxUm,1e6*Math.hypot(...a.center.map((x,k)=>x-b.center[k])));
            }
            if(!delta.some(Boolean)&&(maxUm!==0||different||summary.flags!==original.summary.flags))
              throw Error("No torque change yet different trajectories");
            trials.push({sign,adjusted:neighbour(value,sign),delta,first,different,maxUm,
              contacts:trace.at(-1).points.length,areaMm2:summary.triangleM2*1e6,normalN:trace.at(-1).normalN,
              flags:summary.flags,history:[...windows]});
          }
          rows.push({ms:i/2,value,torque:f.torque,trials});
        }
      }finally{rig.dispose();}
      return JSON.stringify({study:"g1-ankle-clocks-v1",site,draw,mode,physicsUs:500,feedbackUs:2000,
        modelSha256:data.digest("models/tiles-ankle.mjb"),sourceSha256:data.digest("layout.json"),
        variants,rows});
    });
    const results=JSON.parse(encoded);
    results.browser=process.env.LAB_BROWSER||"chromium";
    results.version=browser.version();
    const bytes=JSON.stringify(results)+"\n";
    if(file){
      if(process.argv.includes("--verify"))assert.ok(await fs.readFile(file,"utf8")===bytes,"Rounding report differs");
      else await fs.writeFile(file,bytes);
    }
    for(const i of [0,1]){
      const values=results.rows.map(row=>row.trials[i]);
      console.log(i?"+1":"-1","changed torque",values.filter(v=>v.delta.some(Boolean)).length,
        "changed verdict",values.filter(v=>v.flags!==results.variants[0].flags).length);
    }
    console.log(results.variants[0].sample);
    for(const {name,torque,firstTorque,flags,contacts,mm2,changedCounts} of results.variants)
      console.log(name,torque,firstTorque,flags,contacts,mm2,changedCounts);
  }finally{await browser.close();}
}
probe().catch(e=>{console.error(e);process.exitCode=1;});
