import {mountReplay,seconds} from "../replay.js";
import {createCart,duration} from "./model.js";

await mountReplay({
  duration,
  load:()=>Promise.all([false,true].map(createCart)),
  labels:["Forward distance","Peak door contact force","Cargo drop time","Delivery time"],
  describe({distance,peak,dropped,finished},done){
    return {state:finished!==null?"Delivered":done?"Incomplete":peak>0?"Door contact":"In transit",
      values:[`${distance.toFixed(2)} m`,`${Math.round(peak)} N`,seconds(dropped),seconds(finished)]};
  },
  highlight:(viewer,{peak})=>viewer.highlight("door-",peak>0),
});
