import {fetchAsset,mountReplay,reopen,replayLink,seconds} from "../replay.js";
import {createSocket,duration,offsets} from "./model.js";

const condition=document.querySelector("#condition");
const selection=Number(new URLSearchParams(location.search).get("offset")??5);
const offset=offsets.includes(selection)?selection:5;
const outcome=({seated,depth,contactTime})=>seated?"Seated":depth>=.024?"Outside tolerance":contactTime===null?"Not seated":"Jammed";
condition.value=String(offset);
condition.addEventListener("change",()=>reopen("?offset="+condition.value));
document.querySelector("#right-title").textContent=`+${offset} mm lateral offset`;

async function showSweep(){
  const status=document.querySelector("#sweep-status");
  try {
    const response=await fetch("./sweep.json");
    if(!response.ok) throw new Error("Unavailable");
    const rows=await response.json();
    for(const row of rows){
      const tr=document.querySelector("#sweep").insertRow();
      const link=document.createElement("a");replayLink(link,"?offset="+row.offset);link.textContent=`+${row.offset} mm`;
      tr.insertCell().append(link);
      for(const value of [outcome(row),`${(row.depth*1000).toFixed(2)} mm`,`${row.peak.toFixed(1)} N`]) tr.insertCell().textContent=value;
    }
    status.textContent="Select an offset to replay it next to the aligned run.";
  } catch {status.textContent="The sweep results are unavailable. You can replay any offset above.";}
}
showSweep();

await mountReplay({
  duration,track:false,
  async load() {
    const model=new Uint8Array(await fetchAsset("../assets/fr3-socket.mjb"));
    return Promise.all([0,offset].map(value=>createSocket(model,value)));
  },
  labels:["Insertion depth","Measured lateral error","Peak normal load","First loaded contact"],
  describe({depth,lateral,peak,contactTime,seated},done){
    return {state:seated?"Seated":done?outcome({depth,contactTime,seated}):contactTime===null?"Approach":"Wall contact",
      values:[`${(Math.max(0,depth)*1000).toFixed(2)} mm`,`${(lateral*1000).toFixed(2)} mm`,`${peak.toFixed(1)} N`,seconds(contactTime)]};
  },
  highlight:(viewer,{contactTime})=>viewer.highlight("socket-wall-",contactTime!==null),
});
