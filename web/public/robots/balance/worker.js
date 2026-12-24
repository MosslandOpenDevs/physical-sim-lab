import {simulate} from "./engine.js";

self.onmessage=async({data:{id,fixture,diagnostics,withGeometry}})=>{
  try{
    const {run,geometry}=await simulate(fixture,withGeometry,diagnostics,
      progress=>self.postMessage({id,progress}));
    const buffers=[run.poses,...Object.values(run.series),...Object.values(geometry??{})]
      .filter(item=>ArrayBuffer.isView(item)).map(item=>item.buffer);
    self.postMessage({id,run,geometry},buffers);
  }catch(error){
    self.postMessage({id,error:error.message});
  }
};
