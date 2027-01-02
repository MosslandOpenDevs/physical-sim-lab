const {launch}=require("./check-browser.cjs");
const {pathToFileURL}=require("node:url");
const {join}=require("node:path");
const {readFile}=require("node:fs/promises");
const assert=require("node:assert/strict");
const url=pathToFileURL(join(__dirname,"public/robots/relay/index.html")).href;
(async()=>{
  await import("./public/robots/relay/model.js");
  const {input,replay}=globalThis.Relay;
  const browser=await launch();
  try{
    for(const [width,height,lang] of [[320,680,"en"],[390,844,"ko"],[844,390,"ja"],[820,1180,"en"],[1366,768,"ko"],[1440,900,"ja"]]){
      const touch=width<1000,errors=[];
      const p=await browser.newPage({viewport:{width,height},locale:lang,hasTouch:touch,reducedMotion:touch?"reduce":"no-preference"});
      p.on("pageerror",e=>errors.push(e.message));
      p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
      const click=k=>touch?p.tap("#"+k):p.press("#"+k,"Enter");
      async function layout(){
        const bad=await p.evaluate(()=>[...document.querySelectorAll("body,button,select,.line")].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.tagName));
        assert.deepEqual(bad,[],width+" overflow "+bad);
      }
      async function save(id,time){
        const [file]=await Promise.all([p.waitForEvent("download"),click("download")]);
        const data=JSON.parse(await readFile(await file.path(),"utf8"));
        assert.deepEqual(data,replay(input(id),time));
      }
      await p.goto(url);
      assert.equal(await p.getAttribute("html","lang"),lang);
      await p.goto(url+"?case=late&lang="+lang);
      assert.equal(await p.getAttribute("#late","aria-pressed"),"true");
      for(const [index,actual,held] of [[1,"R3",true],[2,"D4",true],[3,"D4",false]]){
        await p.locator("#track button").nth(index)[touch?"tap":"click"]();
        assert.equal(await p.innerText("#actual"),actual);
        assert.equal(await p.locator("#warning.risk").count(),Number(held));
        if(!held)assert.equal(await p.innerText("#holder"),"D4");
        await layout();
      }
      await click("jump");
      await save("late",14);
      await click("jump");
      assert.equal(await p.inputValue("#time"),"24");
      assert.equal(await p.locator("#plot circle").count(),2);
      await click("play");
      await click("end");
      await click("play");
      await p.waitForFunction(()=>Number(document.querySelector("#time").value)>.3);
      await click("play");
      assert.equal(await p.innerText("#total"),"0.000 MOC");
      await click("leg2");
      await p.press("#time","ArrowLeft");
      assert.equal(await p.inputValue("#time"),"13.9");
      for(const id of ["normal","missing","wrong","duplicate","late"]){
        await click(id);
        await layout();
        await save(id,25);
        await click("leg3");
        assert.equal(await p.inputValue("#time"),"21");
        assert.equal(await p.innerText("#total"),(replay(input(id),21).total/1000).toFixed(3)+" MOC");
        await click("lab-theme");
        await layout();
      }
      for(const locale of ["en","ko","ja"]){
        await p.selectOption("#lab-language",locale);
        await click("end");
        await layout();
      }
      assert.deepEqual(errors,[]);
      await p.close();
      console.log(width,lang,"OK");
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
