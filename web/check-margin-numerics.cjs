// Re-integrate all 14,040 native sensitivity rows with the browser physics path.
// Run on localhost, either with LAB_BROWSER=chromium or LAB_BROWSER=webkit.
const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const {writeFile}=require("node:fs/promises");
const url=new URL("robots/landing-grid/",process.argv[2]||"http://127.0.0.1:9037/");
const output=process.argv[3],workers=Number(process.argv[4]??4);
assert.ok(["localhost","127.0.0.1","[::1]"].includes(url.hostname)&&Number.isInteger(workers)&&workers>0&&workers<=8);

async function calculate({index,workers}){
  const [{runMargin},{parseNative,identity,compareRecord},{checked},{modelSha256}]=await Promise.all([
    import("./margins/experiment.js"),import("./margins/conditions.js"),import("./integrity.js"),import("./protocol.js")]);
  const meta=await fetch("margins/native.json").then(r=>r.json());
  if(meta.model!==modelSha256)throw new Error("Model mismatch");
  const bytes=await checked("../assets/go2.mjb",modelSha256);
  const rows=Array.from(parseNative(new TextDecoder().decode(await checked("margins/native.csv",meta.csvSha256))).values());
  const results=[];
  for(let i=index;i<rows.length;i+=workers){
    const record=rows[i],{row}=await runMargin(bytes,record);
    const {changes,gapDiff}=compareRecord(row,record);
    results.push({i,key:identity(row),mode:row.mode,pass:row.failure===null,hasGap:row.firstOtherMs!==null,
      gapDiff,changes,details:changes.length?{record,row}:null});
    if(index===0&&i%(workers*250)===0)console.log("rows",i);
  }
  return results;
}
(async()=>{
  const browser=await launch();
  try{
    const batches=await Promise.all(Array.from({length:workers},async(_,index)=>{
      const p=await browser.newPage();
      try{
        // Use the site's dependency map, without launching an extra pair of viewers.
        await p.route(new URL("main.js",url).href,r=>r.fulfill({contentType:"text/javascript",body:""}));
        p.on("console",msg=>{if(msg.text().startsWith("rows "))console.log(msg.text());});
        await p.goto(url.href);
        return await p.evaluate(calculate,{index,workers});
      }finally{await p.close();}
    }));
    const rows=batches.flat().sort((a,b)=>a.i-b.i);
    assert.equal(rows.length,14040);assert.equal(new Set(rows.map(r=>r.key)).size,rows.length);
    const modes=Array.from(new Set(rows.map(r=>r.mode))).sort();
    const byMode=Object.fromEntries(modes.map(mode=>{
      const cases=rows.filter(r=>r.mode===mode);
      assert.equal(cases.length,2340);
      return [mode,{runs:cases.length,passes:cases.filter(r=>r.pass).length,
        nonFoot:cases.filter(r=>r.hasGap).length,maxGapDifferenceMm:Math.max(...cases.map(r=>r.gapDiff??0))}];
    }));
    const audit={browser:process.env.LAB_BROWSER||"chromium",version:browser.version(),runs:rows.length,
      gapToleranceMm:1e-6,byMode,discrepancies:rows.filter(r=>r.changes.length)
        .map(({key,changes,details})=>({key,changes,...details}))};
    console.log("Differences:",audit.discrepancies.length,JSON.stringify(byMode));
    if(output)await writeFile(output,JSON.stringify(audit,null,2)+"\n",{flag:"wx"});
    assert.equal(audit.discrepancies.length,0);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
