// Run against a built site. On a phone both runs and the control that changes
// them must be in sight together, and neither loading nor playback may move them.
const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const [base="http://127.0.0.1:8997/",folder]=process.argv.slice(2);
const pages={
  "robots/stairs/":"#time","robots/stairs-dynamics/":"#time","robots/cart/":"#time","robots/socket/":"#time",
  "robots/insertion/":"#timeline","robots/reach/":"#post","robots/g1/":null,
};
const errors=[];
const layout=page=>page.evaluate(()=>{
  const box=node=>{const r=node.getBoundingClientRect();return [r.left,r.top+scrollY,r.width,r.height].map(Math.round);};
  return {controls:box(document.querySelector(".trial>.experiment")),panels:[...document.querySelectorAll(".compare>.panel")].map(box),
    views:[...document.querySelectorAll(".compare .viewport")].map(box),after:box(document.querySelector(".trial+.view-note")),
    wide:document.documentElement.scrollWidth-innerWidth};
});
async function check(browser,route,width,height,lang,theme){
  const name=[route,width,lang].join(" "),phone=width<=730;
  const context=await browser.newContext({viewport:{width,height},...mobile(width<1000)});
  const page=await context.newPage();
  page.on("pageerror",e=>errors.push(name+" "+e.message));
  // Hold the model back to compare the page before and after it arrives.
  let release;const held=new Promise(done=>{release=done;});
  await page.route(/\.(mjb|mjb\.gz|wasm)$/,async r=>{await held;await r.continue();});
  await page.goto(base+route+"?lang="+lang+"&theme="+theme);
  const tops=await page.locator(".compare>.panel").evaluateAll(list=>list.map(node=>node.getBoundingClientRect().top));
  assert.equal(tops[1],tops[0],name+": the second run lies below the first");
  await page.waitForFunction(()=>document.querySelectorAll(".compare dt").length>5,null,{timeout:8000});
  const start=await layout(page);
  // What cannot be used yet looks so, and the note counts the download.
  assert.deepEqual(await page.locator(".trial>.experiment button").evaluateAll(list=>list.filter(n=>!n.disabled||getComputedStyle(n).opacity>.6).map(n=>n.id)),[],name+": looks ready while loading");
  assert.match(await page.locator("#status").textContent(),/\d+\.\d \/ \d+\.\d MB$/,name);
  release();
  const ready=route.endsWith("reach/")?"#reset:enabled":"#play:enabled";
  await page.waitForSelector(ready,{timeout:60000});
  await page.waitForTimeout(150);
  const loaded=await layout(page);
  assert.deepEqual(loaded,start,name+": loading moves the page");
  assert.ok(loaded.wide<=0,name+": too wide");
  if(width<1000)assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll(
    ".trial>.experiment :is(button,select,input),.controller :is(input,button),.panel :is(header a,td a,td button)")]
    .filter(n=>n.offsetHeight<40).map(n=>n.id||n.textContent)),[],name+": too small for a finger");
  const [a,b]=loaded.panels,[left,right]=loaded.views;
  assert.equal(a[1],b[1],name);assert.equal(a[3],b[3],name);assert.equal(left[1],right[1],name);assert.equal(left[3],right[3],name);
  assert.ok(a[0]+a[2]<=b[0],name+": panels overlap");
  if(folder)await page.screenshot({path:path.join(folder,name.replace(/[/ ]+/g,"-")+".png")});
  if(phone){
    // Scroll as far as the results reach. The controls stay above them.
    await page.evaluate(y=>scrollTo(0,y),loaded.controls[1]+12);
    const view=await page.evaluate(()=>{
      const box=css=>document.querySelector(css).getBoundingClientRect();
      const values=[...document.querySelectorAll(".compare dd")].map(n=>n.getBoundingClientRect().bottom);
      return {controls:box(".trial>.experiment"),view:box(".compare .viewport").bottom,first:values[0],inner:innerHeight,
        small:[...document.querySelectorAll(".trial>.experiment :is(button,select)")].filter(n=>n.offsetHeight<40).length};
    });
    assert.ok(view.controls.top>=0,name+": controls left the screen");
    assert.ok(view.first<=view.inner,name+": the first reading is below the screen");
    assert.equal(view.small,0,name+": small controls");
    if(folder)await page.screenshot({path:path.join(folder,name.replace(/[/ ]+/g,"-")+"-scrolled.png")});
  }
  const slider=pages[route];
  const compare=await layout(page);
  if(slider){
    for(const at of [.5,1]){
      await page.locator(slider).evaluate((node,at)=>{
        node.value=+node.min+at*(node.max-node.min);
        node.dispatchEvent(new Event("input",{bubbles:true}));
      },at);
      await page.waitForTimeout(400);
      const next=await layout(page);
      assert.deepEqual(next.views,compare.views,name+": a new time moves the views");
      assert.deepEqual(next.after,compare.after,name+": a new result moves the page");
    }
    if(folder)await page.screenshot({path:path.join(folder,name.replace(/[/ ]+/g,"-")+"-end.png")});
  }
  if(!route.endsWith("reach/")){
    await page.locator("#reset").click();
    await page.locator("#play").click();await page.waitForTimeout(500);
    const playing=await layout(page);
    assert.deepEqual(playing.controls[3],compare.controls[3],name+": Play changes the height of the controls");
    assert.deepEqual(playing.views,compare.views,name+": Play moves the views");
    await page.locator("#play").click();
  }
  await context.close();
}
// A lost download offers another try and does not blame the browser.
async function lost(browser,route){
  for(const file of ["mujoco.wasm","three.module.js"]){
    const name=route+" without "+file,context=await browser.newContext({viewport:{width:390,height:844},...mobile(true)});
    const page=await context.newPage();
    await page.route("**/"+file,r=>r.abort());
    await page.goto(base+route+"?lang=en");
    const again=page.locator("#status button");
    await again.waitFor({timeout:20000});
    assert.match(await page.locator("#status").textContent(),/^The simulation could not open\. Check your connection/,name);
    await page.unroute("**/"+file);
    await again.click();
    await page.waitForSelector(route.endsWith("reach/")?"#reset:enabled":"#play:enabled",{timeout:60000});
    await context.close();
  }
}
// A row of the results plays its pair in view, also the pair that is already open.
async function row(browser,route,text){
  const context=await browser.newContext({viewport:{width:390,height:844},...mobile(true)}),page=await context.newPage();
  await page.goto(base+route+"?lang=en");
  for(let turn=0;turn<2;turn++){
    await page.waitForSelector("#play:enabled",{timeout:60000});
    await page.locator("#sweep a",{hasText:text}).first().click();
    await page.waitForFunction(()=>document.querySelector("#play").textContent==="Pause both"&&parseFloat(document.querySelector("#clock").textContent)>0,null,{timeout:60000});
    const [top,bottom]=await page.evaluate(()=>[document.querySelector("#trial").getBoundingClientRect().top,document.querySelector(".compare .viewport").getBoundingClientRect().bottom]);
    assert.ok(top>-5&&bottom<844,route+": the chosen pair plays out of sight");
  }
  await page.reload();
  await page.waitForSelector("#play:enabled",{timeout:60000});
  assert.equal(await page.locator("#play").textContent(),"Play both",route+": a reload starts by itself");
  await context.close();
}
(async()=>{
  if(folder)await fs.mkdir(folder,{recursive:true});
  const browser=await launch();
  try{
    for(const route of Object.keys(pages)){
      for(const [width,height,lang,theme] of [[390,844,"ko","dark"],[320,640,"en","light"],[320,640,"ja","dark"],[390,844,"ja","light"],[820,1180,"ko","light"],[1440,900,"en","dark"]])
        await check(browser,route,width,height,lang,theme).then(()=>console.log(route,width,lang),
          e=>{errors.push(e.message.slice(0,400));console.error(route,width,lang,e.message.slice(0,400));});
    }
    for(const route of ["robots/socket/","robots/g1/","robots/insertion/","robots/reach/"])await lost(browser,route);
    await row(browser,"robots/socket/","+3 mm");
    await row(browser,"robots/stairs-dynamics/","45 mm");
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
