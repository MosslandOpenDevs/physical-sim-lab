import {verifyDrops} from "./audit.js";

self.onmessage=async({data})=>{
  try{
    const result=await verifyDrops(data,progress=>self.postMessage({progress}));
    self.postMessage({result});
  }catch(error){self.postMessage({error:error.message});}
};
