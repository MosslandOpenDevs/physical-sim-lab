// Optional local measurement. Each sample uses a fresh Chromium context.
// Loopback, gzip, 40 ms per request and a shared 10 Mbit/s response-body budget,
// including worker requests. No DNS, TLS, packet loss, emulated CPU or live data.
const {createServer}=require("node:http");
const {launch}=require("./check-browser.cjs");
const {resolve,extname,sep}=require("node:path");
const {readFile,writeFile,realpath}=require("node:fs/promises");
const {gzipSync}=require("node:zlib");
const assert=require("node:assert/strict");

async function host(root){
  const pending=new Set(),cache=new Map();
  let wasm=0,bytes=0,timer,last;
  function send(){
    const now=performance.now();
    let available=Math.floor(Math.min(now-last,25)*1250);
    last=now;
    for(const item of pending){
      if(item.res.destroyed){pending.delete(item);continue;}
      const n=Math.min(item.body.length,Math.floor(available/pending.size));
      if(!n)continue;
      item.res.write(item.body.subarray(0,n));
      item.body=item.body.subarray(n);available-=n;bytes+=n;
      if(!item.body.length){pending.delete(item);item.res.end();}
    }
    if(!pending.size){clearInterval(timer);timer=null;}
  }
  const types={".html":"text/html",".js":"application/javascript",".wasm":"application/wasm",
    ".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml",".json":"application/json",
    ".csv":"text/csv",".mjb":"application/octet-stream"};
  const server=createServer(async(req,res)=>{
    try{
      const uri=new URL(req.url,"http://localhost/").pathname;
      const path=await realpath(resolve(root,"."+uri+(uri.endsWith("/")?"index.html":"")));
      const ext=extname(path);
      if(req.method!=="GET"||!path.startsWith(root+sep)||!types[ext])throw Error("Unavailable");
      const compress=ext!==".webp",headers={"Content-Type":types[ext],"Cache-Control":"max-age=600"};
      if(compress)headers["Content-Encoding"]="gzip";
      if(ext===".wasm")wasm++;
      if(!cache.has(path)){
        const raw=await readFile(path);
        cache.set(path,compress?gzipSync(raw,{level:6}):raw);
      }
      const body=cache.get(path);
      setTimeout(()=>{
        res.writeHead(200,{...headers,"Content-Length":body.length});
        pending.add({res,body});
        if(!timer){last=performance.now();timer=setInterval(send,5);}
      },40);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  return {server,url:"http://127.0.0.1:"+server.address().port+"/robots/landing-grid/",
    counters:()=>({wasm,bytes}),reset:()=>{wasm=bytes=0;}};
}

async function measure(page,env,full){
  env.reset();
  await page.addInitScript(()=>{
    window.firstFrame=0;
    new PerformanceObserver(list=>{
      for(const entry of list.getEntries())if(entry.identifier==="grid-preview")window.firstFrame=entry.startTime;
    }).observe({type:"element",buffered:true});
  });
  await page.goto(env.url,{waitUntil:"commit"});
  const metrics=await page.evaluate(async()=>{
    const q=id=>document.getElementById(id);
    window.until=predicate=>new Promise(resolve=>{
      const check=()=>{if(predicate())resolve(Math.round(performance.now()));else requestAnimationFrame(check);};
      requestAnimationFrame(check);
    });
    const readyMs=await until(()=>q("play")&&!q("play").disabled&&q("clock").textContent==="1,742 ms");
    return {stillMs:Math.round(window.firstFrame),readyMs};
  });
  const first=env.counters();
  assert.ok(metrics.stillMs>0);
  if(full){
    Object.assign(metrics,await page.evaluate(async()=>{
      const q=id=>document.getElementById(id);
      const start=Math.round(performance.now());
      q("preview").click();
      const previewMs=await until(()=>!q("run").disabled&&q("progress").value===24)-start;
      q("run").click();
      const fullMs=await until(()=>!q("results").disabled)-start;
      if(q("passes").textContent!=="754")throw Error("Wrong outcome count");
      q("run").click();
      await until(()=>q("progress").value>=6);
      const cancel=Math.round(performance.now());
      q("stop").click();
      const cancelMs=await until(()=>!q("run").disabled&&q("progress").parentElement.hidden)-cancel;
      return {previewMs,fullMs,cancelMs};
    }));
  }
  return {...metrics,wasmLoads:first.wasm,bytes:first.bytes};
}
(async()=>{
  const [site,file,n="10",mode]=process.argv.slice(2);
  if(!site||!file)throw Error("Pass a built site, JSON output file, repetitions and optionally --load-only");
  const env=await host(await realpath(site)),b=await launch();
  const samples=[];
  try{
    for(let i=0;i<Number(n);i++){
      const p=await b.newPage({viewport:{width:1440,height:990}});
      p.on("pageerror",e=>console.error(e.message));
      const result=await measure(p,env,mode!=="--load-only");
      await p.close();
      samples.push(result);
      console.log(i+1,JSON.stringify(result));
      const summary={};
      for(const k of Object.keys(result)){
        const values=samples.map(row=>row[k]).sort((a,b)=>a-b);
        const percentile=p=>values[Math.ceil(p*values.length)-1];
        summary[k]={min:values[0],median:percentile(.5),p75:percentile(.75),p95:percentile(.95),max:values.at(-1)};
      }
      await writeFile(file,JSON.stringify({version:b.version(),summary,samples},null,2)+"\n");
    }
  }finally{await b.close();env.server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
