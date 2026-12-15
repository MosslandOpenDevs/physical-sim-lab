// Compare the two FR3 fixture tables and open the source on each side.
const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const base=process.argv[2]||"http://127.0.0.1:8997/";
const root=base+"lab/data/",folder=process.argv[3];
async function exercise(browser,width,lang,theme){
  const p=await browser.newPage({viewport:{width,height:width<600?940:950},...mobile(width<600)});
  const errors=[],q=s=>p.locator(s);
  p.on("pageerror",e=>errors.push(String(e)));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.status()+" "+r.url());});
  const link=root+"?set=probe&join=xy&pair=4609&lang="+lang+"&theme="+theme+"#overlap";
  await p.goto(link);
  const loaded=()=>q("#pair-view:not([hidden])").waitFor({timeout:15000});
  await loaded();
  const counts=key=>q("#overlap-keys button[data-key='"+key+"'] strong").allInnerTexts();
  assert.deepEqual(await counts("xy"),["5,156","236","17"]);
  assert.deepEqual(await counts("clearance"),["5,086","166","0"]);
  assert.deepEqual(await counts("full"),["4,920","0","0"]);
  assert.equal(await q("#overlap-selection").inputValue(),"cross");
  assert.equal(await q("#pair-caption").innerText(),"1 / 17");
  assert.equal(await q("#pair-cards .diff").count(),6);
  const hrefs=await q("#pair-cards a").evaluateAll(links=>links.map(a=>a.href));
  assert.deepEqual(hrefs.map(h=>new URL(h).searchParams.get("row")),["4609","4592"]);
  await p.evaluate(()=>document.getElementById("overlap").scrollIntoView());
  if(folder)await p.screenshot({path:path.join(folder,"overlap-"+lang+"-"+width+".png")});
  const fit=async()=>{
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    for(const k of ["#overlap-keys button","#pair-cards a","#overlap-selection"]){
      assert.ok(await q(k).evaluateAll(xs=>xs.every(x=>x.scrollWidth<=x.clientWidth+1)),"Too wide: "+k);
    }
  };
  await fit();
  await q("#pair-location").press("End");
  assert.equal(await q("#pair-caption").innerText(),"17 / 17");
  const size=await q("#pair-location").boundingBox();
  await q("#pair-location").click({position:{x:size.width*(138+23*.291)/276,y:size.height*(138-23*3.515)/276}});
  assert.equal(await q("#pair-caption").innerText(),"1 / 17");
  await q("#pair-forward").click();
  const picked=new URL(p.url()).searchParams.get("pair");
  assert.notEqual(picked,"4609");
  await p.reload();await loaded();
  assert.equal(await q("#pair-caption").innerText(),"2 / 17");
  assert.equal(new URL(p.url()).searchParams.get("pair"),picked);
  await q("#overlap-keys [data-key=clearance]").click();
  assert.equal(await q("#overlap-selection").inputValue(),"different");
  await q("#overlap-keys [data-key=full]").click();
  assert.equal(await q("#pair-caption").innerText(),"1 / 4,920");
  assert.equal(await q("#pair-cards .diff").count(),0);
  assert.equal(await q("#pair-windows").innerText(),"4,821");
  const [download]=await Promise.all([p.waitForEvent("download"),q("#pair-csv").click()]);
  const csv=(await fs.readFile(await download.path(),"utf8")).trim().split("\n");
  assert.equal(csv.length,4921);
  assert.ok(csv.slice(1).every(line=>line.endsWith(",true,true")));
  await q("#overlap-keys [data-key=xy]").click();
  await q("#pair-cards a").last().click();
  await q("#receipt:enabled").waitFor();
  assert.ok(await q("#row-play").isHidden());
  assert.equal(await q("#record-id").textContent(),"fixtures.csv  /  #4592");
  const ids=await q("#raw-fields dd").allTextContents();
  assert.equal(ids[0],"4625");
  await p.goto(hrefs[0]);await q("#receipt:enabled").waitFor();
  assert.equal(await q("#record-id").textContent(),"fixtures.csv  /  #4609");
  const other=await q("#raw-fields dd").allTextContents();
  assert.equal(other[0],ids[0]);assert.notEqual(other[1],ids[1]);
  assert.deepEqual(other.slice(4,6),ids.slice(4,6));
  await q("#overlap summary").click();await loaded();
  await q("#studies [data-set=landing]").click();
  await q("#inspect:enabled").waitFor();
  assert.ok(await q("#overlap").isHidden());
  assert.ok(!new URL(p.url()).searchParams.has("pair"));
  assert.deepEqual(errors,[]);
  await p.close();
  console.log("OK",width,lang,theme,"two source links, three match keys, saved CSV and URL");
}
async function fault(browser){
  const p=await browser.newPage();
  const mask="**/transfer/data/fixtures.csv";
  await p.route(mask,r=>r.fulfill({body:"bad input"}));
  await p.goto(root+"?set=probe#overlap");
  await p.locator("#overlap-load").filter({hasText:/could not be verified/}).waitFor({timeout:9000});
  assert.ok(await p.locator("#pair-view").isHidden());
  await p.unroute(mask);
  await p.click("#overlap summary");
  await p.click("#overlap summary");
  await p.locator("#pair-view:not([hidden])").waitFor();
  await p.close();
  console.log("OK changed source digest and manual retry");
}
(async()=>{
  if(folder)await fs.mkdir(folder,{recursive:true});
  const browser=await launch();
  try{
    for(const x of [[1440,"en","dark"],[1240,"ko","light"],[1280,"ja","dark"],[390,"ko","dark"],[768,"ja","light"],[320,"en","light"]])
      await exercise(browser,...x);
    await fault(browser);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
