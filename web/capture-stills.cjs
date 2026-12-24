// Capture the first frame of the two G1 workspace pages from a built site. The
// pages show these WebP stills while MuJoCo computes the same frame in 3D.
//   node web/capture-stills.cjs http://127.0.0.1:8995/ web/public/robots/workspace
const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const fs=require("node:fs/promises");
const {join}=require("node:path");
const {tmpdir}=require("node:os");
const pages={still:["robots/workspace/","+762 ms"],terrain:["robots/workspace/terrain.html","2422 ms"]};
const width=960,height=460;
async function run(){
  const [base,folder]=process.argv.slice(2);
  if(!base||!folder)throw new Error("Pass a local site URL and an output directory");
  const browser=await launch(),directory=await fs.mkdtemp(join(tmpdir(),"lab-stills-"));
  try{
    for(const [name,[route,time]] of Object.entries(pages))for(const theme of ["dark","light"]){
      const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
      await page.goto(new URL(route+"?lang=en&theme="+theme,base).href);
      await page.waitForSelector("main:not([aria-busy]) #play:enabled",{timeout:90000});
      assert.equal(await page.innerText("#time"),time);
      assert.match(await page.innerText("#status"),/✓/);
      await page.evaluate(({width,height})=>{
        for(const [i,view] of document.querySelectorAll(".robot").entries())
          view.style.cssText=`position:fixed;z-index:10001;left:0;top:${height*i}px;width:${width}px;height:${height}px`;
        for(const other of document.querySelectorAll(".map"))other.remove();
      },{width,height});
      await page.waitForFunction(({width,height})=>[...document.querySelectorAll(".robot canvas")].every(c=>
        c.width===width&&c.height===height),{width,height});
      await page.waitForTimeout(400);
      for(const [i,side] of ["a","b"].entries()){
        const png=join(directory,name+side+".png"),out=join(folder,[name,theme,side].join("-")+".webp");
        await page.screenshot({path:png,clip:{x:0,y:height*i,width,height}});
        execFileSync("cwebp",["-quiet","-q","80","-m","6",png,"-o",out]);
        console.log(out,(await fs.stat(out)).size);
      }
      await page.close();
    }
  }finally{await browser.close();await fs.rm(directory,{recursive:true,force:true});}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
