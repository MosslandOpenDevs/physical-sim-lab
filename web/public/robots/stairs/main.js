import {fetchAsset,mountReplay,seconds} from "../replay.js";
import {createStairs,duration} from "./model.js";

await mountReplay({
  duration,
  async load(){
    const model=new Uint8Array(await fetchAsset("../assets/go2-stairs.mjb"));
    return Promise.all([false,true].map(adaptive=>createStairs(model,adaptive)));
  },
  labels:["Steps cleared by all feet","Riser contact events","Top riser cleared"],
  describe({passed,hits,finished,contacts},done){
    return {state:contacts?"Riser overlap":finished!==null?"On upper landing":done?"Incomplete":"Climbing",
      values:[`${passed} / 3`,String(hits),seconds(finished)]};
  },
  highlight:(viewer,{contacts})=>viewer.highlight("stair-",contacts>0),
});
