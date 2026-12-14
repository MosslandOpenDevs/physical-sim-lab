import {run} from "./simulate.js";

self.onmessage=async({data:{id,spec,rigs}})=>{
  try{self.postMessage({id,results:await run(spec,rigs)});}
  catch(error){self.postMessage({id,error:error.message});}
};
