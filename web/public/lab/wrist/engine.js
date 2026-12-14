import {createProbe} from "../probe/physics.js";
import {copyGeometry} from "../pose.js";
import {network,wristTrial} from "./policy.js";
import {fixed,scoreRow,preview,all} from "./entry.js";
import {grid,study,file,methods} from "./protocol.js";
import {read} from "./resources.js";

// Each worker owns one MuJoCo data set. Only the selected trajectories keep poses.
export function engine(){
  let arm,geometry,models;
  const choices=new Map();
  async function prepare(info){
    if(arm)return;
    const bytes=await read("../../robots/assets/fr3-probe.mjb",info.model);
    arm=await createProbe(new Uint8Array(bytes),{substeps:8});
  }
  async function policy(info,{method,seed},command){
    if(!methods.includes(method))return fixed(command);
    const name=file(method,seed);
    if(choices.has(name))return choices.get(name);
    if(!models){
      models=JSON.parse(new TextDecoder().decode(await read("data/models.json",info.models)));
      if(models.study!==study||models.modelSha256!==info.model)throw new Error("Model mismatch");
    }
    const item=models.models[method].find(m=>m.seed===seed);
    if(!item||item.file!==name)throw new Error("Missing weights");
    const act=network(await read("data/"+name,item.sha256),method,models);
    choices.set(name,act);
    return act;
  }
  async function run(request,progress){
    const {info,player,index,command,restore}=request;
    if(request.score){
      await prepare(info);
      const rows=[],order=request.score==="preview"?preview:all;
      for(const i of order){
        const {row}=scoreRow(arm,request.scenario,i,request.commands[i]);
        rows.push(row);
        if(rows.length%4===0)await progress(rows.length,order.length);
      }
      return {rows};
    }
    const [action]=await Promise.all([policy(info,player,command),prepare(info)]);
    geometry??=copyGeometry(arm.mujoco,arm.model);
    const output=wristTrial(arm,grid[index],player.scenario,action,true,restore);
    const digest=methods.includes(player.method)?models.models[player.method].find(m=>m.seed===player.seed).sha256:null;
    return {...output,geometry,digest};
  }
  return {run,dispose(){arm?.dispose();arm=null;}};
}
