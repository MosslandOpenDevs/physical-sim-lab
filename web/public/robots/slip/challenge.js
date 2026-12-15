export const cases=[
  {id:"reference",title:"Reference strip",grip:.08,end:3.2,speed:1},
  {id:"slick",title:"Slick strip",grip:.06,end:3.2,speed:1},
  {id:"short",title:"Short strip",grip:.08,end:2.5,speed:1},
  {id:"fast",title:"Fast approach",grip:.08,end:3.2,speed:1.15},
];
export const baseline={name:"Fixed command",slow:1,scale:1,trigger:1.1};
export const reference={name:"Shorter steps",slow:.82,scale:.9,trigger:1.1};

export function validateEntry(entry) {
  if (!entry||Object.keys(entry).sort().join(",")!=="name,scale,slow,trigger"||
      typeof entry.name!=="string"||!entry.name.trim()||entry.name.trim().length>40||
      /[\u0000-\u001f\u007f]/u.test(entry.name)||
      !Number.isFinite(entry.slow)||entry.slow<.45||entry.slow>1||
      !Number.isFinite(entry.scale)||entry.scale<.65||entry.scale>1.15||
      !Number.isFinite(entry.trigger)||entry.trigger<.7||entry.trigger>1.5) {
    throw new Error("Supply a name, a speed ratio (0.45–1), a hip scale (0.65–1.15), and a trigger (0.70–1.50 m).");
  }
  return {...entry,name:entry.name.trim()};
}

export const assetName=course=>course.end===2.5?"g1-slip-short.mjb.gz":"g1-slip.mjb.gz";

export const lateFall={...reference,name:"After the exit",slow:.84};
export function trialSummary(course,{enter,exit,fallTime,unstable}){
  return {id:course.id,enter,exit,fallTime,transit:exit===null?null:Number((exit-enter).toFixed(2)),
    outcome:unstable?"Unstable":fallTime!==null?"Fall":exit===null?"Timeout":"Clear"};
}
export function postExitMs({exit,fallTime}){
  return exit===null||fallTime===null||fallTime<exit?null:Math.round(1000*(fallTime-exit));
}
