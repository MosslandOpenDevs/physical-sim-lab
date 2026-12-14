import {writeFileSync} from "node:fs";
import {asset} from "./fr3-probe-files.js";
import {groupResults,parseResults,keyOf} from "./public/lab/probe/results.js";
import {policies} from "./public/lab/probe/protocol.js";
import assert from "node:assert/strict";

const tables=["scores","dt-1000us","dt-500us","dt-250us"].map(name=>
  groupResults(parseResults(asset(name+".csv").toString())));
const output=new URL("../docs/fr3-probe-stability.svg",import.meta.url);
const colors=["#8ba1b4","#92c6ef","#71dfc7","#caaffd","#ffbb79","#aab2ce","#8ba1b4"];
const ink="#eef6fb",muted="#abbfce",panel="#152937";
const svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1190" height="805" viewBox="0 0 1190 805" role="img" aria-labelledby="title desc">',
  '<title id="title">FR3 holds at four integration steps</title>',
  '<desc id="desc">The same 1,734 test settings are used in each column. Dwell holds 1,032 times at 2 ms and 193 times at 1 ms. The maps below show exactly which X and Y offsets held in a selected slice.</desc>',
  '<rect width="1190" height="805" rx="16" fill="#09141d"/>',
  '<g font-family="system-ui,sans-serif" font-size="17" fill="'+ink+'">'];
function label(x,y,text,color=ink,size=17,weight=500,align="start"){
  svg.push('<text x="'+x+'" y="'+y+'" fill="'+color+'" font-weight="'+weight+'" font-size="'+size+
    '" text-anchor="'+align+'">'+text+'</text>');
}
function box(x,y,w,h,color,r=3){
  svg.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>');
}
label(34,42,"FR3  /  CONTACT PROBE",colors[2],15,750);
label(34,84,"How many insertions still hold?",ink,34,720);
label(34,118,"1,734 matched settings per controller and step. Sensor and command periods stay fixed at 2 ms.",muted);
label(34,166,"Controller",muted,16);
const widths=["2 ms","1 ms","0.5 ms","0.25 ms","Held at all four"];
const names=["Straight","Single sample","Dwell","Axial only","Lateral probe","Ridge fit","Known offset"];
const start=228;
for(const [i,text] of widths.entries())label(start+186*i+84,166,text,i===4?muted:ink,17,650,"middle");
for(const [row,name] of policies.entries()){
  const data=tables.map(t=>t.map(g=>g[name]));
  for(const table of data)assert.ok(table.every((r,i)=>keyOf(r)===keyOf(data[0][i])));
  const values=data.map(t=>t.filter(r=>r.held).length);
  values.push(data[0].filter((_,i)=>data.every(table=>table[i].held)).length);
  label(34,204+row*38,names[row],colors[row],18,640);
  for(const [col,n] of values.entries()){
    const x=start+col*186,y=183+row*38;
    box(x,y,168,28,panel);
    box(x,y+24,(168*n/1734).toFixed(2),4,colors[row],1);
    label(x+84,y+19,n.toLocaleString("en-US"),ink,16,630,"middle");
  }
}
box(34,470,1120,1,"#375066");
label(34,510,"Dwell at 0.50 mm clearance per side and 15 ms contact time constant",ink,22,700);
label(34,542,"Each square is one offset. X increases to the right and Y increases downward, from −4 to +4 mm.",muted,16);
for(const [i,table] of tables.entries()){
  const rows=table.map(g=>g.Dwell).filter(r=>r.clearanceMm===.5&&r.timeMs===15);
  assert.equal(rows.length,289);
  const x=40+i*288;
  label(x,578,widths[i],ink,19,650);
  label(x+213,578,rows.filter(r=>r.held).length+" / 289",colors[2],17,650,"end");
  for(const r of rows)box(x+11*(r.dxMm+4)*2,597+11*(r.dyMm+4)*2,9.5,9.5,r.held?colors[2]:"#354b5d",1);
}
svg.push("</g></svg>");
writeFileSync(output,svg.join("\n")+"\n");
