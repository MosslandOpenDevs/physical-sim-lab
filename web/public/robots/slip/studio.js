// Only read MuJoCo state here. The tracked camera, surface and markings are display aids.
import * as T from "three";
import {assemble,bodyNames,loadSurface} from "../g1/surface.js";
import {protocol} from "../g1/challenge.js";

const get=id=>document.getElementById(id);
const eye=new T.Vector3(1.61,-2.37,.78);
const text={
  en:"The blue strip has less friction. The outer shell follows the joints. Select Collision shapes to inspect the model. Both robots use the same walking policy. The test controller can change the speed command and hip pitch. The signed distance shows how far the pelvis is above or below 0.50 m. The fall rule uses pelvis height alone. The first reading below that threshold counts as a fall.",
  ko:"파란색은 마찰이 작은 구간입니다. ‘충돌 형상’을 선택하면 외장 안쪽의 접촉 판정용 형상을 볼 수 있습니다. 두 로봇은 같은 보행 정책을 쓰고, 시험 제어기는 속도 명령과 고관절의 앞뒤 회전 폭을 조절합니다. 부호가 붙은 값은 골반 높이와 기준선의 차이입니다. 낙상은 골반 높이만으로 판정하며, 0.50 m 아래로 처음 내려간 시각을 기록합니다.",
  ja:"青い部分は摩擦の小さい区間です。「衝突形状」を選ぶと、外装から接触判定用の形状に切り替わります。2台とも同じ歩行方策を使い、比較対象の制御器では速度指令と股関節の前後の振れ幅を調整できます。符号付きの値は骨盤の高さと基準線との差です。転倒の判定には骨盤の高さだけを使い、初めて0.50 mを下回った時刻を記録します。",
};

function heightMeter(node,z){
  const delta=(z-protocol.fallHeight)*1000;
  node.hidden=false;
  node.classList.toggle("below",delta<0);
  node.querySelector("strong").textContent=z.toFixed(4)+" m";
  const mm=Math.abs(delta);
  const digits=mm>0&&mm<.005?mm.toPrecision(2):mm.toFixed(mm<10?2:1);
  node.querySelector("b").textContent=(delta<0?"−":delta>0?"+":"")+digits+" mm";
  node.style.setProperty("--height",Math.max(0,Math.min(z,1))*100+"%");
}

// Quarter-metre floor grid with a stripe at each physical edge of the patch.
function track(scene,grid,patch){
  grid.material.transparent=true;grid.material.opacity=.3;
  grid.position.z=.0006;
  const paint=new T.MeshBasicMaterial({side:T.DoubleSide});
  const markings=[];
  const add=(x,y,w,l)=>{
    const a=x-w/2,b=x+w/2,c=y-l/2,d=y+l/2;
    markings.push(a,c,0,b,c,0,b,d,0,a,c,0,b,d,0,a,d,0);
  };
  for(const sign of [-1,1]){
    add(patch.x+sign*patch.halfWidth,0,.018,2*patch.halfLength);
    add(0,sign*.87,24,.008);
    for(let x=-11;x<12;x++){
      add(x,sign*.81,.012,.12);
      markings.push(x-.06,sign*.97,0,x+.046,sign*1.03,0,x-.06,sign*1.09,0);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(markings,3));
  const lines=new T.Mesh(geometry,paint);
  lines.position.z=.002;
  scene.add(lines);
  return paint;
}

export function slipStage(){
  const shapes=get("shapes"),reset=get("home-view"),panels=[];
  const describe=()=>{
    const lang=document.documentElement.lang;
    get("scene-note").textContent=text[lang]??text.en;
    get("camera-help").textContent=lang==="ko"?"한쪽을 드래그하거나 방향키로 두 시점을 함께 돌리세요.":
      lang==="ja"?"片方をドラッグするか、矢印キーで両方の視点を動かせます。":
      "Drag either view or use the arrow keys to rotate both cameras.";
  };
  describe();
  window.addEventListener("moss:display",describe);
  let parts;
  const ready=loadSurface().then(surface=>{parts=surface;}).catch(()=>{
    shapes.checked=true;
    get("surface-note").hidden=false;
  });
  reset.onclick=()=>panels.forEach(panel=>panel.orient(eye));
  shapes.onchange=()=>panels.forEach(panel=>panel.refresh());

  function decorate({container,scene,camera,renderer,orbit,light,floor,grid,meshes,instance,render}){
    const {model,data,mujoco}=instance;
    const panel=container.closest("article");
    const meter=panel.querySelector(".height-meter");
    const left=container.id==="left-view";
    const baseColor=left?"#6ae9d7":"#ffb878";
    const shell=parts&&assemble(parts,bodyNames(mujoco,model),{accent:baseColor});
    if(shell)scene.add(shell.root);
    const robots=meshes.filter(item=>model.geom_bodyid[item.index]!==0);
    const ground=meshes.filter(item=>model.geom_bodyid[item.index]===0);
    const idx=meshes.find(item=>item.name==="low-grip").index;
    const paint=track(scene,grid,{x:model.geom_pos[3*idx],halfWidth:model.geom_size[3*idx],
      halfLength:model.geom_size[3*idx+1]});
    floor.position.z=-.101;
    for(const {mesh} of ground)mesh.receiveShadow=true;
    for(const {mesh} of robots){
      mesh.castShadow=true;
      const contact=mesh.geometry.type==="SphereGeometry";
      mesh.material.color.set(contact?baseColor:"#8caebf");
      if(contact)mesh.material.emissive.set(baseColor).multiplyScalar(.65);
    }
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    light.castShadow=true;
    light.intensity=2.65;
    scene.add(light.target);
    light.shadow.mapSize.set(768,768);
    Object.assign(light.shadow.camera,{left:-1.6,right:1.6,bottom:-1.6,top:1.6,near:.15,far:11});
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.normalBias=.0025;
    light.shadow.bias=-.00012;
    const rim=new T.DirectionalLight("#aedbff",2.9);
    rim.position.set(-2,3,1.8);
    const fill=new T.DirectionalLight("#effaff",.92);
    fill.position.set(.4,-1,.2);
    scene.add(rim,fill);
    function palette(){
      const day=document.documentElement.dataset.theme==="light";
      const sky=day?"#e1ecf1":"#1c3142";
      scene.background.set(sky);
      scene.fog=new T.FogExp2(sky,.115);
      for(const {mesh,name} of ground){
        mesh.material.color.set(name==="low-grip"?(day?"#57adce":"#1b789c"):(day?"#b4cbd6":"#263b4c"));
      }
      grid.material.opacity=day ? .58 : .37;
      paint.color.set(day?"#365775":"#92bbd2");
      render();
    }
    palette();
    window.addEventListener("moss:display",palette);
    orbit.enablePan=false;
    orbit.minDistance=1.25;
    orbit.maxDistance=6;
    orbit.maxPolarAngle=Math.PI/2-.01;
    orbit.target.set(0,0,.62);
    let syncing=false;
    function orient(offset){
      syncing=true;
      camera.position.copy(orbit.target).add(offset);
      orbit.update();
      syncing=false;
      render();
    }
    orbit.addEventListener("change",()=>{
      if(syncing)return;
      const offset=camera.position.clone().sub(orbit.target);
      for(const panel of panels)if(panel.orient!==orient)panel.orient(offset);
    });
    orient(eye);
    const canvas=renderer.domElement;
    canvas.tabIndex=0;
    canvas.setAttribute("role","img");
    canvas.setAttribute("aria-describedby","camera-help");
    canvas.setAttribute("aria-labelledby",panel.querySelector("h2").id);
    canvas.addEventListener("keydown",event=>{
      if(event.altKey||event.metaKey||event.ctrlKey)return;
      const offset=camera.position.clone().sub(orbit.target);
      const polar=new T.Spherical().setFromVector3(offset);
      switch(event.key){
        case "ArrowLeft":polar.theta-=Math.PI/12;break;
        case "ArrowRight":polar.theta+=Math.PI/12;break;
        case "ArrowUp":polar.phi-=Math.PI/18;break;
        case "ArrowDown":polar.phi+=Math.PI/18;break;
        case "Home":reset.click();event.preventDefault();return;
        default:return;
      }
      event.preventDefault();
      polar.phi=T.MathUtils.clamp(polar.phi,.02,orbit.maxPolarAngle);
      panels.forEach(panel=>panel.orient(offset.setFromSpherical(polar)));
    });
    function update(){
      const {qpos,xpos,xquat}=data;
      light.position.set(qpos[0]+2.9,qpos[1]-3.5,5);
      light.target.position.set(qpos[0],qpos[1],.45);
      if(shell){
        shell.root.visible=!shapes.checked;
        shell.update(xpos,xquat);
      }
      for(const {mesh} of robots)mesh.visible=shapes.checked;
      heightMeter(meter,qpos[2]);
    }
    panels.push({orient,refresh(){update();render();}});
    if(panels.length===2){
      reset.disabled=false;
      shapes.disabled=!shell;
    }
    return update;
  }
  return {ready,decorate};
}
