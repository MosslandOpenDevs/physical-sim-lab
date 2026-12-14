// Run on a built site. See docs/display.md. Only hosted experiments are opened.
const {launch,mobile}=require("./check-browser.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const base = process.argv[2] || "http://127.0.0.1:8995/";
const output = process.argv[3];
const display = p => p.evaluate(() => [document.documentElement.lang,
  document.documentElement.dataset.theme, document.querySelector("h1").innerText]);
const choose = (p,lang) => p.selectOption("#lab-language", lang);
const toggle = p => p.click("#lab-theme");
const shot = async (p,name) => {
  if (output) await p.screenshot({path:path.join(output,name+".png")});
};
const errors = [];
function listen(p) {
  p.on("pageerror", e => errors.push([p.url(), e.message]));
  p.on("response", r => {
    if (r.status() >= 400) errors.push([r.url(),r.status()]);
  });
}
async function checkPages(browser) {
  const {experiments} = await import("./public/explore/experiments.js");
  const pages = new Set(["explore/","lab/data/","lab/?study=stress&replicas=1"]);
  for (const item of experiments) if (item.art) {
    pages.add(new URL(item.url, base+"explore/").href.slice(base.length));
  }
  assert.equal(new Set([...pages].map(u=>u.split(/[?#]/)[0])).size,32);
  const context = await browser.newContext({viewport:{width:390,height:844},...mobile(true)});
  for (const url of pages) {
    const p = await context.newPage();
    listen(p);
    await p.goto(base+url);
    await p.waitForSelector("#lab-language:enabled");
    if (url.startsWith("lab/data")) await p.waitForSelector("#files article");
    else if (url.startsWith("lab/")) await p.waitForSelector("#play:enabled");
    else if (url.startsWith("robots/balance/")||url.startsWith("robots/foothold/")) await p.waitForSelector("#play:enabled");
    else if (url.startsWith("robots/")) await p.waitForSelector(".viewport canvas");
    const [lang,theme,heading] = await display(p);
    assert.deepEqual([lang,theme],["en","dark"],url);
    const values = () => p.locator("main select").evaluateAll(nodes=>nodes.map(n=>n.value));
    const initial = await values();
    for (const target of ["ko","ja","en"]) {
      await choose(p,target);
      if (target !== "en") await toggle(p);
      const [code,color,title] = await display(p);
      assert.equal(code,target);
      assert.equal(color,target==="ko"?"light":"dark");
      if (target === "en") assert.equal(title,heading);
      else assert.match(title,target==="ko"?/[가-힣]/:/[ぁ-んァ-ン一-龯]/,url+" "+title);
      assert.deepEqual(await values(),initial,url);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),url+" "+target);
      if (url==="explore/" && code==="ja") await shot(p,"phone-ja");
    }
    await p.close();
    console.log("OK",url||"/");
  }
  await context.close();
}

async function interactions(browser) {
  const p = await browser.newPage({viewport:{width:1400,height:970}});
  listen(p);
  await p.goto(base+"explore/?lang=ko&theme=light");
  const find = css => p.locator(css);
  await find("#cards a").first().waitFor();
  await find(".hero img").evaluate(img=>img.decode());
  await shot(p,"catalog-ko");
  await find("#filters button").last().click();
  assert.equal(await find("#cards article").count(),4);
  await find("#catalog input").fill("착지");
  assert.equal(await find("#cards article").count(),1);
  await choose(p,"ja");
  await find("#catalog input").fill("着地");
  await find("#catalog select").selectOption("Dynamics");
  assert.equal(await find("#cards article").count(),1);
  await find("#cards article>a").first().click();
  await find("#evaluate:enabled").waitFor();
  assert.deepEqual((await display(p)).slice(0,2),["ja","light"]);
  await find("#name").fill("Invalid!");
  await find("#evaluate").click();
  await find("#form-note").filter({hasText:/名前/}).waitFor();
  await find("#name").fill("Example 7");
  await choose(p,"ko");
  assert.equal(await find("#name").inputValue(),"Example 7");
  await find("#evaluate").click();
  await find("#form-note").filter({hasText:/GitHub/}).waitFor();
  await p.goto(base+"lab/data/");
  await find("#filters button[data-key=Seeds]").click();
  assert.equal(await find("#files article").count(),4);
  await choose(p,"ja");
  await toggle(p);
  await p.reload();
  await find("#files article").first().waitFor();
  assert.equal(await find("#files article").count(),4);
  assert.deepEqual((await display(p)).slice(0,2),["ja","dark"]);
  await p.goto(base+"lab/?frame=1642&lang=ja&theme=dark");
  await find("#play:enabled").waitFor();
  await shot(p,"microscope-ja");
  const numbers = await find("dd").allTextContents();
  await choose(p,"ko");
  await toggle(p);
  assert.deepEqual(await find("dd").allTextContents(),numbers);
  assert.equal(await find("#clock").innerText(),"3.284 s");
  await find("#layer").selectOption("Search");
  await find("#heat button").first().click();
  await find("#play:enabled").waitFor();
  assert.equal(await find(".policy").last().inputValue(),"Search");
  await find("#share").click();
  assert.equal(new URL(p.url()).searchParams.get("lang"),"ko");
  assert.equal(new URL(p.url()).searchParams.get("theme"),"light");
  await p.reload();
  await find("#play:enabled").waitFor();
  assert.equal(await find(".policy").last().inputValue(),"Search");
  await p.goto(base+"fire/");
  await find("#cutaway").click();
  assert.match(await find("#cutaway").innerText(),/단면/);
  await choose(p,"ja");
  assert.match(await find("#cutaway").innerText(),/断面/);
  await p.goto(base+"door/");
  const before = await find("#door").innerText();
  await find("#door").click();
  assert.notEqual(await find("#door").innerText(),before);
  await p.close();
}

(async()=>{
  if (output) await fs.mkdir(output,{recursive:true});
  const browser = await launch();
  try {
    await interactions(browser);
    console.log("Interactive switching, filtering, evaluation and sharing OK");
    await checkPages(browser);
    assert.deepEqual(errors,[]);
  } finally {
    if (errors.length) console.error(errors);
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
