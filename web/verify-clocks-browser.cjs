// Repeat in the same JS runtime. The browser receives only selected numeric
// controls and whitelisted options, no recording contents or arbitrary paths.
const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
async function verifyInBrowser(page,bundle,csv){
  const {compareReplay,parameters}=await import("./verify-clocks.js");
  const expected=await page.evaluate(async v=>{
    const [{readStudy,binary},{run},{record,request,prepareStudy},{asset}]=await Promise.all([
      import("../resources.js"),import("../simulate.js"),import("./study.js"),import("../../g1/assets.js"),
    ]);
    const info=await (await fetch("data/summary.json")).json();
    const bits=new Uint8Array(await asset("../foothold/clocks/data/windows.bin.gz",info.historySha256));
    const data=prepareStudy(await readStudy(),info,bits);
    const spec=request(data,v);
    const rigs=Object.fromEntries(await Promise.all(spec.map(async s=>[s.file,await binary(data,s)])));
    return JSON.stringify(record(data,v,await run(spec,rigs)));
  },parameters(bundle));
  return compareReplay(bundle,csv,JSON.parse(expected));
}
module.exports={verifyInBrowser};
if(require.main===module)(async()=>{
  const [url,file,csv]=process.argv.slice(2);
  assert.ok(url&&file,"Usage: node web/verify-clocks-browser.cjs LOCAL_SITE JSON [CSV]");
  const base=new URL("robots/foothold/clocks/",url);
  assert.ok(["127.0.0.1","localhost","[::1]"].includes(base.hostname)&&/^https?:$/.test(base.protocol),
    "Use a locally built site");
  const {read}=await import("./verify-recording.js");
  const json=JSON.parse(await read(file)),trace=csv?await read(csv):undefined;
  const browser=await launch();
  try{
    const page=await browser.newPage();
    await page.goto(base.href);
    await page.waitForSelector("#stage[data-loaded]");
    console.log(JSON.stringify(await verifyInBrowser(page,json,trace)));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
