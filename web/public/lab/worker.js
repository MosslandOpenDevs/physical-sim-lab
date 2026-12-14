import {simulate} from "./simulate.js";

let bytes;
self.onmessage=async({data})=>{
  if(data.bytes)bytes=data.bytes;
  const {id,selection,weights}=data;
  try{
    const result=await simulate(bytes,selection,weights);
    self.postMessage({id,result},[result.poses.buffer]);
  }catch(error){
    self.postMessage({id,error:error.stack||error.message});
  }
};
