// Capture the paired rigs, controls and plots as rendered on a built site.
// Requires Playwright and cwebp. Writes only inside the requested folder.
const {launch,mobile}=require("./check-browser.cjs");
const fs=require("node:fs/promises");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const {strict:assert}=require("node:assert");
const url=new URL("robots/foothold/clocks/",process.argv[2]||"http://127.0.0.1:8997/");
const out=process.argv[3];
async function save(file,png,q=92){
  const name=path.join(out,file);
  await fs.writeFile(name+".png",png);
  execFileSync("cwebp",["-quiet","-q",String(q),"-m","6",name+".png","-o",name+".webp"]);
}
async function thumbnail(page){
  // Draw the original two WebGL views and contact insets without any text.
  // Use a square crop around each model so both remain legible on a card.
  const data=await page.evaluate(()=>{
    const card=document.createElement("canvas");
    card.width=1640;card.height=870;
    const c=card.getContext("2d");
    c.fillStyle="#0d1c29";c.fillRect(0,0,1640,870);
    for(const [i,side] of [...document.querySelectorAll("#twins .side")].entries()){
      const view=side.querySelector(".robot"),inset=side.querySelector(".footprint");
      const x=i*824,h=view.height,w=h*816/866;
      c.drawImage(view,(view.width-w)/2,0,w,h,x,0,816,866);
      c.fillStyle="#0a1721ec";c.beginPath();c.roundRect(x+18,683,317,157,20);c.fill();
      c.drawImage(inset,x+28,689,297,144);
      c.fillStyle=getComputedStyle(side).getPropertyValue("--tone").trim();
      c.fillRect(x,858,816,12);
    }
    return card.toDataURL("image/png").split(",")[1];
  });
  const file=path.join(out,"art.png");
  await fs.writeFile(file,Buffer.from(data,"base64"));
  execFileSync("cwebp",["-quiet","-resize","820","435","-q","91","-m","6",file,"-o",path.join(out,"g1-clocks.webp")]);
}
async function record(browser,lang,theme,width=1440){
  const phone=width<600,tag=lang+(phone?"-phone":"");
  const page=await browser.newPage({viewport:{width,height:1100},deviceScaleFactor:phone||lang==="en"?2:1,...mobile(phone)});
  try{
    await page.goto(url.href+"?lang="+lang+"&theme="+theme);
    await page.locator("#stage[data-loaded]").waitFor();
    await page.locator("#compare:not(.pending)").waitFor();
    const precision=page.locator("#precision");
    const hasProbe=await precision.count()>0;
    if(hasProbe)await page.locator("#ulpChart:visible").waitFor();
    assert.equal(await page.locator(".robot:visible").count(),2);
    await page.evaluate(async()=>{await document.fonts.ready;});
    const mark=selector=>page.locator(selector).evaluate(el=>Math.round(el.getBoundingClientRect().top+scrollY));
    const area=async(file,start,end)=>{
      const y=start?Math.max(0,await mark(start)-15):0;
      const height=await mark(end)-y-11;
      await save("g1-"+file+"-"+tag,await page.screenshot({fullPage:true,
        scale:phone?"device":"css",clip:{x:0,y,width,height}}));
    };
    await area("clocks",null,"#grid");
    if(phone)return;
    if(lang==="en")await thumbnail(page);
    await area("timing","#grid","#exception");
    await area("exception","#exception",hasProbe?"#precision":"#check");
    if(hasProbe)await area("precision","#precision","#check");
    await page.locator("#mostMixed").click();
    await page.waitForFunction(()=>document.querySelector("#site").value==="415"&&
      document.querySelector("#play:enabled")!==null);
    await area("loads","#check","#reproduce");
    console.log(tag,theme,"complete");
  }finally{await page.close();}
}
(async()=>{
  assert.ok(out,"Specify an output directory");
  await fs.mkdir(out,{recursive:true});
  const browser=await launch();
  try{
    await record(browser,"en","dark");
    await record(browser,"ko","light");
    await record(browser,"ja","dark");
    await record(browser,"ko","light",390);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
