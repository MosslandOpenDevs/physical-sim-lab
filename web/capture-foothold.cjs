// Capture every fourth 2 ms physics state from each replay for the README.
const {launch}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");

async function capture(){
  const [site,folder,lang="en",theme="dark"]=process.argv.slice(2);
  if(!site||!folder)throw new Error("Pass a site root URL and a new directory for PNG frames");
  assert.ok(["en","ko","ja"].includes(lang)&&["dark","light"].includes(theme));
  const url=new URL("robots/foothold/",site);
  url.search=new URLSearchParams({lang,theme,ms:0});
  await fs.mkdir(folder);
  const browser=await launch();
  try{
    const page=await browser.newPage({viewport:{width:1370,height:1170}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(url.href);
    await page.waitForSelector("#stage[data-loaded=true]");
    await page.waitForSelector("#state[data-state=ready]");
    assert.equal(await page.locator(".robot:visible").count(),2);
    const clip=await page.evaluate(async()=>{
      await document.fonts.ready;
      const box=document.querySelector("#twins").getBoundingClientRect();
      return {x:Math.ceil(box.left),y:Math.ceil(box.top),width:2*Math.floor(box.width/2),height:2*Math.floor(box.height/2)};
    });
    const positions=[];
    for(let frame=0;frame<=75;frame++){
      const ms=frame*8;
      const values=await page.locator("#scrub").evaluate((node,ms)=>{
        node.value=ms;
        node.dispatchEvent(new Event("input",{bubbles:true}));
        const numbers=s=>[...document.querySelectorAll("#twins "+s)].map(t=>parseFloat(t.textContent));
        return {time:numbers(".time"),distance:numbers(".slide"),area:numbers(".area")};
      },ms);
      assert.deepEqual(values.time,[ms,ms]);
      positions.push(values);
      await page.screenshot({clip,style:"#quick{visibility:hidden}",path:path.join(folder,String(frame).padStart(3,"0")+".png")});
    }
    assert.equal(positions[0].distance[0],0);
    assert.ok(positions.at(-1).distance[0]>200&&positions.at(-1).area[0]===0);
    assert.ok(positions.at(-1).distance[1]<1&&positions.at(-1).area[1]>1);
    assert.deepEqual(errors,[]);
    console.log(lang,theme,clip,positions.at(-1));
    await fs.writeFile(path.join(folder,"measurements.json"),JSON.stringify(positions));
  }finally{await browser.close();}
}
capture().catch(e=>{console.error(e);process.exitCode=1;});
