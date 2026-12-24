// Keep the small previews independent of UI language. Capture only rendered
// geometry or plots, with the experiment title and explanation in the catalog.
const {launch}=require("./check-browser.cjs");
const fs=require("node:fs/promises");
const {join}=require("node:path");
const {tmpdir}=require("node:os");
const {execFileSync}=require("node:child_process");
const views={
  "fr3-wrist":["lab/wrist/?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1",
    '#state[data-state="ready"]',[
    ["#twins article:last-child .picture",300],["#wave",340,522]],
    ".picture span{display:none}.picture .robot{height:100%}#wave{background:#10212f}"],
  "probe":["lab/probe/","#play:enabled",[["#comparison .scene",640]],
    ".scene>:not(.viewport){display:none!important}.scene .viewport{height:100%}",'[data-mode="arm"]'],
  "policy":["lab/?study=policy","#play:enabled",[["#bands",640]],
    "#bands{display:grid;gap:10px;background:#13232e;padding:21px 22px 23px}#bands .band{height:100%}#bands .plot-title{display:none}"],
  "parcel-dock":["parcel/",".viewport canvas",[[".viewport",640]],".dock-tag{display:none!important}"],
  "vestibule-door":["door/","#operable-view canvas",[["#operable-view",640]],".zone-tag{display:none!important}"],
  "overhang-daylight":["daylight/",".viewport canvas",[[".viewport",640]],""],
  "building-self-shadow":["solar/","#shaded-view canvas",[["#shaded-view",640]],""],
};
async function capture(){
  const [base,out,...only]=process.argv.slice(2);
  if(!base||!out)throw Error("Pass the local site URL and output directory");
  const browser=await launch();
  const dir=await fs.mkdtemp(join(tmpdir(),"lab-cards-"));
  await fs.mkdir(out,{recursive:true});
  try{
    for(const [key,[url,ready,viewsInCard,css,button]] of Object.entries(views)){
      if(only.length&&!only.includes(key))continue;
      const page=await browser.newPage({viewport:{width:1500,height:1200}});
      try{
        const target=new URL(url,base);
        target.searchParams.set("lang","en");target.searchParams.set("theme","dark");
        await page.goto(target.href);
        await page.waitForSelector(ready,{timeout:60000});
        if(button)await page.locator(button).click();
        if(css)await page.addStyleTag({content:css});
        await page.evaluate(async list=>{
          await document.fonts.ready;
          let left=0;
          for(const [selector,width,panelHeight=356] of list){
            const item=document.querySelector(selector);
            item.style.cssText="position:fixed;z-index:200;top:0;left:"+left+"px;width:"+width+"px;height:"+panelHeight+"px;"+
              "border:0;min-height:0;max-height:none;border-radius:0;overflow:hidden;margin:0";
            left+=width;
          }
          window.dispatchEvent(new Event("resize"));
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          for(const [selector,width,panelHeight=356] of list){
            const {height,y,width:w}=document.querySelector(selector).getBoundingClientRect();
            if(height!==panelHeight||w!==width||y!==0)throw Error([selector,height,y,w].join(" "));
          }
        },viewsInCard);
        const filename=join(dir,key+".png");
        await page.mouse.move(1060,550);
        await page.screenshot({path:filename,clip:{x:0,y:0,width:640,height:356}});
        execFileSync("cwebp",["-quiet","-m","6","-q","89",filename,"-o",join(out,key+".webp")]);
        console.log(key);
      }finally{await page.close();}
    }
  }finally{await browser.close();await fs.rm(dir,{recursive:true,force:true});}
}
capture().catch(e=>{console.error(e);process.exitCode=1;});
