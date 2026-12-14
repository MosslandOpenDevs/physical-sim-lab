import {modelFile,study,flag,modes,summary,offset,key,rigIndex,outcomes} from "./protocol.js";
import {query,settings} from "./state.js";

export function record(data,v,runs){
  const method=key(v.method,v.seed);
  return {
    version:1,study,engine:data.spec.engine+" WASM",sourceSha256:data.spec.sourceSha256,
    reportSha256:data.digest("report.json"),initialSha256:data.layout["initial.bin"].sha256,
    nativeFlagsSha256:data.layout["flags.bin"].sha256,predictionsSha256:data.report.predictionsSha256,
    query:query(v).toString(),selectedMs:v.ms,drawIndex:v.d,
    draw:Object.fromEntries(["massKg","friction","pushToWeight","directionRad"]
      .map((key,j)=>[key,data.spec.draws[v.d][j]])),
    units:{time:"s",position:"m, world XYZ",velocity:"m/s",angle:"rad",force:"N",area:"m²",torque:"N m",
      launch:"position, WXYZ quaternion, velocity",body:"load, pitch link, roll link",quat:"WXYZ",
      points:"world XYZ contacts",code:outcomes,estimate:"probability of support at 2 ms, ankle PD + upright"},
    entries:settings(v).map((c,i)=>{
      const position=data.positions[c.site],g=data.terrains[position.terrain],file=modelFile(g,c.k);
      const modelSha256=g.files[file],scan=offset(data,c.site,v.pitch);
      return {side:i?"B":"A",position,modelSha256,controller:modes[c.k],stepUs:c.us,
        nativeIndex:rigIndex(c.us,c.k,c.site,v.d),nativeFlags:flag(data,c.us,c.k,c.site,v.d),
        allDraws:summary(data,c.us,c.k,c.site),
        scanSpacingMm:v.pitch,scan:scan.points,predictor:method,estimate:data.predictions[method][c.site],
        ...runs[i]};
    }),
  };
}
const headings=[
  "side","site","terrain","yawDeg","xM","yM","controller","stepUs","draw","massKg","friction","pushToWeight",
  "directionRad","frame","timeS","centerXM","centerYM","centerZM","loadXM","loadYM","loadZM",
  "rollRad","pitchRad","tiltRad","anklePitchRad","ankleRollRad","limitReached","pitchNm","rollNm",
  "pushXN","pushYN","torqueXNm","torqueYNm","contacts","triangleM2","travelM","maxTravelM","normalN",
];
export function traceCSV(saved){
  const lines=[headings.join(",")];
  const {massKg,friction,pushToWeight,directionRad}=saved.draw;
  for(const {side,position,controller,stepUs,trace} of saved.entries){
    const {index,terrain,yaw,x,y}=position;
    for(const [i,f] of trace.entries()){
      const row=[side,index,terrain,yaw,x,y,controller,stepUs,saved.drawIndex,massKg,friction,pushToWeight,directionRad,
        i,f.time,...f.center,...f.load,f.roll,f.pitch,f.tilt,f.anklePitch,f.ankleRoll,f.limit,
        ...f.command,...f.force,...f.torque,f.points.length,f.area,f.endSlideM,f.slideM,f.normalN];
      if(row.length!==headings.length)throw new Error("Unexpected trace");
      lines.push(row.join(","));
    }
  }
  return lines.join("\n")+"\n";
}
export function download(name,content,type){
  const node=document.createElement("a");
  const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));
  node.download=name;node.href=url;node.click();
  setTimeout(()=>URL.revokeObjectURL(url),8000);
}
