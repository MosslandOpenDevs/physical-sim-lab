import {comparison} from "./trace.js";
let bytes;
self.onmessage=async({data})=>{
  try{
    bytes??=data.bytes;
    const result=await comparison(bytes,data.setting);
    const arrays=result.pair.flatMap(({trace:t})=>[t.qpos,t.gap,t.feet,t.stable].map(a=>a.buffer));
    self.postMessage({token:data.token,result},arrays);
  }catch{
    self.postMessage({token:data.token,error:true});
  }
};
