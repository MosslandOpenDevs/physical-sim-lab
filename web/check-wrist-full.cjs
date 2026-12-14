// Optional multi-minute score check. Compare every local MuJoCo replay
// to the original command file's published rows, not just the final ranks.
const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const root=new URL("lab/wrist/",process.argv[2]||"http://127.0.0.1:8997/");
const output=process.argv[3];
const requests=process.argv.slice(4);
async function check(){
  const {parseResults}=await import("./public/lab/probe/results.js");
  const {cases}=await import("./public/lab/wrist/protocol.js");
  const ref=parseResults(await fs.readFile(path.join(__dirname,"public/lab/wrist/data/ridge.csv"),"utf8"));
  const browser=await launch();
  if(output)await fs.mkdir(output,{recursive:true});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1060},acceptDownloads:true});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const $=s=>page.locator(s);
    await page.goto(root.href+"#practice");
    await $("#state[data-state=ready]").waitFor({timeout:40000});
    await $("#file").setInputFiles(path.join(__dirname,"public/lab/wrist/data/ridge.json"));
    await $("#all:enabled").waitFor();
    for(const scenario of requests.length?requests:Object.keys(cases)){
      assert.ok(Object.hasOwn(cases,scenario));
      await $("#evaluation").selectOption(scenario);
      const start=Date.now();
      await $("#all").click();
      await $("#progress:visible").waitFor();
      await $("#progress").waitFor({state:"hidden",timeout:720000});
      const group=ref.filter(r=>r.start===cases[scenario].start&&r.length===cases[scenario].length);
      assert.equal(group.length,1024);
      assert.equal(await $("#localTable tbody tr").count(),14,await $("#scoreStatus").innerText());
      assert.equal(await $("#localTable tr.mine").locator("td").nth(3).innerText(),String(group.filter(r=>r.held).length));
      const [download]=await Promise.all([page.waitForEvent("download"),$("#localCSV").click()]);
      const csv=await fs.readFile(await download.path(),"utf8");
      if(output)await fs.writeFile(path.join(output,"ridge-"+scenario+".csv"),csv);
      const rows=parseResults(csv);
      assert.equal(rows.length,1024);
      let maxAbs=0;
      for(const [i,row] of rows.entries()){
        assert.equal(row.controller,"Local");
        assert.equal(row.index,i);
        assert.deepEqual(Object.keys(row),Object.keys(group[i]));
        for(const [key,n] of Object.entries(group[i])){
          if(key==="controller")continue;
          if(typeof n==="number")maxAbs=Math.max(maxAbs,Math.abs(row[key]-n));
          else assert.equal(row[key],n);
        }
      }
      assert.ok(maxAbs<1e-5);
      await $("#showLocal").click();await $("#state[data-state=ready]").waitFor();
      assert.equal(await $(".policy").nth(1).inputValue(),"Local");
      assert.equal(await $("#maps canvas").count(),4);
      assert.ok(await $("#mapView").isVisible());
      console.log(JSON.stringify({scenario,rows:rows.length,held:rows.filter(r=>r.held).length,
        elapsedS:(Date.now()-start)/1000,maxAbs}));
      assert.deepEqual(errors,[]);
    }
  }finally{await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
