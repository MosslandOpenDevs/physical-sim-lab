import {engine} from "./engine.js";
const run=engine();
self.onmessage=async({data:request})=>{
  try{
    const result=await run(request,(done,total)=>self.postMessage({progress:done/total}));
    self.postMessage({result},result.poses?[result.poses.buffer]:[]);
  }catch(error){
    self.postMessage({error:error.message});
  }
};
