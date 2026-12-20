export const courses=[{id:"flat",type:"flat",level:0},
  ...Object.entries({slick:[.5,.25,.12,.08],ramp:[.06,.12,.18,.24],stairs:[.03,.06,.09,.12],dip:[.02,.04,.06,.08]})
    .flatMap(([type,levels])=>levels.map((level,i)=>({type,level,id:type+(i+1)})))];
export function profile({type,level}){
  const rise=type==="ramp"?level:0;
  const pitch=-Math.atan(rise/1.7);
  const mid=type==="stairs"?level:type==="dip"?-level:rise/2;
  const end=type==="stairs"?level*2:rise;
  // Top face runs exactly from x=1.5 to 3.2, including on the incline.
  return [
    {x:-5.25,z:-.04,length:13.5,pitch:0,mu:1},
    {x:2.35-.04*Math.sin(pitch),z:mid-.04*Math.cos(pitch),length:Math.hypot(1.7,rise),pitch,mu:type==="slick"?level:1},
    {x:9.1,z:end-.04,length:11.8,pitch:0,mu:1},
  ];
}
export function ground(course,x,y){
  if(Math.abs(y)>2.5||x< -12||x>15)return -.1;
  if(x<1.5)return 0;
  const {type,level}=course;
  if(type==="stairs")return x<3.2?level:2*level;
  if(type==="dip")return x<3.2?-level:0;
  if(type==="ramp")return level*Math.min(1,(x-1.5)/1.7);
  return 0;
}
export const fields=["clearance","tiltDeg","leftN","rightN","loadedSpeed","pelvisX","pelvisY","pelvisZ","torque","comZ"];
