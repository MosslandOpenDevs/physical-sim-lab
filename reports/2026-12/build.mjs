// Generate the same publication for GitHub Pages and a disconnected classroom.
// No browser dependency, network requests or system-specific paths at build time.
import {existsSync, mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {languages, contents, words} from "./copy.mjs";
import {render} from "./render.mjs";
import {attr, data, edition} from "./figures.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const top = resolve(here,"../..");
const read = name => readFileSync(join(here,name),"utf8");
const literal = data => JSON.stringify(data).replaceAll("<","\\u003c");
const {edition:issue,site,repository,tag,releaseName} = edition;
const release = repository + "/releases/download/" + tag + "/";
const live = site + "reports/" + issue + "/";
const localize = fn => Object.fromEntries(languages.map(l=>[l,fn(l)]));
const labels = localize(l=>({ ...words(l), contents:contents(l).map(([name])=>name), title:contents(l)[0][1] }));

function illustration(id) {
  const path = id.startsWith("reel-") ? join(top,"web/public/explore/reels",id.slice(5)+".webp") :
    existsSync(join(here,"assets",id+".webp")) ? join(here,"assets",id+".webp") : join(top,"docs/display",id+".webp");
  const bytes = readFileSync(path);
  // The source captures are lossy WebP stills. Reserve their exact size before
  // lazy loading so a jump to page 11 lands on the same section when offline.
  assert.equal(bytes.toString("ascii",8,16),"WEBPVP8 ",id);
  assert.equal(bytes.toString("hex",23,26),"9d012a",id);
  return {bytes, width:bytes.readUInt16LE(26)&0x3fff, height:bytes.readUInt16LE(28)&0x3fff};
}

export function buildReader(offline=false) {
  const images = new Map();
  function picture(id,alt) {
    if (!images.has(id)) images.set(id,illustration(id));
    const {width,height} = images.get(id);
    const src = offline ? `data-image="${id}"` : `src="assets/${id}.webp"`;
    const loading = id==="balance-862" ? 'fetchpriority="high"' : 'loading="lazy"';
    return `<img ${src} ${loading} width="${width}" height="${height}" alt="${attr(alt)}">`;
  }
  const markup = languages.map(lang=>`<template id="copy-${lang}">${render(lang,picture)}</template>`).join("\n");
  const embedded = offline ? Object.fromEntries([...images].map(([key,{bytes}])=>
    [key,"data:image/webp;base64,"+bytes.toString("base64")])) : null;
  const manifest = {site, live, release, releaseName, labels, poses:data.poses, rates:data.timing};
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${labels.en.title} | Mossland Physical Simulation Lab</title>
<meta name="description" content="An interactive study of contact, recovery and numerical sensitivity in FR3, G1 and Go2 simulations. Includes data, methods and links to paired 3D trials.">
<meta property="og:title" content="${labels.en.title} · Mossland Physical Simulation Lab">
<meta property="og:image" content="${live}assets/balance-862.webp">${offline?"":`
<link rel="canonical" href="${live}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Physical Simulation Lab">
<meta property="og:description" content="An interactive study of contact, recovery and numerical sensitivity in FR3, G1 and Go2 simulations. Includes data, methods and links to paired 3D trials.">
<meta property="og:url" content="${live}">
<meta name="twitter:card" content="summary_large_image">`}
<link rel="icon" href="data:,">
${languages.map(l=>`<link rel="alternate" hreflang="${l}" href="${live}?lang=${l}">`).join("\n")}
<script>${read("../../web/public/ui/boot.js")}</script>
<style>${read("report.css")}</style></head>
<body>
<nav class="nav" aria-label="Report navigation">
  <a class="brandname" id="reportHome" href="${site}reports/"><span aria-hidden="true">←</span> <span id="backLabel">Research reports</span></a>
  <div class="turn">
    <button id="prev" type="button" aria-label="Previous page">‹</button>
    <select id="chapters" aria-label="Choose a page"></select>
    <button id="next" type="button" aria-label="Next page">›</button>
    <output id="pageN">01 / 13</output>
  </div>
  <div class="reader-tools">
    <select id="lab-language" aria-label="Language"><option value="en" lang="en">English</option><option value="ko" lang="ko">한국어</option><option value="ja" lang="ja">日本語</option></select>
    <button id="lab-theme" type="button" aria-label="Switch theme">
      <svg viewBox="0 0 24 24" aria-hidden="true"><g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></g>
      <path class="moon" d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/></svg>
    </button>
    <button id="share" type="button" aria-label="Copy link">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12h8m-6-4H6a4 4 0 0 0 0 8h4m4-8h4a4 4 0 0 1 0 8h-4"/></svg>
    </button>
    <a id="pdf" href="${release+releaseName}-en.pdf">PDF <span aria-hidden="true">↓</span></a>
  </div>
  <div id="notice" role="status" hidden></div>
</nav>
<main id="sheets"></main>
<noscript>Open a PDF / PDF로 읽기 / PDFで読む　${languages.map((l,i)=>
    `<a href="${release+releaseName}-${l}.pdf">${["English","한국어","日本語"][i]}</a>`).join(" · ")}</noscript>
${markup}
<script id="manifest" type="application/json">${literal(manifest)}</script>
${offline?`<script id="artwork" type="application/json">${literal(embedded)}</script>`:""}
<script>${read("reader.js")}</script></body></html>\n`;
  return {html,images};
}

export function build(sitePath, exportPath) {
  const hub = join(sitePath,"reports");
  const out = join(hub,issue);
  mkdirSync(join(out,"assets"),{recursive:true});
  const {html,images} = buildReader();
  writeFileSync(join(out,"index.html"),html);
  images.set("balance-720",illustration("balance-720"));
  for (const [key,{bytes}] of images) writeFileSync(join(out,"assets",key+".webp"),bytes);
  const reel = JSON.parse(read("../../web/public/explore/reels/balance.json"));
  const frames = reel.frames.filter(([ms])=>[0,400,720,862].includes(ms));
  assert.equal(frames.length,4);
  const menu = {...edition,frames,contents:localize(contents)};
  writeFileSync(join(hub,"publication.js"),"export const publication = "+literal(menu)+";\n");
  if (exportPath) {
    mkdirSync(exportPath,{recursive:true});
    writeFileSync(join(exportPath,releaseName+".html"),buildReader(true).html);
  }
  console.log("Research report",issue,languages.join("/"),contents("en").length,"pages",images.size,"figures");
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error("Usage: node reports/2026-12/build.mjs SITE [EXPORT_DIR]");
  build(resolve(process.argv[2]),process.argv[3] && resolve(process.argv[3]));
}
