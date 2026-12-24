// Shared setup for optional Playwright checks on a built Pages site.
const {chromium,firefox,webkit}=require("playwright");
const name=process.env.LAB_BROWSER||"chromium";
if(!["chromium","webkit","firefox"].includes(name))throw new Error("Unknown LAB_BROWSER");
exports.launch=async()=>{
  const browser=await {chromium,firefox,webkit}[name].launch(name==="chromium"?
    {executablePath:process.env.CHROME_BIN,args:["--enable-unsafe-swiftshader"]}:{});
  console.log(name,browser.version());
  return browser;
};
// Firefox supports the viewport and touch options, but not mobile emulation.
exports.mobile=small=>({isMobile:name!=="firefox"&&small,hasTouch:small});

// Each experiment with a local image is hosted by this site. Keep query
// and fragment variants because some controls appear only in those views.
exports.hostedRoutes=async base=>{
  const {experiments}=await import("./public/explore/experiments.js");
  const routes=new Set(["explore/","reports/","research/","reports/2026-12/","reports/2026-12-02/","reports/2026-12-02/checks/","lab/data/","classroom/","lab/?study=stress&replicas=1"]);
  for(const item of experiments)if(item.art){
    const url=new URL(item.url,base+"explore/").href;
    if(!url.startsWith(base))throw Error("Expected a locally hosted experiment");
    routes.add(url.slice(base.length));
  }
  return routes;
};
exports.waitForDemo=async(p,url)=>{
  await p.waitForSelector("#lab-language:enabled");
  if(url.startsWith("research/"))await p.waitForSelector("#entries details",{state:"attached"});
  else if(url.startsWith("classroom/"))await p.waitForSelector("#copy:enabled");
  else if(url.startsWith("robots/landing-grid/"))await p.waitForSelector("#play:enabled");
  else if(url.startsWith("lab/oscillator.html"))await p.waitForSelector("#outcome:not(:empty)");
  else if(url.startsWith("lab/data/"))await p.waitForSelector("#files article");
  else if(url.startsWith("lab/")||url.startsWith("robots/balance/")||url.startsWith("robots/foothold/"))
    await p.waitForSelector("#play:enabled");
  else if(url.startsWith("robots/"))await p.waitForSelector(".viewport canvas");
};
