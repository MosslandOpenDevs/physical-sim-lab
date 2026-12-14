import {engine} from "./engine.js";

let ready;
self.onmessage=async({data:{id,request,timed}})=>{
  try{
    const simulate=await (ready??=engine(timed));
    const result=await simulate(request);
    self.postMessage({id,result},[result.poses.buffer]);
  }catch(error){
    self.postMessage({id,error:error.message});
  }
};
