// Inspect all notebook steps, including the saved SVG output and the link
// back to the correct language and chapter. Also accepts an unpacked kit.
const {launch,mobile}=require("./check-browser.cjs");
const {pathToFileURL}=require("node:url");
const {join}=require("node:path");
const {mkdir}=require("node:fs/promises");
const assert=require("node:assert/strict");
const {edition,kit}=require("../reports/2026-12-02/edition.json");
const root=new URL("reports/"+edition+"/checks/",process.argv[2]||"http://127.0.0.1:8995/");
const local=process.env.LAB_REPORT2_CHECKS;
const out=process.argv[3];
const chapter=[1,2,3,4,5,7,8,9,10,11,13];
const files=["Between.ipynb","Between.ko.ipynb","Between.ja.ipynb"];
const errors=[];
async function exercise(browser,width,file){
  const p=await browser.newPage({viewport:{width,height:width<600?864:1040},...mobile(width<600)});
  p.setDefaultTimeout(18000);
  p.on("pageerror",e=>errors.push([p.url(),e.message]));
  p.on("response",r=>{if(r.status()>=400)errors.push([r.url(),r.status()])});
  const url=file?pathToFileURL(join(local,"index.html")):new URL(root);
  if(file){
    await p.context().setOffline(true);
    p.on("request",r=>{if(r.url().startsWith("http"))errors.push(r.url())});
  }
  await p.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw Error("storage disabled")}}));
  try{
    await p.goto(url.href+"?lang=en&theme=dark#e0");
    await p.waitForSelector("article:not([hidden])");
    const current=p.locator("article:not([hidden])");
    assert.equal(await current.count(),1);
    assert.ok(await p.locator("#prev").isDisabled());
    for(const [j,lang] of ["en","ko","ja"].entries()){
      if(j){await p.selectOption("#lab-language",lang);await p.click("#lab-theme")}
      const fileName=file?files[j]:kit;
      assert.ok((await p.getAttribute("#get","href")).endsWith(fileName));
      let count=0;
      for(let n=0;n<=10;n++){
        if(width<=640)await p.selectOption("#steps",String(n));
        else await p.locator("#marks button").nth(n).click();
        assert.equal(await current.getAttribute("lang"),lang);
        assert.equal(await p.inputValue("#steps"),String(n));
        assert.equal(+await current.getAttribute("data-page"),chapter[n]);
        if(!await current.locator("details").evaluate(d=>d.open))await current.locator("summary").click();
        assert.ok((await current.locator(".answer pre").innerText()).trim().length>0);
        const figure=current.locator("img");
        if(await figure.count()){
          count++;
          assert.equal(await figure.evaluate(async el=>{await el.decode();return el.naturalWidth}),750);
        }
        const link=new URL(await current.locator("a").getAttribute("href"),url);
        assert.equal(link.hash,"#p"+chapter[n]);
        assert.equal(link.searchParams.get("lang"),lang);
        assert.equal(link.searchParams.get("theme"),j===1?"light":"dark");
        const bad=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,
          ...Array.from(document.querySelectorAll("article:not([hidden]),pre,summary"),e=>e.scrollWidth-e.clientWidth)].filter(x=>x>2));
        assert.deepEqual(bad,[],[width,lang,n,bad].join(" "));
        if(out&&n===5&&width===1440&&!file){
          await current.screenshot({path:join(out,"notebook-"+lang+".png")});
        }
      }
      assert.equal(count,5);
      assert.ok(await p.locator("#next").isDisabled());
    }
    await p.click("#prev");assert.equal(await p.inputValue("#steps"),"9");
    await p.click("#next");await current.locator("a").click();
    await p.waitForSelector("#p13");
    assert.equal(await p.getAttribute("html","lang"),"ja");
    assert.equal(await p.inputValue("#steps"),"13");
    await p.click("#p13 .downloads .links a:first-child");
    await p.waitForSelector("article:not([hidden])");
    assert.equal(await p.getAttribute("html","lang"),"ja");
    console.log(file?"Offline":"Online",width,"33 steps and 15 SVGs OK");
  }finally{await p.close()}
}
(async()=>{
  if(out)await mkdir(out,{recursive:true});
  const b=await launch();
  try{
    for(const w of [320,390,1440]){
      await exercise(b,w,false);
      if(local&&w!==320)await exercise(b,w,true);
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(e=>{console.error(e,errors.slice(0,3));process.exitCode=1});
