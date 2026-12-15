// Optional guide and download checks for a local build or the published class kit.
const {launch,mobile}=require("./check-browser.cjs");
const {join}=require("node:path");
const {createHash}=require("node:crypto");
const fs=require("node:fs/promises");
const assert=require("node:assert/strict");
const base=new URL("classroom/",process.argv[2]||"http://127.0.0.1:9038/");
const offline=process.argv.includes("--offline");
const dest=process.argv[3];
const local=["127.0.0.1","localhost","[::1]"].includes(base.hostname);
const languages=["en","ko","ja"];
const guide=code=>"guide"+(code==="en"?"":"."+code)+".html";
const errors=[];
const audit=local?require("axe-core"):null;
async function downloads(){
  const text=await fetch(new URL("SHA256SUMS",base));
  assert.ok(text.ok);
  const list=(await text.text()).trimEnd().split("\n");
  assert.equal(list.length,9);
  for(const line of list){
    const [digest,name]=line.split("  ");
    const result=await fetch(new URL(name,base));
    assert.ok(result.ok,name);
    const data=Buffer.from(await result.arrayBuffer());
    assert.equal(createHash("sha256").update(data).digest("hex"),digest,name);
    if(name.endsWith(".ipynb")){
      const book=JSON.parse(data);
      assert.equal(book.cells.length,20);
      assert.equal(book.cells.flatMap(c=>c.outputs||[]).length,0);
    }
  }
}
async function inspect(browser,width,code){
  const p=await browser.newPage({viewport:{width,height:width<600?915:1000},...mobile(width<600)});
  p.on("pageerror",e=>errors.push(e.message));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.url());});
  const get=s=>p.locator(s);
  await p.goto(new URL(guide(code)+"?theme=dark",base).href);
  assert.equal(await p.getAttribute("html","lang"),code);
  await get("header img").evaluate(el=>el.decode());
  assert.equal(await p.isVisible("#answers"),false);
  const book=await get('a[href$=".ipynb"]').getAttribute("href");
  assert.equal(book,"go2"+(code==="en"?"":"."+code)+".ipynb");
  assert.equal(await get('a[href$=".zip"]').count(),offline?0:1);
  await p.click("#solutions");
  assert.equal(await p.isVisible("#answers"),true);
  assert.match(await get("#answers").textContent(),/1,742 ms/);
  assert.match(await get("#answers").textContent(),/0\.993661/);
  const scores=await get("#answers table").nth(1).locator("tbody tr").evaluateAll(rows=>
    rows.map(r=>[r.cells[1].innerText,r.cells[2].innerText]));
  assert.deepEqual(scores,[["752","754"],["413","405"],["696","696"],["680 ms","690 ms"]]);
  if(audit)await p.addScriptTag({content:audit.source});
  for(const theme of ["dark","light"]){
    if(theme==="light")await p.click("#lab-theme");
    assert.equal(await p.getAttribute("html","data-theme"),theme);
    await p.evaluate(()=>document.fonts.ready);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),code+" "+width);
    if(audit){
      const issues=await p.evaluate(async()=>{
        const details=await window.axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]},
          resultTypes:["violations"]});
        return details.violations.map(v=>[v.id,v.nodes.slice(0,2).map(n=>n.target)]);
      });
      if(issues.length)errors.push([width,theme,code,issues]);
    }
    if(dest&&width===1440&&theme==="dark"){
      await p.evaluate(()=>scrollTo(0,0));
      await p.screenshot({path:join(dest,"guide-"+code+".png"),fullPage:true});
    }
  }
  if(width===1440){
    if(dest&&(!process.env.LAB_BROWSER||process.env.LAB_BROWSER==="chromium")){
      await p.click("#solutions");
      await p.pdf({path:join(dest,"guide-"+code+".pdf"),preferCSSPageSize:true,printBackground:true});
      await p.click("#solutions");
    }
    const target=languages[(languages.indexOf(code)+1)%3];
    await p.selectOption("#lab-language",target);
    await p.waitForURL(url=>url.pathname.endsWith("/"+guide(target)));
    assert.equal(await p.getAttribute("html","lang"),target);
    assert.equal(await p.getAttribute("html","data-theme"),"light");
    assert.equal(await p.isVisible("#answers"),true);
    const url=new URL(await get("#answers .actions .primary").getAttribute("href"));
    assert.equal(url.hash,"#compare");
    assert.equal(url.searchParams.get("lang"),target);
  }
  await p.close();
}
(async()=>{
  if(dest)await fs.mkdir(dest,{recursive:true});
  if(!offline)await downloads();
  const b=await launch();
  try{
    for(const width of [320,390,768,1440]){
      for(const code of languages)await inspect(b,width,code);
    }
  }finally{await b.close();}
  assert.deepEqual(errors,[]);
  console.log("PASS · guide, 24 layouts, control links, values, switches",local?"and axe":"",offline?"offline":"and 9 hashes");
})().catch(e=>{console.error(e);process.exitCode=1;});
