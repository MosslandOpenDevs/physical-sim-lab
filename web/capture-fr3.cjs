// Capture deterministic frames from the live page for the README. Requires Playwright and img2webp.
const {chromium}=require("playwright");
const {execFileSync}=require("node:child_process");
const {mkdtemp,rm}=require("node:fs/promises");
const {tmpdir}=require("node:os");
const {join}=require("node:path");

async function capture(){
  const dir=await mkdtemp(join(tmpdir(),"fr3-loop-"));
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--enable-unsafe-swiftshader"]});
  try{
    const page=await browser.newPage({viewport:{width:1060,height:900}});
    const base=process.argv[2]||"http://127.0.0.1:8995/";
    await page.goto(base+"lab/");
    await page.locator("#play:enabled").waitFor();
    // Keep the readouts and timestamp but omit interactive controls from the loop.
    await page.addStyleTag({content:`
      .events,.transport button,#scrub,.plot-title,#plot{display:none}
      .transport{padding:8px 15px;margin-top:8px}
      #clock:before{content:"FR3   /   DIRECT INSERTION     •     SIMULATION TIME     ";color:#72e1d0}
      header{justify-content:center}
      .viewport{height:275px}
      .stage .result{font-size:12px}
      dd{font-size:19px}
      dl{padding-bottom:12px}
      .transport .actions{justify-content:center}`});
    const first=await page.locator("#compare").boundingBox();
    const last=await page.locator(".transport").boundingBox();
    const clip={x:first.x-10,y:first.y-10,width:first.width+20,height:last.y+last.height-first.y+20};
    const args=["-loop","0","-mixed","-min_size"];
    for(let frame=750;frame<=2000;frame+=25){
      await page.locator("#scrub").evaluate((slider,step)=>{
        slider.value=String(step);
        slider.dispatchEvent(new Event("input",{bubbles:true}));
      },frame);
      const file=join(dir,frame+".png");
      await page.screenshot({path:file,clip});
      args.push("-d",frame===2000?"1700":frame===750?"500":"100","-q","88",file);
    }
    execFileSync("img2webp",[...args,"-o",process.argv[3]||"docs/fr3-loop.webp"]);
  }finally{
    await browser.close();
    await rm(dir,{recursive:true,force:true});
  }
}
capture().catch(error=>{console.error(error);process.exitCode=1;});
