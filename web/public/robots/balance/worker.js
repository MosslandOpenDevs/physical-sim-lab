import {simulate} from "./engine.js";

self.onmessage=async({data:{id,fixture,withGeometry}})=>{
  try{
    const {run,geometry}=await simulate(fixture,withGeometry);
    const buffers=[run.poses,...Object.values(run.series),...Object.values(geometry??{})]
      .filter(item=>ArrayBuffer.isView(item)).map(item=>item.buffer);
    self.postMessage({id,run,geometry},buffers);
  }catch(error){
    self.postMessage({id,error:error.message});
  }
};
