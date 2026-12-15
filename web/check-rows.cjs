// Check each featured source link in a real browser. Downloads stay on disk.
const {launch,mobile,waitForDemo}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {createHash}=require("node:crypto");
const base=process.argv[2]||"http://127.0.0.1:8997/";
const root=base+"lab/data/",folder=process.argv[3];
const hosted="https://mosslandopendevs.github.io/physical-sim-lab/";
const sha256=b=>createHash("sha256").update(b).digest("hex");

function checkLink(actual,expected,lang,theme){
  assert.ok(actual.startsWith(base));
  const url=new URL(actual);
  assert.equal(url.searchParams.get("lang"),lang);
  assert.equal(url.searchParams.get("theme"),theme);
  url.searchParams.delete("lang");url.searchParams.delete("theme");
  assert.equal(url.href.replace(base,hosted),expected);
}
async function checkSet(browser,examples,slot,width,lang,theme){
  const p=await browser.newPage({viewport:{width,height:width<=390?925:1024},...mobile(width<=390)});
  const get=s=>p.locator(s);
  const errors=[];
  p.on("pageerror",e=>errors.push(String(e)));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.status()+" "+r.url());});
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>window.shared=text}});
  });
  p.setDefaultTimeout(45000);
  async function fit(){
    const [diff,l,t]=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,
      document.documentElement.lang,document.documentElement.dataset.theme]);
    assert.ok(diff<2,"Viewport overflow: "+diff);
    assert.equal(l,lang);assert.equal(t,theme);
  }
  const shot=async name=>{
    if(folder)await p.screenshot({path:path.join(folder,"rows-"+name+"-"+lang+".png")});
  };
  for(const key of new Set(examples.map(x=>x.collection))){
    const rows=examples.filter(x=>x.collection===key);
    assert.equal(rows.length,3);
    const record=rows[slot];
    const part=key+"#"+record.dataRow;
    console.log("Checking",width,part);
    await p.goto(root+"?set="+key+"&lang="+lang+"&theme="+theme);
    await get("#samples a").nth(2).waitFor();
    await fit();
    const samples=await get("#samples a").evaluateAll(nodes=>nodes.map(a=>a.href));
    assert.equal(samples.length,3);
    samples.forEach((url,i)=>checkLink(url,rows[i].library,lang,theme));
    if(key==="landing"||key==="shapes")await shot(key);
    await get("#samples a").nth(slot).click();
    await get("#receipt:enabled").waitFor();
    await fit();
    assert.equal(await get("#rows .pinned").getAttribute("data-number"),String(record.dataRow));
    assert.equal(await get("#number").inputValue(),String(record.dataRow));
    assert.equal(await get("#row-hash").textContent(),record.lineSha256);
    assert.equal(await get("#row-file-hash").textContent(),record.tableSha256);
    assert.deepEqual(await get("#raw-fields dt").allTextContents(),record.columns);
    const line=await get("#source-text").textContent();
    assert.deepEqual(line.split(","),record.values);
    assert.equal(sha256(line),record.lineSha256);
    await get("#copy-row").click();
    checkLink(await p.evaluate(()=>window.shared),record.library,lang,theme);
    const [download]=await Promise.all([p.waitForEvent("download"),get("#receipt").click()]);
    const proof=JSON.parse(await fs.readFile(await download.path(),"utf8"));
    assert.deepEqual(proof,record);
    if(folder)await download.saveAs(path.join(folder,download.suggestedFilename()));
    checkLink(await get("#row-play").evaluate(a=>a.href),record.replay,lang,theme);
    if(record.command)checkLink(await get("#row-origin").evaluate(a=>a.href),record.command,lang,theme);
    else assert.ok(await get("#row-origin").isHidden());
    if(key==="landing"||key==="shapes"){
      await p.evaluate(()=>document.getElementById("viewer").scrollIntoView());
      await shot(key+"-record");
      await get("#record-details summary").click();
      await fit();
    }
    if(key==="landing"){
      await get("#rows .pinned .match").click();
      assert.equal(await get("#count").innerText(),"18");
      await get("#undo-match").click();
      await get("#number").fill(String(record.dataRow));
      await get("#number").press("Enter");
      await get("#receipt:enabled").waitFor();
    }
    await get("#row-play").click();
    assert.ok(record.replay.startsWith(hosted));
    await waitForDemo(p,record.replay.slice(hosted.length));
    await fit();
    if(key==="landing"){
      checkLink(await get("#source").evaluate(a=>a.href),record.library,lang,theme);
      assert.equal(await get("#scrub").inputValue(),new URL(record.replay).searchParams.get("ms"));
      await get("#source").click();
      await get("#receipt:enabled").waitFor();
      assert.equal(await get("#row-hash").textContent(),record.lineSha256);
    }
    if(key==="shapes"){
      assert.equal(await get("#a").inputValue(),"straight-both");
      if(slot===0)assert.equal(await get("#fast-clock").innerText(),"3.99825 s");
      await p.goto(record.library.replace(hosted,base));
      await get("#receipt:enabled").waitFor();
      await get("#row-origin").click();
      await get("#receipt:enabled").waitFor();
      const command=new URL(record.command).searchParams;
      assert.equal(command.get("row"),String(record.dataRow-108*slot));
      assert.equal(await get("#record-id").textContent(),command.get("file")+"  /  #"+command.get("row"));
      assert.ok(await get("#row-origin").isHidden());
    }
    assert.deepEqual(errors,[],part+" browser errors");
  }
  await p.close();
  console.log("OK",width,lang,theme,"10 references, CSV hashes, row selection and 3D");
}
async function invalid(browser){
  const page=await browser.newPage({viewport:{width:320,height:844},...mobile(true)});
  const item=root+"?set=shapes&file=data/sampling.csv&row=";
  await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:undefined}));
  await page.goto(item+"0#record");
  await page.locator("#preview:not([hidden])").waitFor();
  assert.ok(await page.locator("#record").isHidden());
  assert.match(await page.innerText("#row-note"),/Invalid row/);
  await page.fill("#number","11");await page.press("#number","Enter");
  await page.waitForSelector("#receipt:enabled");
  await page.click("#copy-row");
  assert.match(await page.innerText("#row-note"),/address bar/);
  await page.click("#unpin");
  assert.ok(await page.locator("#record").isHidden());
  assert.ok(await page.locator("#number").evaluate(el=>document.activeElement===el));
  assert.equal(new URL(page.url()).searchParams.has("row"),false);
  await page.route("**/data/references.csv",route=>route.fulfill({status:200,body:"incomplete"}));
  await page.goto(item+"11#record");
  await page.locator("#load").filter({hasText:/Could not load/}).waitFor();
  assert.ok(await page.locator("#receipt").isDisabled());
  assert.ok(await page.locator("#record").isHidden());
  await page.route("**/catalog.json",route=>route.fulfill({status:200,body:"{}"}));
  await page.goto(root+"?set=landing&file=margins/native.csv&row=1190#record");
  await page.waitForSelector("#receipt:enabled");
  assert.ok(await page.locator("#example").isHidden());
  await page.close();
  console.log("OK invalid row, missing clipboard, focus recovery, truncated parent, catalog fallback");
}
(async()=>{
  if(folder)await fs.mkdir(folder,{recursive:true});
  const browser=await launch();
  try{
    const context=await browser.newContext();
    const {examples}=await (await context.request.get(root+"examples.json")).json();
    await context.close();
    assert.equal(examples.length,30);
    for(const params of [[0,1440,"en","dark"],[1,390,"ko","light"],[2,768,"ja","dark"]])
      await checkSet(browser,examples,...params);
    await invalid(browser);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
