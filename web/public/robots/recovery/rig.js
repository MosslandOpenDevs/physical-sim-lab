import * as THREE from "three";

// A visual aid for the simplified physics model. Each part follows its own
// MuJoCo body transform. No visual mesh participates in collision detection.
export function buildRig(scene,{model,mujoco},accent){
  const metal=(color,roughness=.48,metalness=.16)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const shell=metal("#dae6ee"),core=metal("#233646"),rim=metal("#8ba8b7",.4,.35);
  const rubber=metal("#121d26",.8,0),accentPaint=metal(accent),lamp=new THREE.MeshBasicMaterial({color:accent});
  const bodies=[];
  const marks=[];
  const body=name=>{
    const id=mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_BODY.value,name);
    if(id<0)throw new Error("Missing body "+name);
    const group=new THREE.Group();
    bodies.push([id,group]);
    scene.add(group);
    return group;
  };
  function add(group,shape,material,x,y,z){
    const mesh=new THREE.Mesh(shape,material);
    mesh.position.set(x,y,z);
    mesh.castShadow=true;
    group.add(mesh);
    return mesh;
  }
  const box=(group,material,x,y,z,w,d,h)=>add(group,new THREE.BoxGeometry(w,d,h),material,x,y,z);
  function bearing(group,x,y,z,radius,width,material){
    return add(group,new THREE.CylinderGeometry(radius,radius,width,32),material,x,y,z);
  }
  // Chamfered housing along the trunk, with a narrower upper deck.
  const trunk=body("base");
  const contour=new THREE.Shape();
  contour.moveTo(-.224,-.032);
  for(const [x,y] of [[-.185,-.056],[.175,-.056],[.24,-.027],[.236,.031],[.18,.056],[-.175,.056],[-.224,.022]])contour.lineTo(x,y);
  contour.closePath();
  const hull=new THREE.ExtrudeGeometry(contour,{depth:.105,bevelSize:.009,bevelThickness:.01,bevelSegments:3});
  hull.translate(0,0,-.0525);
  add(trunk,hull,shell,0,0,0).rotation.x=Math.PI/2;
  box(trunk,core,0,0,-.054,.327,.127,.022);
  box(trunk,core,0,0,.057,.246,.082,.018);
  box(trunk,rim,0,0,.067,.231,.078,.004);
  for(let i=0;i<7;i++)box(trunk,core,-.096+i*.012,0,.07,.005,.05,.004);
  for(const sign of [-1,1]){
    box(trunk,core,0,sign*.063,.006,.225,.006,.029);
    box(trunk,accentPaint,.054,sign*.067,.006,.111,.004,.011);
    for(let i=0;i<5;i++)box(trunk,rim,-.095+i*.014,sign*.067,.006,.006,.004,.016);
  }
  box(trunk,core,.235,0,0,.086,.089,.063);
  add(trunk,new THREE.CylinderGeometry(.05,.05,.09,32),core,.285,0,.01).rotation.x=Math.PI/2;
  box(trunk,rubber,.322,0,.004,.025,.078,.038);
  for(const sign of [-1,1]){
    const lens=add(trunk,new THREE.CylinderGeometry(.011,.011,.007,24),rim,.335,sign*.023,.005);
    lens.rotation.z=Math.PI/2;
    add(trunk,new THREE.SphereGeometry(.0075,16,10),lamp,.338,sign*.023,.005);
  }
  add(trunk,new THREE.SphereGeometry(.045,24,14),rim,.293,0,-.06);
  box(trunk,rubber,.304,0,-.053,.057,.078,.028);
  for(const leg of ["FL","FR","RL","RR"]){
    const sign=leg[1]==="L"?1:-1;
    const hip=body(leg+"_hip"),thigh=body(leg+"_thigh"),calf=body(leg+"_calf");
    const length=Math.abs(model.body_pos[3*mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_BODY.value,leg+"_calf")+2]);
    bearing(hip,0,sign*.039,0,.042,.083,core);
    bearing(hip,0,sign*.07,0,.047,.041,shell);
    bearing(thigh,0,0,0,.044,.035,rim);
    bearing(thigh,0,sign*.019,0,.035,.012,core);
    bearing(thigh,0,sign*.026,0,.026,.003,accentPaint);
    bearing(thigh,0,sign*.029,0,.017,.004,rubber);
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3;
      bearing(thigh,.021*Math.cos(angle),sign*.029,.021*Math.sin(angle),.0025,.005,rim);
    }
    box(thigh,shell,0,0,-length/2,.042,.028,length-.025);
    box(thigh,rim,0,sign*.015,-length/2,.016,.003,.117);
    box(thigh,accentPaint,0,sign*.018,-.08,.01,.002,.055);
    bearing(calf,0,0,0,.031,.037,core);
    bearing(calf,0,sign*.02,0,.024,.006,rim);
    bearing(calf,0,sign*.024,0,.015,.004,rubber);
    const footId=mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,leg);
    const distal=new THREE.Vector3().fromArray(model.geom_pos,3*footId);
    const link=add(calf,new THREE.CylinderGeometry(.017,.01,distal.length(),14),core,0,0,0);
    link.position.copy(distal).multiplyScalar(.5);
    link.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),distal.clone().normalize().negate());
    const foot=add(calf,new THREE.SphereGeometry(model.geom_size[3*footId],20,12),rubber,...distal.toArray());
    marks.push(foot);
  }
  const basis=new THREE.Matrix4();
  return {
    draw(data,mask,visible){
      for(const [id,group] of bodies){
        group.visible=visible;
        if(!visible)continue;
        group.position.fromArray(data.xpos,id*3);
        const m=id*9,r=data.xmat;
        basis.set(r[m],r[m+1],r[m+2],0,r[m+3],r[m+4],r[m+5],0,r[m+6],r[m+7],r[m+8],0,0,0,0,1);
        group.quaternion.setFromRotationMatrix(basis);
      }
      marks.forEach((foot,i)=>foot.material=mask&(1<<i)?lamp:rubber);
    },
    dispose(){
      for(const [,group] of bodies){
        group.removeFromParent();
        group.children.forEach(mesh=>mesh.geometry.dispose());
      }
      for(const material of [shell,core,rim,rubber,accentPaint,lamp])material.dispose();
    }
  };
}
