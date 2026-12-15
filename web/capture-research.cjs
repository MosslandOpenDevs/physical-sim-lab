// Run on the built site with the optional Playwright environment and cwebp.
const {launch} = require("./check-browser.cjs");
const {mkdir, readFile} = require("node:fs/promises");
const {execFileSync} = require("node:child_process");
const {join} = require("node:path");
const assert = require("node:assert/strict");

const site = process.argv[2];
const folder = process.argv[3];
const framesOnly = process.argv[4] === "--frames";
async function frames(browser) {
  const {replay,peak} = await import("./public/research/model.js");
  const data = JSON.parse(await readFile(join(__dirname,"../research/aeb8c50/evidence/readings.json")));
  const page = await browser.newPage({viewport:{width:1440,height:1020},deviceScaleFactor:2});
  try {
    for (const row of data.fr3) {
      // The first two frames already ship with issue 02.
      if (row.phaseUs < 500) continue;
      const point=peak(row);
      const address = new URL(replay({experiment:"fr3",phase:row.phaseUs},data), new URL("research/",site));
      address.searchParams.set("magnify","2.5");
      await page.goto(address.href);
      await page.waitForSelector("#exact:visible");
      assert.equal(await page.innerText("#clock"),(point.us/1e6).toFixed(5)+" s");
      assert.equal(await page.locator(".load").nth(1).innerText(), point.n.toFixed(3)+" N");
      await page.addStyleTag({content:".viewport :is(.telemetry,.reading,.plan,.waiting,.section,.labels,.markers){visibility:hidden!important}"});
      const raw = await page.locator(".viewport").nth(1).screenshot();
      encode(raw,"phase-"+row.phaseUs,920);
    }
  } finally {await page.close();}
}
function encode(bytes, name, width) {
  execFileSync("cwebp",["-quiet","-q","91","-resize",String(width),"0","-o",join(folder,name+".webp"),"--","-"],{input:bytes});
  console.log(name);
}
async function readme(browser) {
  const page = await browser.newPage({viewport:{width:1440,height:1100},deviceScaleFactor:1.5});
  try {
    for(const [lang,theme] of [["en","dark"],["ko","light"],["ja","dark"]]) {
      const url=new URL("research/?case=g1&ms=4500&lang="+lang+"&theme="+theme,site);
      await page.goto(url.href);
      await page.waitForSelector("#viewport canvas:visible");
      await page.waitForSelector("#entries details",{state:"attached"});
      assert.equal(await page.innerText("#valueB"),"+3.77 mm");
      await page.evaluate(()=>document.fonts.ready);
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      const bottom=await page.locator("#compare").evaluate(e=>Math.round(e.getBoundingClientRect().bottom+18));
      encode(await page.screenshot({clip:{x:0,y:0,width:1440,height:bottom}}),"research-"+lang,1620);
    }
  } finally { await page.close(); }
}
(async()=>{
  await mkdir(folder,{recursive:true});
  const browser=await launch();
  try { await (framesOnly ? frames : readme)(browser); }
  finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
