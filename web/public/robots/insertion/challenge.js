export const protocol=Object.freeze({
  samples:120,duration:4,defaultOffset:0.15,approach:0.12,startJoint3:0.12,
});

export function validateEntry(entry) {
  if (!entry||Object.keys(entry).sort().join(",")!=="joint3,name,prep"||
      typeof entry.name!=="string"||!entry.name.trim()||entry.name.trim().length>40||
      /[\u0000-\u001f\u007f]/u.test(entry.name)||
      !Number.isFinite(entry.joint3)||Math.abs(entry.joint3)>1.56||
      !Number.isFinite(entry.prep)||entry.prep<0.1||entry.prep>0.6) {
    throw new Error("Enter a name, a joint angle from −1.56 to 1.56 rad, and a preparation fraction from 0.10 to 0.60.");
  }
  return {...entry,name:entry.name.trim()};
}

export const references=[
  {name:"Straight approach",joint3:protocol.startJoint3,prep:0.28},
  {name:"Elbow detour",joint3:1.08,prep:0.28},
];
