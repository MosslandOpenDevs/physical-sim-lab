// Two independent MuJoCo drops at the same scale and camera angle. Render the
// recorded body frames with the project's simplified, non-colliding housings.
import * as T from "three";
import {buildRig} from "../robots/recovery/rig.js";
import {createLandingProbe} from "../robots/landing/challenge.js";
import {presets,feet,stepMs} from "../robots/landing-grid/protocol.js";
import {crossSection} from "../robots/landing-grid/section.js";

const tones=["#63edd4","#ffb05e"];
function makeStage(color,pose,mobile){
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,18);
  camera.up.set(0,0,1);
  const {model,mujoco}=pose;
  const rig=buildRig(scene,pose,color);
  const floor=new T.Mesh(new T.PlaneGeometry(24,24),
    new T.MeshStandardMaterial({color:"#203745",roughness:.86,metalness:.06}));
  floor.receiveShadow=true;
  scene.add(floor);
  const light=new T.DirectionalLight("#f2f6fd",2.75);
  light.position.set(.6,-1.6,3);
  light.castShadow=true;
  light.shadow.mapSize.setScalar(mobile?512:1024);
  Object.assign(light.shadow.camera,{near:.3,far:6,bottom:-1,left:-1,right:1,top:1});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.bias=-.00012;light.shadow.normalBias=.001;
  light.shadow.radius=2.1;
  const edge=new T.DirectionalLight(color,2.3);
  edge.position.set(-1.3,1.1,.7);
  const wash=new T.HemisphereLight("#d9ecff","#7b93ae",1.32);
  wash.position.set(0,0,1);
  scene.add(light,edge,wash);
  scene.background=new T.Color("#10212c");
  scene.fog=new T.FogExp2("#10212c",.4);
  const grid=new T.GridHelper(6,60,"#54747d","#354f60");
  grid.position.z=.0001;grid.rotation.x=Math.PI/2;
  scene.add(grid);
  const ticks=[];
  for(let i=0;i<180;i++){
    const theta=i*Math.PI/90;
    const r=i%15===0?.436:i%5===0?.42:.413;
    for(const d of [.404,r])ticks.push(d*Math.cos(theta),d*Math.sin(theta),.0008);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(ticks,3));
  scene.add(new T.LineSegments(geometry,new T.LineBasicMaterial({color,transparent:true,opacity:.7})));
  function ring(r,w,tone,opacity,z){
    const m=new T.Mesh(new T.RingGeometry(r,r+w,144),new T.MeshBasicMaterial({
      color:tone,side:T.DoubleSide,opacity,transparent:true,depthWrite:false}));
    m.position.z=z;scene.add(m);
    return m;
  }
  ring(.395,.0023,color,.62,.0007);
  ring(.345,.0011,color,.34,.0006);
  ring(.046,.0015,color,.5,.0006);
  const pointers=feet.map(name=>({
    id:mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,name),
    mark:ring(.026,.004,color,.92,.0015),
    glow:ring(0,.027,color,.33,.0014),
  }));
  const fault=new T.Mesh(new T.SphereGeometry(.012,20,12),
    new T.MeshBasicMaterial({color:"#ff644c",depthTest:false,depthWrite:false,transparent:true}));
  fault.renderOrder=4;scene.add(fault);
  const signal=ring(.033,.006,"#ff644c",1,.0025);
  signal.material.depthTest=false;signal.renderOrder=3;
  let trail;
  function setTrace(trace){
    if(trail){scene.remove(trail);trail.geometry.dispose();trail.material.dispose();}
    const line=new T.BufferGeometry();
    const points=[];
    for(let j=0;j<trace.qpos.length;j+=trace.nq)points.push(...trace.qpos.subarray(j,j+3));
    line.setAttribute("position",new T.Float32BufferAttribute(points,3));
    trail=new T.Line(line,new T.LineBasicMaterial({color,opacity:.78,transparent:true}));
    scene.add(trail);
  }
  const centre=new T.Vector3();
  function frame(trace,i,orbit,aspect,baseCm){
    const {nq,qpos}=trace,mask=trace.feet[i],contact=trace.contacts[i];
    const {data}=pose;
    data.qpos.set(qpos.subarray(i*nq,(i+1)*nq));
    mujoco.mj_fwdPosition(model,data);
    rig.draw(data,mask,true);
    for(const [k,{id,mark,glow}] of pointers.entries()){
      const p=id*3;
      mark.position.x=data.geom_xpos[p];mark.position.y=data.geom_xpos[p+1];
      glow.position.x=mark.position.x;glow.position.y=mark.position.y;
      const active=(mask&(1<<k))!==0;
      mark.material.opacity=active?.98:.23;
      glow.visible=active;
    }
    fault.visible=signal.visible=!!contact;
    if(contact){
      const cut=crossSection(pose,contact.geom);
      fault.position.fromArray(cut.point);signal.position.set(cut.point[0],cut.point[1],.002);
    }
    trail.geometry.setDrawRange(0,i+1);
    const x=qpos[i*nq],y=qpos[i*nq+1],z=qpos[i*nq+2];
    const range=Math.max(.77,baseCm*.01+.22,.86/aspect)*orbit.zoom;
    camera.left=-range*aspect/2;camera.right=-camera.left;
    camera.top=range/2;camera.bottom=-camera.top;
    // Keep the same vertical scale in both views. Follow horizontal drift
    // only when it would otherwise take the robot out of frame.
    const follow=x=>Math.sign(x)*Math.max(0,Math.abs(x)-.075);
    centre.set(follow(x),follow(y),Math.max(.208,Math.min(baseCm*.0053,.28+(z-.3)*.4)));
    const {yaw,pitch}=orbit;
    camera.position.set(1.46*Math.sin(yaw)*Math.cos(pitch),-1.46*Math.cos(yaw)*Math.cos(pitch),1.46*Math.sin(pitch));
    camera.position.add(centre);camera.lookAt(centre);
    camera.updateProjectionMatrix();
  }
  return {scene,camera,setTrace,frame,dispose(){
    scene.traverse(o=>{
      o.geometry?.dispose();
      if(o.material)for(const m of [o.material].flat())m.dispose();
      o.shadow?.dispose();
    });
    rig.dispose();pose.dispose();
  }};
}

export async function studio(canvas,bytes,onLost){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"low-power"});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.autoClear=false;
  const parts=[];
  try{
    for(const color of tones){
      const pose=await createLandingProbe(bytes,presets.reference,{height:.4,rollDeg:8});
      parts.push(makeStage(color,pose,innerWidth<650));
    }
  }catch(error){
    for(const p of parts)p.dispose();
    renderer.dispose();
    throw error;
  }
  let pair,ms=0,base=40,pointer,disposed=false;
  const start={yaw:.59,pitch:.33,zoom:1};
  let orbit={...start};
  function paint(){
    if(!pair||disposed||!canvas.clientWidth)return;
    const h=canvas.clientHeight,w=canvas.clientWidth,s=Math.floor(w/2);
    const dpr=renderer.getPixelRatio();
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr))renderer.setSize(w,h,false);
    renderer.setScissorTest(true);
    for(const [side,stage] of parts.entries()){
      const left=side*s,span=side?w-s:s;
      stage.frame(pair[side].trace,ms/stepMs,orbit,span/h,base);
      renderer.setViewport(left,0,span,h);renderer.setScissor(left,0,span,h);
      renderer.clear();renderer.render(stage.scene,stage.camera);
    }
    renderer.setScissorTest(false);
  }
  function set(pairOfTrials,height,at){
    base=height;pair=pairOfTrials;ms=at;
    for(const [j,p] of parts.entries())p.setTrace(pair[j].trace);
    paint();
  }
  const clamp=()=>{orbit.pitch=Math.max(.06,Math.min(1.45,orbit.pitch));orbit.zoom=Math.max(.63,Math.min(1.8,orbit.zoom));};
  const resize=new ResizeObserver(paint);
  resize.observe(canvas);
  canvas.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,orbit:{...orbit}};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==pointer?.id)return;
    orbit.yaw=pointer.orbit.yaw-(e.clientX-pointer.x)*.009;
    orbit.pitch=pointer.orbit.pitch+(e.clientY-pointer.y)*.008;
    clamp();paint();
  };
  canvas.onlostpointercapture=()=>{pointer=null;};
  canvas.onkeydown=e=>{
    if(e.metaKey||e.altKey||e.ctrlKey)return;
    switch(e.key){
      case "ArrowLeft":orbit.yaw-=.1;break;
      case "ArrowRight":orbit.yaw+=.1;break;
      case "ArrowUp":orbit.pitch+=.08;break;
      case "ArrowDown":orbit.pitch-=.08;break;
      case "Home":orbit={...start};break;
      case "+":case "=":orbit.zoom*=.9;break;
      case "-":orbit.zoom/=.9;break;
      default:return;
    }
    e.preventDefault();clamp();paint();
  };
  canvas.addEventListener("webglcontextlost",onLost);
  return {set,seek(at){ms=at;paint();},reset(){orbit={...start};paint();},
    zoom(n){orbit.zoom*=n;clamp();paint();},
    dispose(){disposed=true;resize.disconnect();parts.forEach(p=>p.dispose());renderer.dispose();}};
}
