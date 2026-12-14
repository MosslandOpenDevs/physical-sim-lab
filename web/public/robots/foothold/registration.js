import {scan,pitches,seeds,study,summary} from "./protocol.js";
import {predictor,features} from "./predict.js";
export const mmChoices=[-20,-10,0,10,20];
export const displacements=mmChoices.slice().reverse().flatMap(y=>mmChoices.map(x=>[x,y]));
export const coordinate=(dx,dy)=>displacements.findIndex(([x,y])=>x===dx&&y===dy);
export const rowIndex=(pitch,seed,dx,dy)=>
  (pitches.indexOf(pitch)*25+coordinate(dx,dy))*3+seeds.indexOf(seed);
export function shiftedScan(g,site,pitch,dx,dy){
  const r=site.yaw*Math.PI/180,co=Math.cos(r)/1000,si=Math.sin(r)/1000;
  const sample={...site,x:site.x+co*dx-si*dy,y:site.y+si*dx+co*dy};
  return scan(g,sample,pitch);
}
export function applyModel(name,sampling,weights){
  const predict=predictor(name,sampling,weights);
  return patch=>predict(features(name,patch));
}
export function checkScores(table,source){
  if(table.study!==study||table.reportSha256!==source||table.shape.join()!=="3,25,3,2588"||
    table.offsetsMm.join()!==displacements.join()||table.seeds.join()!==seeds.join()||
    table.pitches.join()!==pitches.join()||table.scores.length!==225||
    !table.scores.every((r,i)=>i===rowIndex(Number(r.controller.slice(5)),r.seed,r.xErrorMm,r.yErrorMm)))
    throw new Error("Unexpected displacement study");
}

// Save measured points and the complete raw network inputs. The shift is
// expressed in the local sole frame, even when the foot is rotated.
export function scanPair(data,v,detail,table,metadata,apply){
  const {pitch,seed,dx,dy}=v,name="Pitch"+pitch+"-"+seed;
  const entry=table.scores[rowIndex(pitch,seed,dx,dy)];
  const weight=metadata.weights[name].file;
  return {
    study,version:1,type:"sensor-offset",a:detail.pair[0].site,b:detail.pair[1].site,
    pitch,seed,dx,dy,network:name,stepUs:table.stepUs,controller:table.reference,
    scoreAcrossSites:entry,
    hashes:Object.fromEntries(["flags.bin","registration.json","sampling.json",weight].map(k=>[k,data.digest(k)])),
    units:{pitch:"mm",dx:"mm along sole X",dy:"mm along sole Y",points:"world XYZ in m",yaw:"deg",
      input:"325 heights in m, forward/lateral/vertical velocity in m/s, roll and pitch in rad"},
    samples:detail.positions.map((pos,i)=>{
      const shifted=shiftedScan(detail.g,pos,pitch,dx,dy);
      const aligned=detail.scans[i];
      const original=apply(aligned),estimate=apply(shifted);
      const archived=data.predictions[name][pos.index];
      if(!(Math.abs(original-archived)<.0001)||!(estimate>=0&&estimate<=1))throw new Error("Invalid estimate");
      return {site:pos.index,terrain:pos.terrain,yaw:pos.yaw,held:summary(data,2000,3,pos.index)[0],draws:48,
        aligned:{points:aligned.points,input:features(name,aligned),estimate:original,archived},
        shifted:{points:shifted.points,input:features(name,shifted),estimate}};
    }),
  };
}
