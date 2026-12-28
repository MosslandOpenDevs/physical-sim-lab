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
  let place;
  const requireText=lang==="ko"?/[가-힣]/:lang==="ja"?/[ぁ-んァ-ン一-龯]/:/[A-Za-z]+/;
  for(const story of options){
    const key=story.id;
    const {frames,index}=JSON.parse(await fs.readFile(path.join(__dirname,"public/explore/reels",key+".json")));
    const mark=story.mark;
    const button=find('#features [data-key="'+key+'"]');
    if(width<=430)await button.tap();else await button.click();
    await ready(p);
    assert.equal(await button.getAttribute("aria-pressed"),"true");
    const tops=await p.evaluate(()=>["#film","#features","#picks"].map(id=>Math.round(document.querySelector(id).getBoundingClientRect().top+scrollY)));
    place??=tops;
    assert.deepEqual(tops,place,"A featured comparison moves the page · "+lang+" · "+key);
    assert.match(await find("h1").innerText(),requireText);
    assert.match(await find("#explain").innerText(),requireText);
    assert.equal(await find("#leftValue").innerText(),frames[index][1]);
    await layout(p);
    const data=new URL(await find("#data").getAttribute("href"),root);
    assert.equal(data.origin,root.origin);
    const gaps=frames.map(([,a,b])=>Math.round(Math.abs(parseFloat(a)-parseFloat(b))*1e6));
    const peak=frames[gaps.indexOf(Math.max(...gaps))][0];
    await find("#gapJump").click();
    await position(p,peak);
    assert.equal(await find("#gapJump").getAttribute("aria-pressed"),"true");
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
  assert.equal((await values()).length,45);
  await p.keyboard.press("Tab");
  await find("#catalog").focus();await p.keyboard.press("/");
  assert.ok(await find("#catalog input").evaluate(node=>node===document.activeElement));
  for(const word of ["반도체 wafer","半導体 wafer","semiconductor"]){
    await find("#catalog input").fill(word);
    assert.deepEqual(await values(),["mjcf-wafer-transfer"]);
  }
  await find("#catalog input").fill("invalid-xyz");
  await find("#cards>button").click();
  assert.equal((await values()).length,45);
  await find("#filters button").last().click();
  assert.equal(await find("#cards dl").count(),5);
  await p.selectOption("#lab-language","ja");
  await find("#catalog").evaluate(node=>node.scrollIntoView());
  await screen(p,"explore-challenges-ja");
  await p.goto(root.href+"?feature=__proto__&sample=1e6&list=nonexistent,https://example.org/");
  await ready(p);
  assert.equal((await values()).length,45);
  await position(p,2000);
  // A damaged link says so and keeps its address.
  assert.ok(await find("#note").isVisible()&&await find("#guide .acts").isHidden());
  assert.match(new URL(p.url()).searchParams.get("list"),/^nonexistent,/);
  await p.goto(root.href+"?lang=en&list=oscilator,g1-balance#catalog");
  await ready(p);
  assert.deepEqual(await values(),["g1-balance"]);
  assert.match(await find("#lost").innerText(),/^Some entries/);
  assert.equal(new URL(p.url()).searchParams.get("list"),"oscilator,g1-balance");
  await find("#back").click();
  assert.equal((await values()).length,45);
  assert.ok(!p.url().includes("list=")&&await find("#guide").isHidden());
  await p.close();
  console.log("list order, sharing, filters, multilingual search and invalid IDs");
}
// The catalog on a phone: folded groups, filters that keep the pressed control
// in place, and a return to the pressed row by Back and by the return link.
async function browse(browser){
  const top=(p,css)=>p.locator(css).first().evaluate(node=>Math.round(node.getBoundingClientRect().top));
  const near=(a,b,text)=>assert.ok(Math.abs(a-b)<=2,text+": "+a+" → "+b);
  for(const [lang,width,height] of [["ko",390,844],["en",390,844],["ja",320,640]]){
    const context=await browser.newContext({viewport:{width,height},...mobile(true)});
    const p=await context.newPage();
    listen(p);
    await p.goto(root.href+"?lang="+lang);await ready(p);
    const find=css=>p.locator(css);
    const full=await p.evaluate(()=>document.documentElement.scrollHeight);
    if(width===390)assert.ok(full<=4500,"Folded catalog is "+full+" px");
    assert.equal(await find("#picks article").count(),8);
    assert.equal(await find("#cards details").count(),7);
    assert.equal(await find("#cards details[open]").count(),0);
    assert.equal(await find("#cards article").count(),45);
    await screen(p,"explore-phone-"+lang);
    const steady=async(css,act,text)=>{
      const before=await top(p,css);
      await act();await p.waitForTimeout(80);
      near(before,await top(p,css),lang+" "+text);
    };
    const press=css=>()=>find(css).first().tap();
    // Open and close the last group from the end of the page.
    const last='#cards [data-group="basics"] summary';
    await find(last).scrollIntoViewIfNeeded();
    await steady(last,press(last),"open the last group");
    await p.evaluate(()=>scrollTo(0,1e6));
    await find(last).evaluate(node=>node.scrollIntoView({block:"start"}));
    await steady(last,press(last),"close the last group");
    // A filter with few results at the deepest position that still shows it.
    for(const [name,css] of [["Challenges",'#filters [data-key="Challenges"]'],["All",'#filters [data-key="All"]'],["Fundamentals",'#filters [data-key="Fundamentals"]']]){
      await find(css).evaluate(node=>node.scrollIntoView({block:"start"}));
      await steady(css,press(css),"filter "+name);
    }
    assert.equal(await find("#cards article").count(),4);
    await find('#filters [data-key="All"]').tap();
    const input="#catalog input";
    await find(input).evaluate(node=>node.scrollIntoView({block:"start"}));
    await steady(input,()=>find(input).fill("wafer"),"search");
    assert.equal(await find("#cards article").count(),1);
    assert.equal(await find("#cards details").count(),0);
    await steady(input,()=>find(input).fill(""),"clear search");
    // Two presses to a known experiment, a bookmark, then both ways back.
    const group='#cards [data-group="fr3"]',row=group+' [data-id="fr3-obstacle-reach"]';
    await find(group+" summary").tap();
    await find(row).evaluate(node=>node.scrollIntoView({block:"center"}));
    await steady(row,press(row+" .pin"),"bookmark");
    const at=await top(p,row);
    await find(row+">a").tap();await p.waitForURL("**/robots/reach/**");
    await p.goBack();await ready(p);await p.waitForTimeout(150);
    near(at,await top(p,row),lang+" Back returns to the row");
    await find(row+">a").tap();await p.waitForURL("**/robots/reach/**");
    await p.locator(".catalog-return").tap();await p.waitForURL("**/explore/**");await ready(p);await p.waitForTimeout(150);
    near(at,await top(p,row),lang+" return link goes to the row");
    assert.equal(await find("#cards details[open]").count(),1);
    assert.equal(await find("article[data-last]").getAttribute("data-id"),"fr3-obstacle-reach");
    // The return keeps a filter and a question card too.
    await find('#filters [data-key="Industry"]').tap();
    const entry='#cards [data-id="parcel-dock"]';
    await find(entry).evaluate(node=>node.scrollIntoView({block:"center"}));
    const spot=await top(p,entry);
    await find(entry+">a").first().tap();await p.waitForURL("**/parcel/**");
    await p.locator(".catalog-return").tap();await p.waitForURL("**/explore/**");await ready(p);await p.waitForTimeout(150);
    assert.equal(new URL(p.url()).searchParams.get("domain"),"Industry");
    near(spot,await top(p,entry),lang+" return to a filtered row");
    const card='#picks [data-id="oscillator"]';
    await find(card).evaluate(node=>node.scrollIntoView({block:"center"}));
    const seen=await top(p,card);
    await find(card+" a").tap();await p.waitForURL("**/oscillator.html**");
    await p.locator(".catalog-return").tap();await p.waitForURL("**/explore/**");await ready(p);await p.waitForTimeout(150);
    near(seen,await top(p,card),lang+" return to a question");
    // A visitor who came from another page starts at the head of the list.
    await find("footer a").nth(2).tap();await p.waitForURL("**/lab/data/**");
    await p.locator(".catalog-return").tap();await p.waitForURL("**/explore/**");await ready(p);await p.waitForTimeout(150);
    near(await top(p,"#catalog"),16,lang+" list after another page");
    for(const img of await find("#picks img,#cards img").all())
      assert.ok(await img.evaluate(async node=>{node.loading="eager";await node.decode();return node.naturalWidth;})>0);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    await context.close();
    console.log(lang,width,"folded catalog of",full,"px, steady presses, both returns");
  }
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
  await p.locator("#cards summary").first().click();
  await p.locator(".pin").first().click();await p.locator("#copy").click();
  assert.ok((await p.locator("#copied a").getAttribute("href")).includes("?list="));
  await p.locator("#mark").tap();
  await p.waitForSelector("#run:disabled");
  await position(p,2000);
  await p.locator('[data-key="sun"]').tap();
  await p.waitForSelector('#film[data-state="unavailable"]');
  assert.ok((await p.locator("#open").getAttribute("href")).includes("/daylight/"));
  assert.equal(await p.locator("#cards article").count(),45);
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
    await bookmarks(browser);await browse(browser);await fallback(browser);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
