// Fresh WebGL frames from the linked experiments. Hide only floating labels
// so the same frame can be captioned in all three languages.
const {launch}=require("../../web/check-browser.cjs");
const {join}=require("node:path");
const fs=require("node:fs/promises");
const assert=require("node:assert/strict");
const base=process.argv[2],out=process.argv[3];
const requests=[];
const shapes="lab/shapes/",grid="robots/landing-grid/",slip="robots/slip/";
const probe="family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both";
const add=(where,query,times,side=1)=>requests.push({where,query,times,side});
add(shapes,probe+"&frame=3998250&phase=250&magnify=2.5",[[3998,"peak"]]);
add(shapes,probe+"&frame=3998000&magnify=2.5",[[3998,"before"]]);
add(shapes,probe+"&frame=3240000&magnify=2.5",[[3240,"control"]]);
add(shapes,"view=arm",[[1864,"arm"]]);
add(shapes,"",[[1864,"edge"],[3726,"gain"]],"pair");
add(shapes,"x=1.6",[[3146,"loss"]],"pair");
add(grid,"height=40&roll=31",[[124,"touch"],[1742,"flag"],[1966,"steady"],[3000,"finish"]],"pair");
add(grid,"height=40&roll=31&view=detail&shapes=1",[[1742,"thigh"]],0);
add(grid+"margins/","view=detail&shapes=1",[[1750,"margin"]],1);
add(grid+"margins/","roll=31&margin=0.99&view=detail&shapes=1",[[1744,"right"]],1);
add(slip,"case=after",[[4320,"exit"],[4502,"fall"],[4860,"down"]]);
async function capture(browser,{where,query,times,side}){
  const p=await browser.newPage({viewport:{width:1440,height:1020},deviceScaleFactor:2});
  p.setDefaultTimeout(50000);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  try{
    const u=new URL(where,base);
    u.search=new URLSearchParams(query);u.searchParams.set("ms",times[0][0]);
    u.searchParams.set("theme","dark");u.searchParams.set("lang","en");
    await p.goto(u.href);await p.waitForSelector("#play:enabled");
    if(u.searchParams.has("frame")){
      await p.waitForSelector("#exact:visible");
      const raw=Number(u.searchParams.get("frame"));
      assert.equal(await p.innerText("#clock"),(raw/1e6).toFixed(5)+" s");
      if(raw===3998250)assert.equal(await p.locator(".load").nth(1).innerText(),"264.448 N");
    }
    const slider=p.locator(where.startsWith(grid)?"#scrub":"#time");
    const frames=p.locator(".viewport");
    await p.addStyleTag({content:".viewport .telemetry,.viewport .reading,.viewport .plan,.viewport .waiting,.viewport .section,.viewport :is(.labels,.markers){visibility:hidden!important}"});
    assert.equal(await frames.count(),2);
    for(const [ms,name] of times){
      const value=where===slip?ms/1000:ms;
      if(+await slider.inputValue()!==value){
        await slider.evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event("input",{bubbles:true}));},value);
      }
      assert.equal(+await slider.inputValue(),value);
      for(const index of side==="pair"?[0,1]:[side]){
        const view=frames.nth(index);
        await view.scrollIntoViewIfNeeded();
        await view.locator("canvas").first().waitFor();
        await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))));
        const file=join(out,name+(side==="pair"?(index?"-b":"-a"):"")+".png");
        await view.screenshot({path:file});
        console.log(where,ms,file);
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await launch();
  try{
    for (const item of requests)if(!process.argv[4]||item.where.startsWith(process.argv[4]))await capture(b,item);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
