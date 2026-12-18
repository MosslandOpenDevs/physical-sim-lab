// Optional Playwright integration test. Point this at a local reference build.
// The optional second argument is the initial/ folder of the 10-entry benchmark.
const {launch,mobile}=require("./check-browser.cjs");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const assert=require("node:assert/strict");
const [site="http://127.0.0.1:46483/",fixture]=process.argv.slice(2);
const root=new URL("robots/landing-grid/",site);
const wait=async p=>{
  await p.waitForSelector("#compare[data-initialized]",{timeout:45000});
  await p.waitForSelector("#play:enabled",{timeout:45000});
};
async function check(browser,width,lang,theme,synthetic){
  const p=await browser.newPage({viewport:{width,height:960},...mobile(width<600)});
  const errors=[];
  p.on("pageerror",error=>errors.push(error.message));
  let leader;
  if(synthetic){
    const table=JSON.parse(readFileSync(join(fixture,"board.json")));
    leader=table.results[0];
    assert.equal(leader.source,"submission");
    await p.route("**/landing-grid/data/*",route=>{
      const file=new URL(route.request().url()).pathname.split("/").pop();
      assert.match(file,/^(?:board\.json|(?:reference|damped|example|entry-\d+)\.csv)$/);
      return route.fulfill({path:join(fixture,file)});
    });
  }
  await p.goto(root+"?lang="+lang+"&theme="+theme+"#map");await wait(p);
  const values=()=>p.locator("#numbers input").evaluateAll(inputs=>inputs.map(i=>i.value));
  const pose=()=>Promise.all(["height","roll","scrub"].map(id=>p.inputValue("#"+id)));
  const before=await values();
  assert.deepEqual(await p.locator("#highlights b").allTextContents(),["0","2","452","36"]);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.selectOption("#base","damped");await wait(p);
  await p.click("#leader");
  await p.waitForSelector("#leader:not([aria-busy])");
  await wait(p);
  const id=await p.inputValue("#base");
  assert.equal(id,synthetic?leader.record:"reference");
  assert.deepEqual(await values(),before);
  const card=p.locator("#highlights button").nth(2);
  await card.click();await wait(p);
  const first=await pose();
  if(!synthetic)assert.deepEqual(first,["56","30","792"]);
  await card.click();await wait(p);
  const second=await pose();
  assert.notDeepEqual(first,second);
  if(synthetic||width===1440){
    await p.click("#link");
    assert.equal(new URL(p.url()).searchParams.get("base"),id);
    await p.reload();await wait(p);
    assert.deepEqual(await pose(),second);
    assert.equal(await p.inputValue("#base"),id);
    await p.locator("#board .asA").nth(1).click();
    await p.waitForSelector("#leader:not([aria-busy])");await wait(p);
    assert.notEqual(await p.inputValue("#base"),id);
    assert.deepEqual(await values(),before);
  }
  assert.deepEqual(errors,[]);
  await p.close();
  console.log(width,lang,theme,synthetic?"synthetic":"reference","OK");
}
(async()=>{
  const browser=await launch();
  try{
    for(const width of [320,390,768,1440])
      for(const lang of ["en","ko","ja"])
        for(const theme of ["dark","light"])await check(browser,width,lang,theme,false);
    if(fixture)for(const width of [390,1440])await check(browser,width,"ko","dark",true);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
