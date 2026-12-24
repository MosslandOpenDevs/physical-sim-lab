// The catalog is the first page a visitor opens. Give it only the texts it can show,
// so a slow line does not wait for the texts of all pages.
// Usage: node build-catalog-messages.js <site>
import {readdirSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {runInNewContext} from "node:vm";

export function catalogMessages(site) {
  const read=file=>readFileSync(join(site,file),"utf8");
  const context={window:{}};
  runInNewContext(read("ui/messages.js"),context);
  const sources=readdirSync(join(site,"explore"),{recursive:true}).filter(file=>/\.(js|html|json)$/.test(file)&&file!=="messages.js");
  const text=[...sources.map(file=>"explore/"+file),"ui/locale.js"].map(read).join("\n")
    .replaceAll("&amp;","&").replaceAll("\\\"","\"").replace(/\s+/g," ");
  return Object.fromEntries(Object.entries(context.window.MossMessages).filter(([key])=>text.includes(key)));
}

if(import.meta.url===pathToFileURL(process.argv[1]).href) {
  const site=process.argv[2];
  if(!site)throw new Error("Usage: node build-catalog-messages.js <site>");
  writeFileSync(join(site,"explore/messages.js"),"window.MossMessages="+JSON.stringify(catalogMessages(site))+";\n");
}
