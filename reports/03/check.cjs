const {launch}=require("../../web/check-browser.cjs");
const assert=require("node:assert/strict");
const base=process.argv[2]||"http://127.0.0.1:46502/";
(async()=>{
 const b=await launch();
 try{
  const p=await b.newPage();
  p.on("pageerror",console.error);
  for(const lang of ["en","ko","ja"]){
    for(const width of [390,1320]){
      await p.setViewportSize({width,height:1040});
      await p.goto(base+"reports/03/?lang="+lang+"&theme="+(width===390?"light":"dark"));
      await p.waitForSelector(".pair");
      assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
      console.log(await p.title(),width);
      if(width===1320&&!process.argv[2])await p.screenshot({path:"../output/report03-"+lang+".png"});
      await p.fill("#g1 input","505");
      assert.match(await p.innerText(".chosen"),/505/);
      await p.click("#g1 button:last-child");
      assert.match(await p.innerText("#g1 output"),/^7–12/);
    }
  }
  for(const [study,query,ready] of [["go2","roll=31","#play:enabled"],["g1","a=505&b=489","#stage[data-loaded=true]"],["fr3","case=11","#play:enabled"]]){
    await p.goto(base+"reports/03/?lang=ko&theme=light");
    await p.locator("#"+study+" .bar").first().click();
    await p.waitForSelector(ready);
    assert(p.url().includes(query));
    console.log(p.url(),await p.locator("#height,#roll,#scrub,#outcome0,#outcome1,.supported").evaluateAll(list=>list.map(el=>el.value||el.textContent).slice(0,6)));
  }
 }finally{await b.close();}
})();
