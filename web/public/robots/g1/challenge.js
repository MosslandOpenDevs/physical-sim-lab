export const protocol=Object.freeze({
  version:1, command:1.0, duration:8, step:0.002, controlSteps:10, warmup:1,
  fallHeight:0.50, scoreDecimals:6,
});

export const joints=Object.freeze(["Hip pitch","Hip roll","Hip yaw","Knee","Ankle pitch","Ankle roll"]);

export function validateEntry(entry) {
  if (!entry || typeof entry!=="object" || Array.isArray(entry) ||
      Object.keys(entry).sort().join(",")!=="name,offset,scale" ||
      typeof entry.name!=="string" || !entry.name.trim() || entry.name.trim().length>40 ||
      /[\u0000-\u001f\u007f]/u.test(entry.name)) {
    throw new Error("Provide a name of 1–40 characters and the scale and offset arrays.");
  }
  const values=(key,min,max)=>{
    const array=entry[key];
    if (!Array.isArray(array) || array.length!==joints.length ||
        array.some(value=>!Number.isFinite(value)||value<min||value>max)) {
      throw new Error(`${key} must contain six numbers between ${min} and ${max}.`);
    }
    return array.slice();
  };
  return {name:entry.name.trim(),scale:values("scale",0,1.5),offset:values("offset",-0.15,0.15)};
}

export const references=[
  {name:"Unitree policy",scale:Array(6).fill(1),offset:Array(6).fill(0)},
  {name:"Reduced stride",scale:[0.8,1,1,1,1,1],offset:Array(6).fill(0)},
  {name:"Neutral joint hold",scale:Array(6).fill(0),offset:Array(6).fill(0)},
];
