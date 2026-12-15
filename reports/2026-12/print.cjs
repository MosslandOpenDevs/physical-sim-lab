// Optional publication step. See README for the temporary Playwright install.
const {resolve,join} = require("node:path");
const {pathToFileURL} = require("node:url");
const {writeFileSync, readFileSync} = require("node:fs");
const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const {releaseName,site} = require("./edition.json");
const folder=resolve(process.argv[2]);
const preview=process.argv.includes("--preview");

// Embed the same static TrueType faces on every machine, including the CJK
// glyphs. Printing never fetches a font, even when the report is opened offline.
function typefaces(lang) {
  function face(name,family,subset,w) {
    const file=require.resolve(`@fontsource/${family}/files/${family}-${subset}-${w}-normal.woff2`);
    return `@font-face{font-family:${name};font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(file).toString("base64")}) format("woff2")}`;
  }
  const east=lang==="ko"?["noto-sans-kr","korean"]:["noto-sans-jp","japanese"];
  return [400,600,700,800].map(w=>face("ReportLatin","inter","latin",w)).join("")+
    [400,700].map(w=>face("ReportCJK",...east,w)).join("")+
    ".page, .page *{font-family:ReportLatin,ReportCJK,sans-serif!important}";
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  try{
    for (const lang of ["en","ko","ja"]) {
      const page=await browser.newPage({viewport:{width:1440,height:1100}});
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.on("request",r=>{ if (/^https?:/.test(r.url())) errors.push(r.url()); });
      await page.emulateMedia({media:"print"});
      const link=pathToFileURL(join(folder,releaseName+".html"));
      link.searchParams.set("lang",lang);link.searchParams.set("theme","light");
      await page.goto(link.href);
      assert.deepEqual(errors,[]);
      assert.equal(await page.getAttribute("html","lang"),lang);
      assert.equal(await page.locator(".page").count(),13);
      await page.addStyleTag({content:typefaces(lang)});
      await page.evaluate(async()=>{
        // Layout starts loading the newly registered fonts.
        document.body.getBoundingClientRect();
        await document.fonts.ready;
        await Promise.all([...document.images].map(img=>{img.loading="eager";return img.decode()}));
      });
      const layout=await page.evaluate(()=>[...document.querySelectorAll(".page")].map((sec,j)=>{
        const foot=sec.querySelector(".folio").getBoundingClientRect();
        const bottom=Math.max(...Array.from(sec.children).filter(e=>!e.matches(".folio") && e.offsetHeight).map(el=>el.getBoundingClientRect().bottom));
        return {page:j+1,gap:Math.round(foot.top-bottom),end:Math.round(sec.getBoundingClientRect().bottom-foot.bottom),
          x:sec.scrollWidth-sec.clientWidth,y:sec.scrollHeight-sec.clientHeight};
      }));
      const links=await page.locator(".page a").evaluateAll(nodes=>Array.from(new Set(nodes.map(a=>a.getAttribute("href")))));
      const external=links.filter(s=>!s.startsWith("#"));
      assert.ok(external.every(h=>h.startsWith("https://")));
      assert.ok(external.some(h=>h.startsWith(site+"explore/")));
      assert.deepEqual(errors,[]);
      console.log(lang,layout.map(row=>[row.page,row.gap,row.end,row.x,row.y].join("/")).join(" "));
      if (process.env.REPORT_AUDIT) writeFileSync(join(process.env.REPORT_AUDIT,lang+".json"),JSON.stringify({layout,links},null,2));
      if (!preview) assert.ok(layout.every(r=>r.end>=23 && r.gap>=5 && r.x<2 && r.y<2),"Print margins need attention");
      await page.pdf({path:join(folder,releaseName+"-"+lang+".pdf"),preferCSSPageSize:true,printBackground:true,tagged:true,outline:true});
      await page.close();
    }
  }finally{await browser.close()}
})().catch(error=>{ console.error(error);process.exitCode=1; });
