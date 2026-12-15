// Capture the running simulation and its own charts. No staged numbers or overlays.
const {launch,mobile}=require("./check-browser.cjs");
const {execFileSync}=require("node:child_process");
const {join}=require("node:path");
const {mkdirSync}=require("node:fs");
const assert=require("node:assert/strict");
const root=new URL("classroom/",process.argv[2]||"http://127.0.0.1:9038/");
const folder=process.argv[3]||"docs/classroom";
const heroes=process.argv[4]||"web/public/classroom";
for(const dir of [folder,heroes])mkdirSync(dir,{recursive:true});
function webp(data,dir,name,lang){
  execFileSync("cwebp",["-quiet","-q","93","-o",join(dir,name+"-"+lang+".webp"),"--","-"],{input:data});
}
async function capture(browser,lang){
  const p=await browser.newPage({viewport:{width:1460,height:1430},reducedMotion:"reduce"});
  const q=s=>p.locator(s);
  async function open(params,theme="dark"){
    await p.goto(root+"?lang="+lang+"&theme="+theme+"&"+params);
    await p.waitForSelector("#copy:enabled");
    await p.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
    });
    assert.ok(await p.isVisible("#robots")&&!await p.isVisible("#loading"));
  }
  async function through(end){
    const bottom=await q(end).evaluate(el=>el.getBoundingClientRect().bottom+scrollY);
    return p.screenshot({clip:{x:0,y:0,width:1460,height:Math.ceil(bottom)+18}});
  }
  await open("");
  webp(await q("#scene").screenshot(),heroes,"pair",lang);
  webp(await through(".bench"),folder,"predict",lang);
  const selection="rollDeg=31&baseCm=40&ms=1742&gain=39";
  await open("stage=2&"+selection);
  assert.match(await q("#margin-callout").textContent(),/0\.993661/);
  await p.selectOption("#signal","tilt");
  webp(await through("#pointers"),folder,"evidence",lang);
  webp(await q("#grid").screenshot(),folder,"map",lang);
  await open("stage=3&criterion=byTime&"+selection,"light");
  assert.match(await q("#duel").textContent(),/413.*405/);
  webp(await q("#scores").screenshot(),folder,"scores",lang);
  await p.close();
  const phone=await browser.newPage({viewport:{width:390,height:935},...mobile(true),reducedMotion:"reduce"});
  await phone.goto(root+"?lang="+lang+"&theme=dark&stage=3&criterion=byTime&"+selection);
  await phone.waitForSelector("#copy:enabled");
  webp(await phone.locator("#task").screenshot(),folder,"phone",lang);
  await phone.close();
  console.log("Captured",lang,"synchronized landing, pose #129, evidence grid, score curve, phone");
}
(async()=>{
  const browser=await launch();
  try{for(const lang of ["en","ko","ja"])await capture(browser,lang);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
