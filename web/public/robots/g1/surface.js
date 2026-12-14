// Display surfaces from the same 12-DOF description as the walking policy.
// Source and derived meshes carry the notice in UNITREE-LICENSE.txt.
import * as THREE from "three";
import {asset} from "./assets.js";

let pending;
export function loadSurface(){
  return pending??=load().catch(error=>{pending=null;throw error;});
}
async function load(){
  const layout=await (await fetch(new URL("./surface.json",import.meta.url))).json();
  const bytes=await asset("surface.bin.gz",layout.sha256);
  let offset=0;
  const parts=[];
  for(const part of layout.parts){
    const v=new Int16Array(bytes,offset,part.vertices*3);
    offset+=v.byteLength;
    const indices=new Uint16Array(bytes,offset,part.triangles*3);
    offset+=indices.byteLength;
    const geometry=new THREE.BufferGeometry();
    const vertices=Float32Array.from(v,x=>x*layout.scaleM);
    geometry.setAttribute("position",new THREE.BufferAttribute(vertices,3));
    geometry.setIndex(new THREE.BufferAttribute(indices,1));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    parts.push({...part,geometry});
  }
  if(offset!==bytes.byteLength||parts.length!==26)throw new Error("Invalid G1 surface layout");
  return parts;
}

export function bodyNames(mj,model){
  return Array.from({length:model.nbody},(_,i)=>mj.mj_id2name(model,mj.mjtObj.mjOBJ_BODY.value,i));
}

// The upstream STL models the head frame with an empty visor opening.
// A smooth insert and the light strip are display aids, never collision assets.
function visorInsert(body,ghost,accent){
  const rings=[[.006,.372],[.026,.379],[.036,.391],[.047,.410],
    [.054,.44],[.055,.464],[.051,.477],[.025,.482],[0,.483]];
  const shape=new THREE.LatheGeometry(rings.map(p=>new THREE.Vector2(...p)),48)
    .rotateX(Math.PI/2).scale(1.14,.973,1);
  const screen=new THREE.Mesh(shape,ghost??new THREE.MeshStandardMaterial({
    color:"#152939",roughness:.16,metalness:.56,
  }));
  screen.name="Display visor";
  screen.castShadow=!ghost;
  body.add(screen);
  if(accent&&!ghost){
    const strip=new THREE.Mesh(new THREE.TorusGeometry(.060,.0021,8,36,1.25).rotateZ(-.625).scale(1,.86,1),new THREE.MeshBasicMaterial({color:accent}));
    strip.position.z=.442;
    strip.position.x=.0035;
    screen.add(strip);
  }
}
export function assemble(parts,names,{ghost=false,tint="#e2edf4",accent}={}){
  const root=new THREE.Group();
  const bodies=names.map(()=>{
    const link=new THREE.Group();
    root.add(link);
    return link;
  });
  const paint=(color,roughness,metalness)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const shell=paint(tint,.38,.22);
  const joint=paint("#27333c",.36,.5);
  const boot=paint("#202932",.65,.08);
  const visor=paint("#0d1724",.17,.61);
  const wire=new THREE.MeshBasicMaterial({color:"#a4d8ed",transparent:true,opacity:.135,depthWrite:false});
  for(const part of parts){
    const body=names.indexOf(part.body);
    if(body<1)throw new Error("Surface refers to a missing link");
    const dark=part.name==="head_link"?visor:part.name.includes("ankle_roll")?boot:joint;
    const material=ghost?wire:part.dark||part.name.includes("rubber_hand")?dark:shell;
    const mesh=new THREE.Mesh(part.geometry,material);
    mesh.name=part.name;
    mesh.position.fromArray(part.position);
    const [w,x,y,z]=part.quat;
    mesh.quaternion.set(x,y,z,w).normalize();
    mesh.castShadow=mesh.receiveShadow=!ghost;
    bodies[body].add(mesh);
    if(part.name==="head_link")visorInsert(bodies[body],ghost?wire:null,accent);
  }
  function update(xpos,xquat,offset=0,orientation=0){
    for(let i=1;i<bodies.length;i++){
      const at=orientation+4*i;
      bodies[i].position.fromArray(xpos,offset+3*i);
      bodies[i].quaternion.set(xquat[at+1],xquat[at+2],xquat[at+3],xquat[at]);
    }
  }
  function frame(poses,index){
    const n=bodies.length,at=index*7*n;
    update(poses,poses,at,at+3*n);
  }
  return {root,bodies,update,frame};
}
