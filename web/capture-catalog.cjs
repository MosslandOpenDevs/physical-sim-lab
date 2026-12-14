// Capture the paired WebGL viewports and their corresponding readouts directly
// from a built site. No interpolation. ffmpeg packs the PNGs into WebP sheets.
const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const fs=require("node:fs/promises");
const {join}=require("node:path");
const {tmpdir}=require("node:os");
const ticks=(a,step,count,extra=[])=>[...Array.from({length:count},(_,i)=>a+i*step),...extra].sort((a,b)=>a-b);
const stories={
  insert:["lab/","#play:enabled","#compare .stage","#compare dd:first-of-type",ticks(752,32,40,[932,933]),2000],
  balance:["robots/balance/",'#state[data-state="match"]',"#twins .picture","#twins .height",ticks(-240,40,40,[862]),862],
  ankle:["robots/foothold/",'#state[data-state="ready"]',"#twins .picture","#twins .slide",ticks(0,16,38,[510,600]),510],
  wrist:["lab/wrist/?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1",
    '#state[data-state="ready"]',"#twins .picture","#twins .depth",ticks(1025,25,40,[1055]),2000],
  sun:["daylight/?room=1E","#designs canvas","#designs .viewport","#designs .area",ticks(100,2,49),144],
};
const width=448,height=294;
async function capture(browser,base,folder,name,check){
  const [route,ready,selector,metric,steps,poster]=stories[name];
  const page=await browser.newPage({viewport:{width:1440,height:1100},deviceScaleFactor:1});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const directory=await fs.mkdtemp(join(tmpdir(),"lab-webgl-"));
  try{
    const url=new URL(route,base);
    url.searchParams.set("lang","en");url.searchParams.set("theme","dark");
    await page.goto(url.href);
    await page.waitForSelector(ready,{timeout:60000});
    await page.evaluate(async({selector,width,height})=>{
      await document.fonts.ready;
      for(const [i,panel] of document.querySelectorAll(selector).entries()){
        panel.style.cssText="position:fixed;left:"+width*i+"px;top:0;z-index:10001;width:"+width+"px;height:"+height+"px;"+
          "margin:0;padding:0;border-radius:0;box-shadow:none;overflow:hidden;min-height:0;max-height:none;border:0";
        for(const child of panel.children){
          if(!child.matches("canvas,.viewport,.robot"))child.style.display="none";
          else if(!child.hidden)child.style.cssText+=";height:100%;width:100%;max-height:none;";
        }
      }
      window.dispatchEvent(new Event("resize"));
    },{selector,width,height});
    await page.waitForFunction(({selector,width,height})=>{
      const cells=[...document.querySelectorAll(selector+" canvas")].filter(c=>c.offsetHeight);
      return cells.length===2&&cells.every((canvas,i)=>{
        const r=canvas.getBoundingClientRect();
        return Math.abs(r.x-width*i)<1&&Math.abs(r.y)<1&&Math.abs(r.width-width)<1&&Math.abs(r.height-height)<1&&
          canvas.width>=width-1&&canvas.height>=height-1;
      });
    },{selector,width,height},{timeout:5000}).catch(async error=>{
      console.error(await page.locator(selector+" canvas").evaluateAll(list=>list.map(c=>{
        const {x,y,width,height}=c.getBoundingClientRect();return [x,y,width,height,c.width,c.height];
      })));throw error;
    });
    const frames=[];
    const index=steps.indexOf(poster);
    assert.ok(index>=0);
    for(const [i,step] of steps.entries()){
      if(check&&i!==index&&i!==0&&i!==steps.length-1)continue;
      const values=await page.locator(name==="sun"?"#time":"#scrub").evaluate(async(slider,{step,metric,name})=>{
        slider.value=String(step);
        if(+slider.value!==step)throw Error("Time clamped");
        slider.dispatchEvent(new Event("input",{bubbles:true}));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const display=[...document.querySelectorAll(metric)].map(el=>el.textContent);
        return name==="insert"?[display[0],display[3]]:display;
      },{step,metric,name});
      assert.equal(values.length,2);
      assert.ok(values.every(value=>Number.isFinite(parseFloat(value))));
      frames.push([step,...values]);
      if(check||i===index)console.log(name,step,values);
      await page.screenshot({clip:{x:0,y:0,width:2*width,height},path:join(directory,i+".png")});
    }
    assert.deepEqual(errors,[]);
    const out=join(folder,name);
    execFileSync("cwebp",["-quiet","-q","89","-m","6",join(directory,index+".png"),"-o",out+".webp"]);
    if(check)return;
    const rows=Math.ceil(steps.length/4);
    const sheet=join(directory,"sheet.png");
    execFileSync("ffmpeg",["-v","error","-y","-i",join(directory,"%d.png"),"-vf","tile=4x"+rows,
      "-frames:v","1",sheet]);
    execFileSync("cwebp",["-quiet","-q","81","-m","6",sheet,"-o",out+"-sheet.webp"]);
    await fs.writeFile(out+".json",JSON.stringify({route,index,frames},null,0)+"\n");
  }finally{await page.close();await fs.rm(directory,{recursive:true,force:true});}
}
async function run(){
  const [base,folder,...keys]=process.argv.slice(2);
  if(!base||!folder)throw new Error("Pass a local site URL and an output directory");
  await fs.mkdir(folder,{recursive:true});
  const browser=await launch();
  let failed=false;
  try{
    for(const name of Object.keys(stories)){
      if(keys.some(k=>Object.hasOwn(stories,k))&&!keys.includes(name))continue;
      try{await capture(browser,base,folder,name,keys.includes("--check"));}
      catch(error){console.error(name,error.message);failed=true;}
    }
  }finally{await browser.close();}
  if(failed)process.exitCode=1;
}
run().catch(error=>{console.error(error);process.exitCode=1;});
