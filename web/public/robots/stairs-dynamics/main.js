import {fetchAsset,mountReplay,reopen,replayLink,seconds} from "../replay.js";
import {courses,createDynamicStairs,duration} from "./model.js";

const height=document.querySelector("#condition");
const selection=new URLSearchParams(location.search).get("height");
const key=Object.hasOwn(courses,selection)?selection:"medium";
height.value=key;
height.addEventListener("change",()=>reopen("?height="+height.value));
const {file,rise}=courses[key];

async function showSweep(){
  const status=document.querySelector("#sweep-status");
  try {
    const response=await fetch("./sweep.json");
    if(!response.ok) throw new Error("Unavailable");
    const rows=await response.json();
    for(const row of rows){
      const tr=document.querySelector("#sweep").insertRow();
      const link=document.createElement("a");replayLink(link,"?height="+row.id);link.textContent=`${row.rise*1000} mm`;
      tr.insertCell().append(link);
      for(const run of row.results){
        tr.insertCell().textContent=run.finish===null?(run.fall===null?"Incomplete":`Fall at ${seconds(run.fall)}`):seconds(run.finish);
        tr.insertCell().textContent=`${run.slip.toFixed(2)} m`;
      }
    }
    status.textContent="Select a height to replay both patterns. One deterministic run per height and controller.";
  } catch {status.textContent="The sweep results are unavailable. You can replay any height above.";}
}
showSweep();

await mountReplay({
  duration,
  async load(){
    const model=new Uint8Array(await fetchAsset(`../assets/${file}.mjb`));
    return Promise.all([false,true].map(adaptive=>createDynamicStairs(model,adaptive,rise)));
  },
  labels:["Forward travel","Steps cleared","Planted-foot slip","Feet in contact","Fall time","Finish time"],
  describe({distance,passed,slip,support,fall,finish},done){
    return {state:fall!==null?"Fell":finish!==null?"Completed":done?"Incomplete":"Climbing",
      values:[`${distance.toFixed(2)} m`,`${passed} / 3`,`${slip.toFixed(2)} m`,String(support),seconds(fall),seconds(finish)]};
  },
});
