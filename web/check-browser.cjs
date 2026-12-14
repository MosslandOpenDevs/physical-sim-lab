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
