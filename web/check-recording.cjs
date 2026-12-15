// Check reader-to-simulation links, experiments on all clocks and CSV exports.
const {launch,mobile}=require("./check-browser.cjs");
const {mkdir,readFile}=require("node:fs/promises");
const {join}=require("node:path");
const assert=require("node:assert/strict");
const root=new URL("lab/shapes/",process.argv[2]);
const out=process.argv[3],errors=[];
const target="family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250";
const settle=async p=>{
  await p.waitForSelector("#play:enabled",{timeout:60000});
  await p.waitForSelector("#recorder:visible",{timeout:15000});
  await p.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())));
  });
};
async function download(p){
  const [d]=await Promise.all([p.waitForEvent("download"),p.click("#log-csv")]);
  assert.equal(d.suggestedFilename(),"fr3-recording.csv");
  return (await readFile(await d.path(),"utf8")).trim().split("\n").slice(1).map(row=>row.split(","));
}
async function check(b,width,lang,theme){
  const p=await b.newPage({viewport:{width,height:width<800?900:1120},...mobile(width<600),acceptDownloads:true});
  p.on("pageerror",e=>errors.push(e.message));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.url());});
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,"clipboard",{value:undefined});
    Object.defineProperty(window,"localStorage",{get(){throw Error("No storage");}});
  });
  const txt=id=>p.locator("#"+id).innerText();
  const row=phase=>p.locator("#phase-bars [data-phase='"+phase+"']");
  const fit=async()=>{
    const bad=await p.evaluate(()=>[
      document.documentElement.scrollWidth-innerWidth,
      ...[...document.querySelectorAll("#phase-bars button,#recorder,#record-picked,.toolbar,.record-fields")].map(n=>n.scrollWidth-n.clientWidth)
    ].filter(n=>n>1));
    assert.deepEqual(bad,[],[lang,theme,width,bad].join(" "));
  };
  const capture=async(name,sel)=>{
    if(out)await p.locator(sel).screenshot({path:join(out,[name,lang,theme,width].join("-")+".png")});
  };
  const setup="&lang="+lang+"&theme="+theme;
  try{
    await p.goto(root+"?"+target+setup+"&magnify=2#sampling");
    await settle(p);
    assert.equal(await p.inputValue("#magnify"),"2");
    assert.equal(await txt("record-picked"),"167.450 N");
    assert.equal(await txt("record-when"),"3.24000 s");
    assert.equal(await txt("record-range"),"96.998 N");
    assert.equal(await txt("miss-n"),"96.998 N");
    assert.equal(await txt("record-n"),"2,000");
    await fit();
    await capture("initial","#sampling");
    await row(250).focus();await p.keyboard.press("Enter");
    assert.equal(await txt("record-when"),"3.99825 s");
    assert.equal(await txt("record-picked"),"264.448 N");
    assert.equal(await txt("miss-n"),"0.000 N");
    await p.click("#fast-link");
    const url=new URL(await p.inputValue("#fast-url"));
    for(const [k,v] of Object.entries({phase:"250",us:"3998250",magnify:"2",lang,theme}))
      assert.equal(url.searchParams.get(k),v,k);
    await p.goto(url.href);await p.reload();await settle(p);
    assert.equal(await row(250).getAttribute("aria-pressed"),"true");
    await capture("clocks","#sampling");
    await p.click("#pose-at");
    const waitExact=t=>p.waitForFunction(t=>!document.querySelector("#exact").hidden&&
      document.querySelector("#tick-us").textContent===t,t,{timeout:5500});
    await waitExact("3.99825 s");
    assert.equal(await txt("clock"),"3.99825 s");
    assert.equal(await p.locator("#pair .load").nth(1).innerText(),"264.448 N");
    assert.equal(await p.inputValue("#time"),"3998");
    assert.equal(new URL(p.url()).hash,"#replay");
    await capture("contact","#replay");
    await p.click("#step-back");await waitExact("3.99800 s");
    assert.equal(await p.locator("#pair .load").nth(1).innerText(),"147.527 N");
    await p.click("#step-forward");await waitExact("3.99825 s");
    assert.equal(new URL(p.url()).searchParams.get("frame"),"3998250");
    const [receipt]=await Promise.all([p.waitForEvent("download"),p.click("#frame-json")]);
    assert.equal(receipt.suggestedFilename(),"fr3-3998250us.json");
    const snap=JSON.parse(await readFile(await receipt.path(),"utf8"));
    assert.equal(snap.instantUs,3998250);
    assert.equal(snap.integrationUs,250);
    assert.equal(snap.pair[1].sample.point.length,3);
    assert.ok(Math.abs(snap.pair[1].sample.load-264.448)<.0001);
    await p.goto(snap.scene);await p.reload();await settle(p);await waitExact("3.99825 s");
    await p.selectOption("#lab-language",lang==="en"?"ja":"en");
    assert.equal(await txt("clock"),"3.99825 s");
    await p.selectOption("#lab-language",lang);
    await p.click("#exit-step");
    assert.equal(await p.isVisible("#exact"),false);
    assert.equal(new URL(p.url()).searchParams.has("frame"),false);
    await p.selectOption("#magnify","2.5");
    await p.click("#reset");assert.equal(await p.inputValue("#magnify"),"1");
    await p.click("#trim");
    assert.equal(await txt("record-range"),"0.378 N");
    assert.equal(await txt("record-n"),"1,999");
    await fit();
    if(width>=1000){
      const rows=await download(p);
      assert.equal(rows.length,30);
      assert.ok(rows.every(r=>r[3]==="3998000"&&(!r[7]||+r[7]<3998000)));
      await p.click("#trim");
      const full=await download(p);
      assert.equal(full.length,30);
      const b2=full.filter(r=>r[0]==="B"&&r[4]==="2000");
      assert.equal(b2.length,8);assert.equal(b2[1][7],"3998250");
      assert.ok(b2[1][8].startsWith("264.448"));
      assert.equal(b2[0][1],"primary-square-400--3200-0-17-straight-both");
    }else await p.click("#trim");
    await row(1750).click();
    assert.equal(await txt("record-when"),"3.99975 s");
    await waitExact("3.99975 s");assert.equal(await p.isDisabled("#step-forward"),true);
    await p.click("#logged");assert.equal(await txt("fast-clock"),"3.99975 s");
    await p.selectOption("#period","1000");
    assert.equal(await p.locator("#phase-bars button").count(),4);
    assert.equal(await txt("record-phase"),"0 µs");
    await row(500).click();
    await p.click("#log-a");
    await p.check("#trim");
    assert.equal(await txt("record-n"),"3,998");
    await p.click("#fast-link");
    const link=new URL(await p.inputValue("#fast-url"));
    for(const [k,v] of Object.entries({phase:"500",every:"1000",trim:"1",side:"a"}))
      assert.equal(link.searchParams.get(k),v);
    await p.goto(link.href);await p.reload();await settle(p);
    assert.equal(await p.locator("#log-a").getAttribute("aria-pressed"),"true");
    assert.equal(await p.isChecked("#trim"),true);
    assert.equal(await txt("record-phase"),"500 µs");
    await p.selectOption("#period","250");
    assert.equal(await txt("record-range"),"0.000 N");
    assert.equal(await txt("record-n"),"15,992");
    await fit();
    await p.click("#missed");await settle(p);
    assert.equal(await txt("record-phase"),"0 µs");
    assert.equal(await p.isChecked("#trim"),false);
    await p.goto(root+"?block=coarse&phase=80&side=z&every=500&trim=bad&magnify=3&b=knownOffset"+setup+"#sampling");
    await settle(p);await fit();
    assert.equal(await txt("record-n"),"2,000");
    assert.equal(await p.inputValue("#magnify"),"1");
    assert.equal(await p.locator("#period option").count(),1);
    assert.equal(await p.locator("#phase-bars button").count(),1);
    if(width>=1000)assert.equal((await download(p)).length,2);
    await p.goto(root+"?us=0&frame=0"+setup+"#replay");
    await settle(p);await waitExact("0.00000 s");assert.equal(await p.isDisabled("#step-back"),true);
    await p.focus("#time");await p.keyboard.press("ArrowRight");
    assert.equal(await txt("clock"),"0.002 s");
    assert.equal(await p.isVisible("#exact"),false);
    console.log(lang,theme,width,"OK · clock, trim, selection, 3D, zoom, CSV, URL and fallback");
  }finally{await p.close();}
}
(async()=>{
  if(out)await mkdir(out,{recursive:true});
  const browser=await launch();
  try{
    for(const [width,lang,theme] of [[1440,"en","dark"],[1440,"ko","dark"],[1440,"ja","light"],
      [768,"en","light"],[390,"ko","light"],[320,"ja","dark"]])await check(browser,width,lang,theme);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
