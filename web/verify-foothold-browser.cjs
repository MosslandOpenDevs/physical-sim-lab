// The exact contact array can differ between JS runtimes. Repeat a trace
// in the recording browser without sending the local measurements there.
const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
async function verifyInBrowser(page,bundle,csv){
  const {compareReplay,parameters}=await import("./verify-foothold.js");
  const v=parameters(bundle);
  // Pass only known and bounded trial controls. Assets and paths come
  // exclusively from the selected installation.
  const expected=await page.evaluate(async selected=>{
    const [{readStudy,binary},{request,run},{record}]=await Promise.all([
      import("./resources.js"),import("./simulate.js"),import("./record.js"),
    ]);
    const data=await readStudy();
    const spec=request(data,selected);
    const rigs=Object.fromEntries(await Promise.all(spec.map(async s=>[s.file,await binary(data,s)])));
    return JSON.stringify(record(data,selected,await run(spec,rigs)));
  },v);
  return compareReplay(bundle,csv,JSON.parse(expected));
}
module.exports={verifyInBrowser};
if(require.main===module)(async()=>{
  const [url,file,csv]=process.argv.slice(2);
  assert.ok(url&&file,"Usage: node web/verify-foothold-browser.cjs LOCAL_SITE JSON [CSV]");
  const base=new URL("robots/foothold/",url);
  assert.ok(["127.0.0.1","localhost","[::1]"].includes(base.hostname)&&/^https?:$/.test(base.protocol),
    "Use a locally built site");
  const {read}=await import("./verify-recording.js");
  const json=JSON.parse(await read(file)),trace=csv?await read(csv):undefined;
  const browser=await launch();
  try{
    const page=await browser.newPage();
    await page.goto(base.href);
    await page.waitForSelector("#stage[data-loaded=true]");
    console.log(JSON.stringify(await verifyInBrowser(page,json,trace)));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
