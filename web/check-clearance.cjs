const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const root=new URL("lab/shapes/pilot.html",process.argv[2]||"http://127.0.0.1:46501/");
async function check(browser,lang,width,theme){
  const p=await browser.newPage({viewport:{width,height:1080}});
  const errors=[];
  p.on("pageerror",e=>{console.error(e);errors.push(e.message);});
  p.on("console",m=>{if(m.type()==="error")console.log(m.text());});
  const ready=()=>p.waitForSelector("#play:enabled",{timeout:25000});
  await p.goto(root+"?lang="+lang+"&theme="+theme+"&case=11");
  await ready();
  assert.equal(await p.locator("canvas").count(),2);
  assert.equal(await p.locator("#grid button").count(),12);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.argv[3])await p.screenshot({path:process.argv[3]+"/fr3-"+lang+"-"+width+".png"});
  assert.equal(await p.locator("[data-flip=yes]").count(),2);
  assert.equal(await p.locator("[data-flip=no]").count(),1);
  await p.click("#gain");await ready();
  const end=await p.innerText("#outcome1");
  await p.locator("#phases button").nth(3).click();
  assert.equal(await p.innerText("#outcome1"),end);
  await p.click("#view");await p.click("#play");
  await p.waitForFunction(()=>+document.querySelector("#scrub").value<4000);
  await p.click("#end");
  await p.selectOption("#mode","control");await ready();
  assert.equal(await p.innerText("#stats0"),await p.innerText("#stats1"));
  await p.reload();await ready();
  assert.equal(await p.inputValue("#mode"),"control");
  assert.equal(new URL(p.url()).searchParams.get("phase"),"750");
  await p.click("#loss");await ready();
  assert.equal(new URL(p.url()).searchParams.get("case"),"11");
  await p.click("#flip");await ready();
  assert.match(await p.innerText("#stats0"),/156.74 N/);
  await p.click("#flip");assert.match(await p.innerText("#stats1"),/156.30 N/);
  assert.deepEqual(errors,[]);
  await p.close();console.log("OK",lang,width,theme);
}
(async()=>{
  const browser=await launch();
  try{
    for(const args of [["ko",1440,"dark"],["en",1440,"dark"],["ja",1440,"light"],["ko",390,"light"],["en",320,"dark"]])
      await check(browser,...args);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
