// Real DOM screenshots from the built data library. Requires Playwright and cwebp.
const {launch,mobile}=require("./check-browser.cjs");
const {execFileSync}=require("node:child_process");
const {join}=require("node:path");
const {mkdirSync}=require("node:fs");
const root=new URL("lab/data/",process.argv[2]||"http://127.0.0.1:9038/");
const folder=process.argv[3]||"docs/study-catalog";
mkdirSync(folder,{recursive:true});
async function capture(browser,lang,theme){
  const p=await browser.newPage({viewport:{width:1440,height:1120},reducedMotion:"reduce"});
  const q=s=>p.locator(s);
  const load=async params=>{
    await p.goto(root+"?lang="+lang+"&theme="+theme+"&"+params);
    await q("#samples a").last().waitFor();
    await p.evaluate(()=>document.fonts.ready);
  };
  const shot=async(name,target)=>{
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    let data;
    if(target){
      await q(target).evaluate(el=>scrollTo(0,el.getBoundingClientRect().top+scrollY-20));
      const rect=await q(target).boundingBox();
      data=await p.screenshot({clip:{x:rect.x-20,y:rect.y-15,width:rect.width+40,height:rect.height+30}});
    }else{
      const box=await q("#provenance").boundingBox();
      const y=await p.evaluate(()=>scrollY);
      data=await p.screenshot({clip:{x:0,y:0,width:1440,height:Math.ceil(box.y+y+box.height+38)}});
    }
    execFileSync("cwebp",["-quiet","-q","92","-o",join(folder,name+"-"+lang+".webp"),"--","-"],{input:data});
  };
  await load("set=shapes");
  await shot("overview");
  await load("set=probe&join=xy&pair=4609#overlap");
  await q("#pair-cards a").first().waitFor();
  await shot("split","#overlap");
  await load("set=clocks&file=switches.csv&row=1796#record");
  await q("#receipt:enabled").waitFor();
  await q("#recalculate").click();
  await q("#basis-status[data-status=match]").waitFor();
  await shot("checks","#record");
  await p.close();
  const phone=await browser.newPage({viewport:{width:390,height:850},...mobile(true)});
  await phone.goto(root+"?lang="+lang+"&theme="+theme+"&set=foothold&file=support.csv&row=3719#record");
  await phone.click("#recalculate");
  await phone.waitForSelector("#basis-status[data-status=match]");
  const data=await phone.locator("#record").screenshot();
  execFileSync("cwebp",["-quiet","-q","92","-o",join(folder,"draws-"+lang+".webp"),"--","-"],{input:data});
  await phone.close();
  console.log("Saved",lang,theme,"overview, matched fixtures, 21 checks and 48 draws");
}
(async()=>{
  const browser=await launch();
  try{
    for(const [lang,theme] of [["en","dark"],["ko","light"],["ja","dark"]])await capture(browser,lang,theme);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
