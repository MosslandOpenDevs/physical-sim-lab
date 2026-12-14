// Reconstruct the exact Node binary layout in real browser workers.
// Use a local copy of the built Pages site for the optional full run.
const {launch}=require("./check-browser.cjs");
const fs=require("node:fs/promises");
const path=require("node:path");
const assert=require("node:assert/strict");
const root=new URL("robots/foothold/",process.argv[2]||"http://127.0.0.1:8997/");
const folder=process.argv[3],parts=Number(process.argv[4]||2);
const site=process.argv[5]!=null?Number(process.argv[5]):null;

async function check(){
  assert.ok(folder&&Number.isInteger(parts)&&parts>0&&parts<=16);
  const {studyData:data,report}=await import("./foothold-files.js");
  const {study,periods:modes,samples}=await import("./public/robots/foothold/clocks/study.js");
  const {fields,draws}=data.spec;
  const n=site==null?data.positions.length:1;
  if(site!=null)assert.ok(Number.isInteger(site)&&site>=0&&site<data.positions.length&&parts===1);
  await fs.mkdir(folder,{recursive:true});
  const browser=await launch(),start=Date.now();
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const queue=[];
    for(let x=0;x<n;x+=8)queue.push([(site??0)+x,(site??0)+Math.min(n,x+8)]);
    const seen=new Set(),total=n*draws.length*modes.length;
    const all=Buffer.alloc(total*fields.length*8),windows=Buffer.alloc(total*samples,255);
    let done=0,last=0,frames=0;
    await page.exposeFunction("pickBatch",()=>queue.shift()??null);
    await page.exposeFunction("saveBatch",async batch=>{
      assert.equal(batch.study,study);
      assert.equal(batch.engine,data.spec.engine+" WASM");
      assert.equal(batch.layoutSha256,report.layoutSha256);
      assert.ok(batch.checksumAvailable);
      const {begin,end,checked}=batch;
      assert.equal(checked,(end-begin)*modes.length*draws.length);
      for(let i=begin;i<end;i++){assert.ok(!seen.has(i));seen.add(i);}
      for(const [key,buffer,size] of [["raw",all,fields.length*8],["history",windows,samples]]){
        const chunk=Buffer.from(batch[key],"base64"),block=(end-begin)*draws.length*size;
        assert.equal(chunk.length,block*modes.length);
        for(let j=0;j<modes.length;j++){
          const offset=(j*n+begin-(site??0))*draws.length*size;
          chunk.copy(buffer,offset,j*block,(j+1)*block);
        }
      }
      done+=checked;frames+=batch.frames;
      if(done-last>=10000||done===total){
        console.log(done,"/",total,Math.round((Date.now()-start)/1000)+" s");last=done;
      }
    });
    await page.goto(root.href);
    await page.waitForSelector("#play:enabled");
    await page.evaluate(async parts=>{
      function encode(raw){
        const b=new Uint8Array(raw);
        let s="";
        for(let j=0;j<b.length;j+=4096)s+=String.fromCharCode(...b.subarray(j,j+4096));
        return btoa(s);
      }
      async function run(){
        const worker=new Worker(new URL("clocks/sweep-worker.js",location.href),{type:"module"});
        try{
          for(let item=await window.pickBatch();item;item=await window.pickBatch()){
            const result=await new Promise((resolve,reject)=>{
              worker.onmessage=({data})=>{
                if(data.progress)return;
                if(data.error)reject(new Error(data.error));else resolve(data.result);
              };
              worker.onerror=e=>reject(new Error(e.message));
              worker.postMessage({begin:item[0],end:item[1]});
            });
            await window.saveBatch({...result,raw:encode(result.raw),history:encode(result.history)});
          }
        }finally{worker.terminate();}
      }
      await Promise.all(Array.from({length:parts},run));
    },parts);
    assert.deepEqual(errors,[]);
    assert.equal(seen.size,n);
    assert.equal(done,total);
    assert.equal(frames,n*modes.reduce((a,[us])=>a+1+600000/us,0));
    assert.ok(windows.every(f=>f<128));
    const meta={study,modes,fields,shape:[modes.length,n,draws.length,fields.length],dtype:"<f8",
      traces:n*modes.length,frames,site,parts,browser:process.env.LAB_BROWSER||"chromium",version:browser.version(),
      layoutSha256:report.layoutSha256,engine:data.spec.engine+" WASM"};
    await fs.writeFile(path.join(folder,"windows.bin"),windows);
    await fs.writeFile(path.join(folder,"wasm.bin"),all);
    await fs.writeFile(path.join(folder,"wasm.json"),JSON.stringify(meta,null,2)+"\n");
  }finally{await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
