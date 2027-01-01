const {launch}=require("./check-browser.cjs");
const {pathToFileURL}=require("node:url");
const {join}=require("node:path");
const {readFile}=require("node:fs/promises");
const assert=require("node:assert/strict");
const url=pathToFileURL(join(__dirname,"public/robots/charge/index.html")).href;
(async()=>{
  const b=await launch();
  try{
    for(const [width,height,lang] of [[320,680,"ja"],[390,844,"ko"],[844,390,"en"],[820,1180,"ja"],[1366,768,"ko"],[1440,900,"en"]]){
      const touch=width<1000,errors=[];
      const p=await b.newPage({viewport:{width,height},locale:lang,hasTouch:touch,reducedMotion:touch?"reduce":"no-preference"});
      p.on("pageerror",err=>errors.push(err.message));
      p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
      const press=key=>touch?p.tap("#"+key):p.press("#"+key,"Enter");
      const layout=async()=>p.evaluate(()=>{
        const bad=[...document.querySelectorAll("button,select,.row,body,#metrics b")].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.id||n.outerHTML.slice(0,70));
        if(document.documentElement.scrollWidth>innerWidth)bad.push("viewport");
        return {bad,top:Math.round(document.querySelector(".history").getBoundingClientRect().top+scrollY)};
      });
      await p.goto(url);
      const checkReturn=async(id,language)=>{
        const target=new URL(await p.getAttribute("#back","href"));
        const theme=await p.evaluate(()=>document.documentElement.classList.contains("light")?"light":"dark");
        assert.equal(target.origin+target.pathname,"https://mosslandopendevs.github.io/parallel-cities-oss/moc.html");
        assert.deepEqual(Object.fromEntries(target.searchParams),{scene:"robot",case:id,lang:language,theme});
      };
      assert.equal(await p.getAttribute("html","lang"),lang);
      for(const [id,claimedWh] of [["complete",300],["partial",120],["mismatch",300],["offline",null]]){
        await p.goto(url+"?lang="+lang+"&case="+id);
        assert.equal(await p.getAttribute("#"+id,"aria-pressed"),"true");
        await press(id==="complete"?"offline":"complete");
        await press(id);
        const baseline=await layout();
        assert.deepEqual(baseline.bad,[],width+" "+id+" "+baseline.bad);
        await press("play");
        await p.waitForFunction(()=>Number(document.querySelector("#seek").value)>5);
        await press("play");
        assert.ok(await p.isDisabled("#save"));
        assert.equal(await p.innerText("#claimed"),"—");
        assert.equal(await p.getAttribute("#scene","data-state"),"connected");
        assert.deepEqual(await layout(),baseline,width+" "+id+" playback");
        await press("start");
        await p.press("#seek","ArrowRight");
        assert.equal(await p.inputValue("#seek"),"1");
        const x=await p.locator("#chart").boundingBox();
        await p.locator("#chart").click({position:{x:36+(x.width-64)/5,y:50}});
        assert.ok(Math.abs(Number(await p.inputValue("#seek"))-360)<10);
        await press("end");
        assert.equal(await p.innerText("#gap"),claimedWh===null?"—":id==="mismatch"?"+180 Wh":"0 Wh");
        const [dl]=await Promise.all([p.waitForEvent("download"),press("save")]);
        const samples=[[0,0],[360,60],[720,120],[1080,180],[1440,240],[1800,300]].slice(0,id==="complete"?6:3);
        assert.equal(await readFile(await dl.path(),"utf8"),JSON.stringify({format:"mossland/charge-meter@1",station:"dock-07",job:"delivery-01",samples,claimedWh,closed:claimedWh!==null}));
        await checkReturn(id,lang);
        await press("lab-theme");
        await checkReturn(id,lang);
        assert.deepEqual(await layout(),baseline);
      }
      for(const language of ["en","ja","ko"]){
        await p.selectOption("#lab-language",language);
        await checkReturn("offline",language);
        assert.deepEqual((await layout()).bad,[]);
      }
      assert.deepEqual(errors,[]);
      await p.close();
      console.log(width,lang,"OK");
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
