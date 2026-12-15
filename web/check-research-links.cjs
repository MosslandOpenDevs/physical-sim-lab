// Optional end-to-end check on a built site, including the generated leaderboards.
// See docs/display.md. This reads the live controls in each destination.
const {launch, mobile} = require("./check-browser.cjs");
const assert = require("node:assert/strict");
const notes = require("../research/notes/index.json");
const readings = require("../research/aeb8c50/evidence/readings.json");
const base = new URL(process.argv[2] || "http://127.0.0.1:8995/");
const errors = [];

async function open(page, address) {
  const url = new URL(address, base);
  assert.ok(url.href.startsWith(base.href), url.href);
  const response = await page.goto(url.href, {waitUntil:"domcontentloaded"});
  if (response) assert.ok(response.ok(), url.href);
  await page.waitForSelector("#lab-language:enabled");
  assert.equal(await page.getAttribute("html","lang"), url.searchParams.get("lang"));
  assert.equal(await page.getAttribute("html","data-theme"), url.searchParams.get("theme"));
}

async function checkReplays(page) {
  async function follow(choice) {
    await open(page, "research/?" + choice + "&lang=ko&theme=light");
    await page.waitForSelector("#compare #replay[href*='lang=ko']");
    const href = await page.locator("#replay").evaluate(a=>a.href);
    const time = await page.innerText("#valueA");
    const measure = await page.innerText("#valueB");
    console.log(choice,time,measure);
    await open(page, href);
    return {time,measure};
  }
  const waitForClock = time => page.waitForFunction(
    t=>document.getElementById("clock")?.textContent.startsWith(t), time);
  for (const [course,trial] of Object.entries(readings.g1)) {
    const {time,measure} = await follow("case=g1&course=" + course + "&ms=" + (trial.fallMs - 2));
    await waitForClock(time.split(" ")[0]);
    assert.equal(await page.innerText("#right-height b"), measure);
    assert.equal(await page.inputValue("#course"), course);
    await page.click("#next-step");
    await waitForClock((trial.fallMs/1000).toFixed(3));
    const below = 1000 * (.5 - trial.pelvisM.at(-1));
    assert.ok(below > 0);
    assert.equal(await page.innerText("#right-height b"), "−" + below.toFixed(2) + " mm");
  }
  for (const deadline of [0,500,700,2600]) {
    await follow("case=go2&deadline=" + deadline);
    await page.waitForSelector("#play:enabled");
    const expected = {height:40, roll:31, base:"reference", preset:"example", scrub:1742, deadline};
    for (const [id,value] of Object.entries(expected))
      assert.equal(await page.inputValue("#" + id), String(value), id + " mismatch");
  }
  for (const row of readings.fr3) {
    const {measure} = await follow("case=fr3&phase=" + row.phaseUs);
    await page.waitForSelector("#exact:visible");
    const us = row.lastN > row.earlyPeakN ? row.lastUs : row.earlyPeakUs;
    assert.equal(await page.innerText("#clock"), (us/1e6).toFixed(5) + " s");
    assert.equal(await page.locator(".load").nth(1).innerText(), measure);
  }
}

async function checkNavigation(page) {
  for (const [path,selector] of [["explore/","#research"],["reports/","#evidence"],["reports/?issue=1","#evidence"]]) {
    for (const [lang,heading] of Object.entries({en:"Research & reproducibility",ko:"연구와 재현성",ja:"研究と再現性"})) {
      const url = new URL(path,base);
      url.searchParams.set("lang", lang);
      url.searchParams.set("theme", lang === "ko" ? "light" : "dark");
      await open(page,url);
      await page.waitForSelector(selector + "[href*='lang=" + lang + "']:visible");
      const link = new URL(await page.locator(selector).evaluate(a=>a.href));
      assert.equal(link.searchParams.get("theme"),url.searchParams.get("theme"));
      assert.equal(link.pathname,new URL("research/",base).pathname);
      assert.ok((await page.innerText(selector)).includes(heading));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth + 1));
    }
  }
  console.log("Catalog and both report links in all three languages");
  await open(page,"research/?lang=ja&theme=light#notes");
  await page.waitForSelector("#entries details");
  const links = await page.locator(".entry").evaluateAll(entries=>
    entries.map(d=>Array.from(d.querySelectorAll("a"),a=>a.href)));
  assert.equal(links.length,notes.length);
  for (const [i,[demo,data,doc]] of links.entries()) {
    const {slug,dataset,route} = notes[i];
    assert.ok(decodeURIComponent(doc).endsWith("notes/"+slug+".md#日本語"));
    const target = new URL(route,base);
    const actual = new URL(demo);
    assert.equal(actual.pathname,target.pathname);
    assert.equal(actual.hash,target.hash);
    for (const [key,value] of target.searchParams) assert.equal(actual.searchParams.get(key),value);
    await open(page,demo);
    await page.waitForLoadState("load");
    if (target.hash) await page.waitForSelector(target.hash,{state:"attached"});
    await open(page,data);
    await page.waitForSelector("#files article");
    assert.equal(await page.locator("#studies [aria-pressed=true]").getAttribute("data-set"),dataset);
    console.log(slug,dataset);
  }
}

(async()=>{
  const browser = await launch();
  try {
    for (const [width,check] of [[1280,checkReplays],[390,checkNavigation]]) {
      const page = await browser.newPage({viewport:{width,height:946},...mobile(width<600)});
      page.setDefaultTimeout(60000);
      page.on("pageerror",e=>errors.push(e.message));
      page.on("response",res=>{ if (res.status()>=400) errors.push([res.url(),res.status()]); });
      await page.addInitScript(()=>Object.defineProperty(window,"localStorage",{
        get(){throw Error("No storage");}
      }));
      try { await check(page); }
      finally { await page.close(); }
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(err=>{ console.error(err,errors.slice(0,5));process.exitCode=1; });
