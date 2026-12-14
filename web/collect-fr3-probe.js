import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {createProbe} from "./public/lab/probe/physics.js";
import {fittingFixtures} from "./public/lab/probe/protocol.js";

const url=name=>new URL("./public/lab/probe/data/"+name,import.meta.url);
const bytes=await readFile(new URL("./public/robots/assets/fr3-probe.mjb",import.meta.url));
const sha=data=>createHash("sha256").update(data).digest("hex");
const probe=await createProbe(bytes);
const fixtures=fittingFixtures();
const buffers=[],rows=[];
try{
  for(const f of fixtures){
    const hold=probe.run(f,{mode:"hold",observeOnly:true});
    const sweep=probe.run(f,{mode:"probe",observeOnly:true});
    assert.equal(hold.triggerTime,sweep.triggerTime);
    assert.deepEqual(hold.window[0],sweep.window[0]);
    const use=hold.triggerTime!==null;
    const row={...f,triggerTime:hold.triggerTime,windowIndex:use?buffers.length:null,
      labelX:use?-f.dxMm:null,labelY:use?-f.dyMm:null};
    if(use){
      assert.equal(hold.window.length,25);
      assert.equal(sweep.window.length,25);
      const data=Buffer.alloc(2*25*6*4);
      [...hold.window,...sweep.window].flat().forEach((number,i)=>{
        assert.ok(Number.isFinite(number));
        data.writeFloatLE(number,4*i);
      });
      buffers.push(data);
    }
    rows.push(row);
    if(rows.length%512===0)console.log(rows.length,"of",fixtures.length,"fixture pairs");
  }
}finally{probe.dispose();}
const csv=[Object.keys(rows[0]).join(","),...rows.map(r=>Object.values(r).join(",")),""].join("\n");
const binary=Buffer.concat(buffers);
const manifest={
  engine:"MuJoCo WASM 4.1.0",model:"fr3-probe.mjb",modelSha256:sha(bytes),
  stepSeconds:.002,triggerN:5,windowSeconds:.24,sampleSeconds:.01,
  layout:["windowIndex","motion","sample","channel"],shape:[buffers.length,2,25,6],
  encoding:"float32 little-endian",motion:["dwell","sweep"],
  channels:["Fx_N","Fy_N","Fz_N","Tx_Nmm","Ty_Nmm","Tz_Nmm"],
  rows:rows.length,selection:Object.fromEntries(["train","validation"].map(split=>{
    const group=rows.filter(r=>r.split===split);
    return [split,{fixtures:group.length,triggered:group.filter(r=>r.triggerTime!==null).length}];
  })),
  files:{"fixtures.csv":sha(csv),"windows.bin":sha(binary)},
};
await mkdir(url(""),{recursive:true});
await writeFile(url("fixtures.csv"),csv);
await writeFile(url("windows.bin"),binary);
await writeFile(url("observations.json"),JSON.stringify(manifest,null,2)+"\n");
console.log(manifest.selection);
