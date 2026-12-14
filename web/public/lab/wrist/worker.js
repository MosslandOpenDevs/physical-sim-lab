import {engine} from "./engine.js";

const simulation=engine();
self.onmessage=async({data})=>{
  try{
    const result=await simulation.run(data,(done,total)=>self.postMessage({done,total}));
    self.postMessage({result},result.poses?[result.poses.buffer]:[]);
  }catch(error){self.postMessage({error:error.message});}
};
