import {batch} from "./sweep.js";
self.onmessage=async({data:{begin,end}})=>{
  try{
    const result=await batch(begin,end,progress=>self.postMessage({progress}));
    self.postMessage({result},[result.raw,result.history]);
  }catch(error){self.postMessage({error:error.message});}
};
