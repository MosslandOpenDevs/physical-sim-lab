const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const root=new URL("robots/foothold/",process.argv[2]||"http://127.0.0.1:46500/");
async function check(browser,lang,width,theme){
  const p=await browser.newPage({viewport:{width,height:1040}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(root+"?a=505&b=489&d=29&ms=510&lang="+lang+"&theme="+theme+"#unseen");
  const ready=()=>p.waitForSelector("#stage[data-loaded=true]",{timeout:45000});
  await ready();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await p.locator(".usGrid button").count(),255);
  assert.equal(await p.locator("[data-us-draw]").count(),48);
  assert.equal(await p.locator("#unseen strong").last().innerText(),"0.0796");
  assert.deepEqual(await p.locator(".holdoutRate").evaluateAll(links=>links.map(a=>a.innerText.slice(-5))),["12.0%","12.0%"]);
  await p.click("#usFamilies");
  assert.equal(await p.locator("#unseen strong").last().innerText(),"0.1868");
  await p.click('[data-us-seed="17"]');
  for(const family of ["gap","ramp","rail","tiles","edge","island"])await p.click('[data-family="'+family+'"]');
  await p.click('[data-yaw-us="30"]');
  await p.locator("[data-site]").nth(2).click();
  await p.click('[data-us-draw="13"]');
  const link=new URL(p.url());
  for(const [k,v] of Object.entries({a:681,b:770,d:13,weight:"family",seed:17}))
    assert.equal(link.searchParams.get(k),String(v));
  assert.equal(link.hash,"#stage");
  await p.reload();await ready();
  assert.equal(await p.locator("[data-us-draw][aria-pressed=true]").getAttribute("data-us-draw"),"13");
  assert.equal(await p.locator("#unseen strong").last().innerText(),"0.1815");
  assert.deepEqual(errors,[]);
  console.log("OK",width,lang,theme);
  await p.close();
}
(async()=>{
  const browser=await launch();
  try{
    for(const opts of [["ko",1440,"dark"],["en",390,"light"],["ja",768,"light"],["ko",320,"dark"]])
      await check(browser,...opts);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
