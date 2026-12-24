import {asset} from "../g1/assets.js";
import {policySha256} from "../balance/protocol.js";
import {geometryFor} from "../balance/engine.js";
import {courses} from "./courses.js";
import {engine,digest} from "./terrain-engine.js";
const ready=Promise.all([asset("g1-slip.mjb.gz",digest),asset("policy.f32",policySha256)])
  .then(([bytes,weights])=>engine(new Uint8Array(bytes),weights));
self.onmessage=async({data:id})=>{
  try{
    const e=await ready;
    if(id==="geometry"){self.postMessage({geometry:geometryFor(e)});return;}
    const run=e.run(courses.find(c=>c.id===id),progress=>self.postMessage({progress}));
    self.postMessage({run},[run.poses,run.contact,...Object.values(run.series)].map(a=>a.buffer));
  }catch(error){self.postMessage({error:error.message});}
};
