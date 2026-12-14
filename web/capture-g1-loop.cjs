// Record real 2 ms simulation states at 20 ms intervals. See docs/g1-balance.md.
const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
async function capture(){
  const source=new URL("robots/balance/?lang=en&theme=dark",process.argv[2]||"http://127.0.0.1:8997/");
  const output=process.argv[3];
  if(!output)throw new Error("Pass a site root URL and a new directory for PNG frames");
  await fs.mkdir(output);
  const browser=await launch();
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1120}});
    await page.goto(source.href);
    await page.waitForSelector('#state[data-state="match"]',{timeout:60000});
    const clip=await page.evaluate(()=>{
      const a=document.querySelector("#twins").getBoundingClientRect();
      const b=document.querySelector("#history").getBoundingClientRect();
      return {x:Math.ceil(a.left),y:Math.ceil(a.top),width:Math.floor(a.width),height:Math.ceil(b.bottom-a.top+1)};
    });
    for(let frame=0;frame<=72;frame++){
      const ms=frame*20-280;
      const read=await page.locator("#scrub").evaluate((node,ms)=>{
        node.value=ms;
        node.dispatchEvent(new Event("input",{bubbles:true}));
        return [...document.querySelectorAll("#twins time")].map(t=>parseFloat(t.textContent));
      },ms);
      assert.deepEqual(read,[(2400+ms)/1000,(2450+ms)/1000]);
      await page.screenshot({clip,path:path.join(output,String(frame).padStart(3,"0")+".png")});
    }
  }finally{await browser.close();}
}
capture().catch(e=>{console.error(e);process.exitCode=1;});
