// Optional end-to-end test. The full version computes 780 + 780 poses
// and independently rechecks a student's custom controller in a browser.
const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const base=process.argv[2]||"http://127.0.0.1:9038/";
const out=process.argv[3],quick=process.argv.includes("--quick"),offline=process.argv.includes("--offline");
const root=new URL("classroom/",base).href;
const delay=240_000;
let source,inspect;
const object=sheet=>({name:"anonymous.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(sheet))});
async function open(browser,width=1440,scenario=""){
  const errors=[];
  const p=await browser.newPage({viewport:{width,height:width<600?920:1030},...mobile(width<600),reducedMotion:"reduce"});
  const get=s=>p.locator(s);
  p.setDefaultTimeout(22000);
  p.on("pageerror",e=>errors.push(e.message));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status());});
  p.on("request",r=>{
    if(r.method()!=="GET"||!r.url().startsWith(base))errors.push(r.method()+" "+r.url().slice(0,120));
  });
  const lost=[];
  p.on("requestfailed",r=>lost.push([r.url(),r.failure()?.errorText]));
  if(offline)await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.addInitScript(scenario=>{
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>window.shared=text}});
    if(scenario==="no3D"){
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(mode,...rest){
        if(mode.startsWith("webgl"))return null;
        return get.call(this,mode,...rest);
      };
    }
    if(scenario==="storage")Object.defineProperty(window,"localStorage",{get(){throw Error("disabled");}});
    if(scenario==="workers")window.Worker=class{constructor(){throw Error("No workers");}};
  },scenario);
  const ready=async()=>{
    try{await p.waitForSelector("#copy:enabled",{timeout:45000});}
    catch(e){
      console.error({url:p.url(),notice:await p.textContent("#notice"),loading:await p.textContent("#loading"),
        errors,lost:lost.slice(-10)});
      throw e;
    }
  };
  const jump=async query=>{await p.goto(root+query);await ready();};
  const value=async(selector,n)=>get(selector).evaluate((e,n)=>{
    e.value=String(n);e.dispatchEvent(new Event("input",{bubbles:true}));
  },n);
  const fit=async()=>{
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(overflow<2,"Horizontal overflow "+overflow+" at "+p.url());
  };
  const finish=async()=>{
    await fit();assert.deepEqual(errors,[]);await p.close();
  };
  return {p,get,ready,value,jump,fit,finish,errors};
}
async function download(p,button,name){
  const [f]=await Promise.all([p.waitForEvent("download"),p.click(button)]);
  assert.equal(f.suggestedFilename(),name);
  const bytes=await fs.readFile(await f.path());
  if(out)await fs.writeFile(path.join(out,name),bytes);
  return bytes;
}
async function worked(browser){
  const {p,get,jump,ready,value,fit,finish}=await open(browser);
  await jump("?lang=en&theme=dark&unlisted=private");
  assert.equal(await p.title(),"Go2 landing workshop · Mossland Lab");
  assert.equal(await p.isVisible("#robots"),true);
  assert.equal(await p.isVisible("#loading"),false);
  assert.equal(await p.isEnabled("#play"),false);
  assert.equal(await p.isVisible("#result"),false);
  assert.equal(await p.isEnabled("#reveal"),false);
  assert.equal(await p.inputValue("#time"),"90");
  const canvas=async()=>get("#robots").screenshot();
  const before=await canvas();
  await p.click("#in");assert.equal((await canvas()).equals(before),false);
  await get("#robots").press("ArrowRight");await p.click("#reset-camera");
  await p.check("[name=guess][value=A]");await p.click("#reveal");
  assert.equal(await p.inputValue("#time"),"310");
  assert.match(await p.textContent("#result"),/A.*330 ms.*B.*310 ms/);
  assert.match(await p.textContent("#events"),/138 ms/);
  assert.match(await p.textContent("#answer"),/B settles first/);
  assert.equal(await p.isEnabled("[name=guess][value=B]"),false);
  await p.click("#back");assert.equal(await p.inputValue("#time"),"308");
  await p.click("#forward");assert.equal(await p.inputValue("#time"),"310");
  await p.click("#play");await p.waitForFunction(()=>+document.querySelector("#time").value>345);
  await p.click("#play");
  await p.selectOption("#signal","feet");await p.click("#range");
  await p.click("#curve",{position:{x:41,y:35}});
  assert.ok(+await p.inputValue("#time")<100);
  await p.click("#next");await ready();
  assert.match(await p.textContent("#delta"),/Equal recovery time/);
  await p.click("#steep");await ready();
  assert.match(await p.textContent("#delta"),/A settles sooner.*8 ms/);
  await p.click("#reset-gain");await ready();assert.equal(await p.inputValue("#gain"),"34");
  assert.match(await p.textContent("#delta"),/Equal recovery time/);
  await value("#gain",30);await value("#gain",49);await p.click("#worked");await ready();
  await p.click("#edge");await ready();
  assert.match(await p.textContent("#delta"),/Only C recovers/);
  assert.equal(await p.inputValue("#time"),"1742");
  assert.match(await p.textContent("#margin-callout"),/RR_thigh.*0\.993661/);
  await p.click("#next");await ready();
  assert.equal(await p.isEnabled("#next"),false);
  await p.click("#preview");
  await p.waitForFunction(()=>document.querySelector("#run-status").innerText==="Preview only");
  assert.match(await p.textContent("#preview-totals"),/A\s+22 \/ 24.*C\s+24 \/ 24/);
  assert.equal(await p.isEnabled("#next"),false);
  await p.click("#sweep");
  await p.waitForFunction(()=>document.querySelector("#progress").value>=30);
  await p.click("#cancel");
  const paused=await p.textContent("#finished");
  await p.waitForTimeout(130);assert.equal(await p.textContent("#finished"),paused);
  assert.equal(await p.textContent("#sweep"),"Resume 780");
  if(quick)await p.click("#use-archive");
  else{
    await p.click("#sweep");
    await p.waitForFunction(()=>document.querySelector("#run-status").innerText==="All poses recomputed",null,{timeout:delay});
  }
  await ready();assert.equal(await p.textContent("#finished"),"780 / 780");
  await get("#shortcuts button").filter({hasText:"Only C recovers"}).click();
  await ready();assert.equal(await p.inputValue("#roll"),"-31");
  await get("#tiles").press("ArrowLeft");await ready();assert.equal(await p.inputValue("#roll"),"-32");
  await get("#tiles").press("End");await ready();assert.equal(await p.inputValue("#roll"),"32");
  await get("#tiles").press("ArrowUp");await ready();assert.equal(await p.inputValue("#height"),"36");
  const map=await get("#map").boundingBox();
  await get("#map").click({position:{x:40+(map.width-48)*63.5/65,y:8+(map.height-33)*1.5/12}});
  await ready();assert.equal(await p.inputValue("#roll"),"31");assert.equal(await p.inputValue("#height"),"40");
  await p.click("#next");await ready();
  assert.match(await p.textContent("#who"),/C leads/);
  await p.selectOption("#criterion","byTime");
  assert.equal(await p.textContent("#who"),"A leads");
  assert.match(await p.textContent("#duel"),/413.*405/);
  await p.click("[data-time='700']");assert.equal(await p.textContent("#who"),"Tied");
  await p.click("[data-time='2600']");assert.equal(await p.textContent("#who"),"C leads");
  await p.click("#show-total");
  assert.equal(await p.isVisible("#total-explanation"),true);
  await p.click("#slope",{position:{x:35,y:20}});
  assert.equal(await p.textContent("#who"),"No eligible trials");
  await p.click("#show-gap");await get("#gaps button").last().click();
  assert.equal(await p.inputValue("#deadline"),"672");
  await get("#gaps button").first().click();assert.equal(await p.inputValue("#deadline"),"686");
  await p.click("[data-time='500']");
  await p.selectOption("#criterion","shared");assert.equal(await p.textContent("#who"),"A leads");
  await p.selectOption("#criterion","byTime");
  await p.click("#next");await ready();
  assert.equal(await p.isEnabled("#export"),false);
  await p.selectOption("#limit","contact");await p.click("#copy");
  const shared=await p.evaluate(()=>window.shared);
  assert.doesNotMatch(shared,/answer|prediction|limit|private|unlisted/);
  assert.equal(new URL(shared).searchParams.get("ms"),"1742");
  assert.deepEqual(await p.isEnabled("#export"),true);
  await fit();
  const csv=await download(p,"#export-csv","go2-hip-39.csv");
  const bytes=await download(p,"#export","go2-worksheet-39.json");
  const checked=await inspect(bytes,source);
  assert.equal(checked.frozen,true);
  assert.equal(checked.data.results,csv.toString());
  assert.deepEqual(checked.data,await (await import("./verify-worksheet.js")).example(source));
  const good=checked.data,bad=structuredClone(good);
  bad.scores.stats[1].passes++;
  await p.click('a[href="#compare"]');
  const paper=get("#papers");
  await paper.setInputFiles(Array.from({length:13},()=>object(good)));
  await get("#review-note").filter({hasText:"at most twelve"}).waitFor();
  await paper.setInputFiles([object(good),object(bad)]);
  await get("#reviews article").nth(1).waitFor();
  assert.match(await p.textContent("#reviews"),/Matches the frozen example.*Rejected/);
  await p.selectOption("#lab-language","ko");
  assert.match(await p.textContent("#reviews"),/제한 시간 내 성공 수/);
  await p.selectOption("#lab-language","ja");
  assert.match(await p.textContent("#reviews"),/制限時間内の成功数/);
  await p.selectOption("#lab-language","en");
  assert.match(await p.textContent("#reviews"),/Most recoveries by a deadline/);
  const review=get("#reviews article").first();
  await review.locator("button").first().click();await review.locator("button").last().click();
  await review.filter({hasText:"Check stopped."}).waitFor();
  await jump("?stage=4&rollDeg=31&ms=1742&criterion=byTime");
  assert.equal(await p.isEnabled("#export"),false);
  await get("#steps button").first().click();await ready();
  await p.check("[name=guess][value=tie]");await p.click("#reveal");
  await get("#steps button").last().click();await ready();
  assert.equal(await p.inputValue("#time"),"1742");
  assert.equal(await p.inputValue("#roll"),"31");
  await p.click("#restart");await ready();
  assert.equal(await p.isChecked("[name=guess][value=A]"),false);
  assert.equal(await p.isEnabled("#reveal"),false);
  assert.equal(await p.inputValue("#time"),"90");
  await finish();
  console.log("PASS · shared clock, contact, 24 poses, pause, "+(quick?"archive":"resume to 780")+", score changes, proof and review");
}

async function custom(browser){
  const {p,get,ready,jump,value,finish}=await open(browser,390,"storage");
  await jump("?theme=light&lang=ko");
  await p.check("[name=guess][value=B]");await p.click("#reveal");
  await p.click("#next");await ready();await value("#gain",37);await ready();
  await p.click("#edge");await ready();await p.click("#next");
  await p.click("#sweep");
  await p.waitForFunction(()=>document.querySelector("#progress").value>5);
  await get("#steps button").nth(1).click();await ready();
  await value("#gain",38);await ready();await value("#gain",37);await ready();
  await p.click("#next");
  assert.equal(await p.textContent("#finished"),"0 / 780");
  await p.click("#sweep");
  await p.waitForFunction(()=>document.querySelector("#progress").value===780&&
    !document.querySelector("#next").disabled,null,{timeout:delay});
  await p.click("#next");await ready();
  await p.selectOption("#criterion","shared");
  await p.click("#next");await ready();
  await p.selectOption("#limit","grid");
  await p.click("#copy");
  const shared=await p.evaluate(()=>window.shared);
  const url=new URL(shared);
  assert.equal(url.searchParams.get("gain"),"37");
  assert.equal(url.searchParams.get("criterion"),"shared");
  const bytes=await download(p,"#export","go2-worksheet-37.json");
  const checked=await inspect(bytes,source);
  assert.equal(checked.frozen,false);
  assert.equal(checked.data.evidence.C.source,null);
  assert.equal(checked.data.answers.prediction,"B");
  assert.equal(await p.isVisible("#raw-c"),false);
  await p.click('a[href="#compare"]');
  await get("#papers").setInputFiles(object(checked.data));
  const card=get("#reviews article").first();
  await card.filter({hasText:"아직입니다"}).waitFor();
  await card.locator("button").first().click();
  await p.waitForSelector('#reviews [data-verified="true"]',{timeout:delay});
  await p.selectOption("#lab-language","ja");
  assert.match(await card.innerText(),/780行がすべて一致/);
  await jump(url.search);
  assert.equal(await p.isVisible("#pending"),true);
  assert.equal(await p.isVisible("#export"),false);
  assert.equal(await p.inputValue("#gain"),"37");
  await finish();
  console.log("PASS · custom Kp 37, interrupted run cleared, complete browser review, no local storage",checked.data.scores.stats[1]);
}
async function mobileViews(browser){
  const {p,get,ready,jump,fit,finish}=await open(browser,320,"storage");
  await jump("?stage=3&ms=1742&baseCm=40&rollDeg=31&lang=ko&theme=light");
  await fit();
  for(const [code,title] of [["ko","Go2 착지 제어"],["ja","Go2の着地制御"],["en","Go2 landing control"]]){
    await p.selectOption("#lab-language",code);
    assert.equal(await p.textContent("h1"),title);
    await p.click("#lab-theme");
    assert.equal(new URL(await get("#raw-c").getAttribute("href")).searchParams.get("lang"),code);
    const ext=code==="en"?"":"."+code;
    assert.equal(await get("#student").getAttribute("href"),"go2"+ext+".ipynb");
    assert.equal(await get("#teaching-guide").getAttribute("href"),"guide"+ext+".html");
    await p.click("#copy");await fit();
    const url=new URL(await p.evaluate(()=>window.shared));
    assert.equal(url.searchParams.get("lang"),code);
    assert.equal(url.searchParams.get("ms"),"1742");
    if(offline)assert.equal(url.origin,"https://mosslandopendevs.github.io");
  }
  await p.reload();await ready();
  assert.equal(await p.textContent("#who"),"C leads");
  await jump("?gain=123&lang=en");
  assert.match(await p.textContent("#notice"),/unsupported/);
  assert.equal(await p.isEnabled("#play"),false);
  await finish();
  console.log("PASS · 320px, three languages, private link, theme, invalid parameter");
}
async function fallback(browser){
  for(const mode of ["no3D","workers","corrupt"]){
    const {p,get,jump,ready,finish}=await open(browser,768,mode);
    if(mode==="corrupt"){
      await p.route("**/data/example.csv",r=>r.fulfill({status:200,body:"corrupt"}));
      await p.goto(root+"?lang=en");
      await get("#notice").filter({hasText:"Could not verify"}).waitFor();
      assert.equal(await p.isEnabled("#copy"),false);
      assert.equal(await p.isEnabled("#reveal"),false);
    }else{
      await jump("?stage=3&rollDeg=31&ms=1742&lang=en");
      await ready();
      assert.equal(await p.isVisible("#robots"),false);
      assert.equal(await p.isVisible("#curve"),mode==="no3D");
      assert.equal(await p.textContent("#who"),"C leads");
      assert.match(await p.textContent("#result"),/1,742 ms.*1,786 ms/);
      if(mode==="workers"){
        await get("#steps button").nth(2).click();
        await p.click("#sweep");await get("#notice").filter({hasText:"could not be verified"}).waitFor();
        await p.click("#use-archive");await ready();
        assert.equal(await p.textContent("#finished"),"780 / 780");
      }
    }
    await finish();
  }
  console.log("PASS · no WebGL, no workers, corrupt table");
}
(async()=>{
  source=await (await import("./verify-worksheet.js")).tables();
  inspect=(await import("./public/classroom/lesson.js")).inspectSubmission;
  if(out)await fs.mkdir(out,{recursive:true});
  const b=await launch();
  try{
    await worked(b);
    await mobileViews(b);
    if(!base.startsWith("https:"))await fallback(b);
    if(!quick)await custom(b);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
