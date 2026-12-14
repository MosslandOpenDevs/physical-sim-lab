// Run against a built site. The optional "quick" argument skips live replay
// checks. Full mode compares every preview measurement with a new simulation.
const {launch,mobile}=require("./check-browser.cjs");
const fs=require("node:fs/promises");
const path=require("node:path");
const assert=require("node:assert/strict");
const [base="http://127.0.0.1:8997/",folder,quick]=process.argv.slice(2);
const root=new URL("explore/",base);
const errors=[];
const real={
  insert:["#play:enabled","#compare dd"],
  balance:['#state[data-state="match"]',"#twins .height"],
  ankle:['#state[data-state="ready"]',"#twins .slide"],
  wrist:['#state[data-state="ready"]',"#twins .depth"],
  sun:["#designs canvas","#designs .area"],
};
async function screen(p,name){
  if(folder)await p.screenshot({path:path.join(folder,name+".png")});
}
function listen(page){
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400)errors.push([r.url(),r.status()]);});
}
async function layout(p){
  const issues=await p.evaluate(()=>{
    const bad=[...document.querySelectorAll(".side,.read,.heading,h1,#features button,article,.readings,#filters button,nav")]
      .filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+2).map(el=>[el.tagName,el.className,el.textContent.slice(0,25)]);
    if(document.documentElement.scrollWidth>innerWidth+1)bad.push("Page too wide");
    const box=selector=>document.querySelector(selector).getBoundingClientRect();
    if(box("#leftValue").right>=box("#measurement").left||box("#rightValue").left<=box("#measurement").right)bad.push("Overlapping values");
    if(box("#features").bottom>box("#catalog").top+1)bad.push("Cover and filters overlap");
    return bad;
  });
  assert.deepEqual(issues,[],p.url()+" · "+p.viewportSize().width);
}
const ready=p=>p.waitForSelector('#film[data-state=ready]');
async function position(p,time){
  await p.waitForFunction(value=>document.querySelector("#film").dataset.sample===String(value),time);
}
async function compare(p,key,frames,selection){
  const link=await p.locator("#open").getAttribute("href");
  const [ready,css]=real[key];
  const page=await p.context().newPage();
  listen(page);
  await page.goto(new URL(link,p.url()).href);
  await page.waitForSelector(ready,{timeout:60000});
  const slider=page.locator(key==="sun"?"#time":"#scrub");
  assert.equal(await slider.inputValue(),String(selection));
  const values=await slider.evaluate((node,{frames,css,key})=>frames.map(([step])=>{
    node.value=step;
    node.dispatchEvent(new Event("input",{bubbles:true}));
    const v=[...document.querySelectorAll(css)].map(el=>el.textContent);
    return [+node.value,v[0],v[key==="insert"?3:1]];
  }),{frames,css,key});
  for(const [i,row] of values.entries())assert.deepEqual(row,frames[i],key+" · sample "+i);
  if(key==="sun"){
    await page.selectOption("#room",{index:1});
    await slider.fill("128");
    const value=await page.inputValue("#room");
    await page.reload();await page.waitForSelector(ready);
    assert.equal(await slider.inputValue(),"128");
    assert.equal(await page.inputValue("#room"),value);
  }
  const source=new URL(await p.locator("#data").getAttribute("href"),root);
  await page.goto(source.href);
  if(key==="sun"){
    await page.waitForSelector("#loads canvas");
    assert.equal(await page.inputValue("#time"),String(selection));
  }else{
    await page.waitForSelector("#preview:not([hidden])",{timeout:60000});
    assert.equal(await page.innerText("#filename"),source.searchParams.get("file"));
    assert.equal(await page.innerText("#count"),{insert:"101",balance:"16",ankle:"4",wrist:"2"}[key]);
    for(const [setting,value] of source.searchParams){
      if(!["file","set"].includes(setting))assert.equal(await page.inputValue("#"+setting),value);
    }
  }
  console.log(key,frames.length,"measured frames, open at",selection);
  await page.close();
}
async function features(browser,stories,lang,theme,width,initial){
  const context=await browser.newContext({viewport:{width,height:width<=430?844:970},...mobile(width<=430)});
  const p=await context.newPage();
  listen(p);
  const find=selector=>p.locator(selector);
  let sheets=0;
  p.on("request",r=>{if(r.url().endsWith("-sheet.webp"))sheets++;});
  await p.goto(root.href+"?lang="+lang+"&theme="+theme+"&feature="+initial);
  await ready(p);
  await p.evaluate(async()=>{await document.fonts.ready;await document.querySelector("#poster").decode();});
  await layout(p);
  await screen(p,"explore-"+lang);
  assert.equal(sheets,0);
  const options=[...stories.values()];
  const requireText=lang==="ko"?/[가-힣]/:lang==="ja"?/[ぁ-んァ-ン一-龯]/:/[A-Za-z]+/;
  for(const story of options){
    const key=story.id;
    const {frames,index}=JSON.parse(await fs.readFile(path.join(__dirname,"public/explore/reels",key+".json")));
    const mark=story.mark;
    const button=find('#features [data-key="'+key+'"]');
    if(width<=430)await button.tap();else await button.click();
    await ready(p);
    assert.equal(await button.getAttribute("aria-pressed"),"true");
    assert.match(await find("h1").innerText(),requireText);
    assert.match(await find("#explain").innerText(),requireText);
    assert.equal(await find("#leftValue").innerText(),frames[index][1]);
    await layout(p);
    const data=new URL(await find("#data").getAttribute("href"),root);
    assert.equal(data.origin,root.origin);
    await find("#mark").click();
    await position(p,mark);
    await find("#seek").press("ArrowRight");
    const next=frames[frames.findIndex(row=>row[0]===mark)+1][0];
    await position(p,next);
    const exact=new URL(p.url());
    assert.equal(+exact.searchParams.get("sample"),next);
    await find("#seek").press("ArrowLeft");await position(p,mark);
    if(width===1440&&!quick){
      await compare(p,key,frames,mark);
      const checks=await find("#seek").evaluate((slider,frames)=>{
        const collect=id=>document.getElementById(id).textContent;
        return frames.map(([step])=>{
          slider.value=step;
          slider.dispatchEvent(new Event("input",{bubbles:true}));
          return [+document.querySelector("#film").dataset.sample,collect("leftValue"),collect("rightValue")];
        });
      },frames);
      assert.deepEqual(checks,frames);
    }
  }
  await find("#seek").press("Home");
  await position(p,100);
  await find("#run").click();
  await p.waitForFunction(()=>+document.querySelector("#film").dataset.sample>101);
  await find("#run").click();
  const paused=Number(await find("#film").getAttribute("data-sample"));
  assert.equal(await find("#run").getAttribute("data-playing"),"false");
  await p.reload();await ready(p);
  await position(p,paused);
  assert.equal(await find("#seek").inputValue(),String(paused));
  await find("#lab-theme").click();
  for(const l of ["ko","ja","en"]){
    await p.selectOption("#lab-language",l);await layout(p);
    assert.equal(await find("#seek").inputValue(),String(paused));
  }
  console.log(lang,width,"5 previews, playback, reload and language changes");
  await context.close();
}
async function bookmarks(browser){
  const p=await browser.newPage({viewport:{width:1440,height:970}});
  listen(p);
  const find=css=>p.locator(css);
  const values=()=>find("#cards article").evaluateAll(group=>group.map(card=>card.dataset.id));
  const pin=id=>find('[data-id="'+id+'"] .pin');
  const marks=["g1-foothold","fr3-wrist","g1-balance"];
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async url=>{window.copied=url;}}});
  });
  await p.goto(root.href+"?lang=ko&theme=light");
  await ready(p);
  for(const id of marks)await pin(id).click();
  await find("#saved").click();
  assert.deepEqual(await values(),marks);
  await p.reload();await ready(p);
  assert.deepEqual(await values(),marks);
  await find("#catalog").evaluate(node=>node.scrollIntoView());
  await screen(p,"explore-list-ko");
  await find("#copy").click();
  const link=new URL(await p.evaluate(()=>window.copied));
  assert.deepEqual([...link.searchParams.keys()],["list"]);
  assert.equal(link.hash,"#catalog");
  assert.equal(link.searchParams.get("list"),marks.join(","));
  await pin(marks[0]).click();
  assert.deepEqual(await values(),marks.slice(1));
  await p.goto(link.href);await ready(p);
  assert.deepEqual(await values(),marks);
  assert.equal(await find("#saved .count").textContent(),"2");
  assert.equal(await pin(marks[0]).getAttribute("aria-pressed"),"false");
  await find("#merge").click();
  assert.deepEqual(await values(),[...marks.slice(1),marks[0]]);
  await find("#saved").click();
  assert.equal((await values()).length,40);
  await p.keyboard.press("Tab");
  await find("#catalog").focus();await p.keyboard.press("/");
  assert.ok(await find("#catalog input").evaluate(node=>node===document.activeElement));
  for(const word of ["반도체 wafer","半導体 wafer","semiconductor"]){
    await find("#catalog input").fill(word);
    assert.deepEqual(await values(),["mjcf-wafer-transfer"]);
  }
  await find("#catalog input").fill("invalid-xyz");
  await find("#cards>button").click();
  assert.equal((await values()).length,40);
  await find("#filters button").last().click();
  assert.equal(await find("#cards dl").count(),4);
  await p.selectOption("#lab-language","ja");
  await find("#catalog").evaluate(node=>node.scrollIntoView());
  await screen(p,"explore-challenges-ja");
  await p.goto(root.href+"?feature=__proto__&sample=1e6&list=nonexistent,https://example.org/");
  await ready(p);
  assert.equal((await values()).length,40);
  await position(p,2000);
  await p.close();
  console.log("list order, sharing, filters, multilingual search and invalid IDs");
}
async function fallback(browser){
  const p=await browser.newPage({viewport:{width:360,height:790},...mobile(true)});
  p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(()=>{
    Object.defineProperty(window,"localStorage",{get(){throw new Error("Disabled");}});
    Object.defineProperty(navigator,"clipboard",{value:undefined});
  });
  await p.route("**/*-sheet.webp",r=>r.abort());
  await p.route("**/sun.json",r=>r.abort());
  await p.goto(root.href);
  await ready(p);await layout(p);
  await p.locator(".pin").first().click();await p.locator("#copy").click();
  assert.ok((await p.locator("#copied a").getAttribute("href")).includes("?list="));
  await p.locator("#mark").tap();
  await p.waitForSelector("#run:disabled");
  await position(p,2000);
  await p.locator('[data-key="sun"]').tap();
  await p.waitForSelector('#film[data-state="unavailable"]');
  assert.ok((await p.locator("#open").getAttribute("href")).includes("/daylight/"));
  assert.equal(await p.locator("#cards>article").count(),40);
  await p.close();
  console.log("blocked storage, missing clipboard and missing preview assets");
}
async function check(){
  if(folder)await fs.mkdir(folder,{recursive:true});
  const {stories}=await import("./public/explore/stories.js");
  const browser=await launch();
  try{
    for(const row of [["en","dark",1440,"insert"],["ko","light",390,"balance"],["ja","dark",768,"ankle"]]){
      await features(browser,stories,...row);
    }
    await bookmarks(browser);await fallback(browser);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
