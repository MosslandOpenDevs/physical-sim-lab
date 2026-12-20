const {launch}=require("../../web/check-browser.cjs");
(async()=>{
 const b=await launch();
 try{
  for(const [id,path,wait,scene] of [
    ["go2","robots/landing-grid/?height=40&roll=31&ms=1742","#play:enabled",".scene canvas"],
    ["g1","robots/foothold/?a=505&b=489&d=29&ms=510","#stage[data-loaded=true]",".robot"],
    ["fr3","lab/shapes/pilot.html?case=11&ms=4000","#play:enabled","#scene0 canvas"]]){
    const p=await b.newPage({viewport:{width:1280,height:1080},deviceScaleFactor:1.5});
    await p.goto((process.argv[2]||"http://127.0.0.1:46502/")+path+"&lang=en&theme=dark");
    await p.waitForSelector(wait);
    const canvas=p.locator(scene).first();
    await canvas.scrollIntoViewIfNeeded();await p.waitForTimeout(800);
    await canvas.screenshot({path:"../output/r3-"+id+".png"});await p.close();
  }
 }finally{await b.close();}
})();
