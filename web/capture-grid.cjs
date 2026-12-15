// Actual frames from the built demo. Run with Playwright and cwebp installed.
const {launch}=require("./check-browser.cjs");
const {execFileSync}=require("node:child_process");
const {join}=require("node:path");
const {mkdirSync}=require("node:fs");
const root=new URL("robots/landing-grid/",process.argv[2]||"http://127.0.0.1:9037/");
const captures=process.argv[3]||"docs/landing-grid";
const artwork=join(__dirname,"public/explore/art");
mkdirSync(captures,{recursive:true});
async function shot(p,path,options={},quality=91) {
  const data=await p.screenshot({type:"png",...options});
  execFileSync("cwebp",["-quiet","-q",String(quality),"-o",path,"--","-"],{input:data});
}
(async()=>{
  const b=await launch();
  try{
    for(const [lang,theme] of [["en","dark"],["ko","light"],["ja","dark"]]){
      const p=await b.newPage({viewport:{width:1440,height:1030},deviceScaleFactor:1.5});
      await p.goto(root+"?lang="+lang+"&theme="+theme);
      await p.waitForSelector("#play:enabled");
      await p.evaluate(()=>document.fonts.ready);
      const path=suffix=>join(captures,"go2-"+suffix+"-"+lang+".webp");
      const crop=await p.locator(".work").boundingBox();
      await shot(p,path("grid"),{clip:{x:0,y:0,width:1440,height:Math.ceil(crop.y+crop.height+24)}});
      if(lang==="en"){
        const a=await p.locator(".viewport").first().boundingBox(),b=await p.locator(".viewport").last().boundingBox();
        await shot(p,join(artwork,"go2-grid.webp"),{clip:{...a,width:b.x+b.width-a.x},style:".telemetry{visibility:hidden}"},86);
      }
      await p.locator("#map").evaluate(el=>el.scrollIntoView());
      await shot(p,path("map"),{clip:await p.locator("#map").boundingBox()});
      await p.locator("#margin").evaluate(el=>el.scrollIntoView());
      await shot(p,path("cutoff"),{clip:await p.locator("#margin").boundingBox()});
      await p.close();
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
