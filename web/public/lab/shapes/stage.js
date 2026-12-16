// The socket-face transforms and plug dimensions follow physics.js. Machining
// marks, screws, collars and supports are display details only.
import * as T from "three";
import {RoundedBoxGeometry} from "../../vendor/RoundedBoxGeometry.js";
import {meshGeometry} from "../../robots/view.js";
import {poseAt} from "../pose.js";

const pi=Math.PI;
const mat=(color,metalness=.36,roughness=.34,extra={})=>
  new T.MeshStandardMaterial({color,metalness,roughness,...extra});
const plain=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1});
function add(parent,geometry,material,x=0,y=0,z=0){
  const node=new T.Mesh(geometry,material);
  node.position.set(x,y,z);parent.add(node);
  if(!material.transparent&&material.isMeshStandardMaterial){node.castShadow=true;node.receiveShadow=true;}
  return node;
}
function box(parent,material,size,x=0,y=0,z=0,r=0){
  const g=r?new RoundedBoxGeometry(...size,2,r):new T.BoxGeometry(...size);
  return add(parent,g,material,x,y,z);
}
function cylinder(parent,m,r,h,x,y,z,sides=40){
  const node=add(parent,new T.CylinderGeometry(r,r,h,sides),m,x,y,z);
  node.rotation.x=pi/2;return node;
}
function torus(parent,m,r,w,x,y,z){
  return add(parent,new T.TorusGeometry(r,w,8,48),m,x,y,z);
}
function stroke(parent,points,color,opacity=1,dash=0){
  const geo=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p)));
  const opts={color,transparent:opacity<1,opacity,depthWrite:false};
  const line=new T.Line(geo,dash?new T.LineDashedMaterial({...opts,dashSize:dash,gapSize:dash*.75}):
    new T.LineBasicMaterial(opts));
  if(dash)line.computeLineDistances();
  parent.add(line);return line;
}
function edges(parent,mesh,color,opacity){
  const edge=new T.LineSegments(new T.EdgesGeometry(mesh.geometry,35),
    new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
  edge.position.copy(mesh.position);parent.add(edge);return edge;
}
function release(obj){
  obj.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();});
  obj.removeFromParent();
}

// Procedural softbox reflections keep the metal legible under either page theme.
function environment(){
  const w=192,h=96,data=new Uint8Array(w*h*4);
  for(let i=0;i<h;i++)for(let j=0;j<w;j++){
    const u=j/w,v=i/h,k=4*(i*w+j);
    const lamp=(x,y,dx,dy)=>Math.exp(-(((u-x)/dx)**8+((v-y)/dy)**8));
    const l=35+26*Math.abs(Math.cos(v*pi))+192*lamp(.24,.41,.08,.032)+
      173*lamp(.64,.68,.045,.2)+185*lamp(.86,.47,.02,.29)+100*lamp(.46,.66,.10,.025);
    data[k]=Math.min(255,l*.83);data[k+1]=Math.min(255,l*.97);data[k+2]=Math.min(255,l+18);data[k+3]=255;
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat);
  tex.mapping=T.EquirectangularReflectionMapping;
  tex.needsUpdate=true;
  return tex;
}
function brushed(color,metal,rough,wall=false){
  const width=128,height=512,texels=new Uint8Array(width*height*4);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const x=i/(width-1),y=j/(height-1),k=(j*width+i)*4;
    const scuff=(Math.sin(j*56.9+i*.046)+Math.sin(j*332.2-i*.003))*.026;
    const beam=(a,strength,d)=>strength*Math.exp(-(((x-a)/d)**2));
    const value=wall?.46+.5*y+.05*Math.cos(y*26)+beam(.08,.21,.12)+scuff:
      .71+beam(.17,.30,.17)-beam(.49,.27,.18)+beam(.91,.25,.12)+.045*Math.sin(y*6)+scuff;
    for(let q=0;q<3;q++)texels[k+q]=Math.max(0,Math.min(255,255*value));
    texels[k+3]=255;
  }
  const map=new T.DataTexture(texels,width,height,T.RGBAFormat);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return mat(color,metal,rough,{map});
}
function illumination(scene,sign){
  const ambient=new T.HemisphereLight(0xf5f9ff,0x7494b0,1.18);
  ambient.position.set(0,0,sign);scene.add(ambient);
  for(const [x,y,z,p,tint] of [[-1,-1,2,2.7,0xfff6db],[1.5,-1,.9,.95,0xa8dbff],
    [.7,1,.8,1.35,0xb9e6ff],[-.8,1,-.86,.52,0x92c3ff]]){
    const light=new T.DirectionalLight(tint,p);light.position.set(x,y,z*sign);scene.add(light);
    if(x===-1){
      const span=sign===1?1.15:53;
      light.position.multiplyScalar(span*1.4);
      light.castShadow=true;light.shadow.mapSize.set(768,768);
      Object.assign(light.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:span/20,far:span*7});
      light.shadow.normalBias=span*.0018;light.shadow.bias=-.00015;
    }
  }
}

function marker(parent){
  const node=new T.Group();parent.add(node);
  const core=add(node,new T.SphereGeometry(.43,16,12),plain(0xfffff2));
  const ring=torus(node,plain(0xff5e48),.86,.19,0,0,0);
  const outer=torus(node,plain(0xff7d65,.78),1.38,.075,0,0,0);
  for(const m of [core,ring,outer]){
    m.renderOrder=12;m.material.transparent=true;
    m.material.depthTest=false;m.material.depthWrite=false;
  }
  node.visible=false;return node;
}
function plugPart(scene,tint){
  const group=new T.Group();group.matrixAutoUpdate=false;scene.add(group);
  const gold=brushed(0xffb541,.56,.21),graphite=mat(0x25374b,.58,.21),accent=mat(tint,.26,.29);
  const steel=mat(0xa0b8cf,.78,.21),dark=mat(0x091929,.36,.35);
  const pin=box(group,gold,[10,10,40],0,0,0,.16);
  edges(group,pin,0xffefae,.35);
  // Recessed-looking witness lines sit on the 10 mm plug, with a distinct tip.
  for(const [w,z,m] of [[.38,18.45,graphite],[.15,17.7,gold],[.15,17.3,graphite],
    [.21,12,steel],[.14,11.5,graphite],[3.8,-18,graphite],[.6,-15.5,accent]]){
    box(group,m,[10.035,10.035,w],0,0,z,.04);
  }
  for(let side=0;side<4;side++){
    const wall=new T.Group();wall.rotation.z=side*pi/2;group.add(wall);
    box(wall,graphite,[1.4,.025,25],-3.1,-5.01,-1,.01);
    box(wall,accent,[.84,.03,22],-3.1,-5.025,-1);
    for(let j=0;j<13;j++)box(wall,j%4===0?graphite:steel,[j%4===0?1.95:1,.025,.103],
      2.5,-5.01,15-j*2);
  }
  cylinder(group,graphite,8,5,0,0,-22.5);
  cylinder(group,steel,8.8,1.2,0,0,-25.6);
  cylinder(group,graphite,9,6,0,0,-29.2);
  cylinder(group,accent,9.06,.92,0,0,-28.2);
  for(let j=0;j<4;j++)torus(group,j%2?steel:dark,8.13,.23,0,0,-20.35-j*.85);
  cylinder(group,dark,7,4.4,0,0,-34.4);
  cylinder(group,steel,7.72,1.4,0,0,-36.2);
  cylinder(group,graphite,6,36,0,0,-55);
  return group;
}
function socketPart(scene,shape,tint){
  const group=new T.Group(),panels=[];scene.add(group);
  const steel=mat(0x91acbc,.71,.25),blue=brushed(0x427693,.51,.3,true),shell=mat(0x1c3348,.62,.33);
  const dark=mat(0x071b2e,.35,.35),accent=mat(tint,.26,.33);
  const inset=brushed(0x6ba2bb,.4,.37,true),ice=0xa4e3fc;
  for(const [i,n] of shape.normals.entries())for(const sign of [-1,1]){
    const normal=n.map(v=>v*sign),arm=new T.Group(),solid=new T.Group(),ghost=new T.Group();
    const theta=Math.atan2(normal[1],normal[0]);
    arm.rotation.z=theta;arm.position.set(shape.half[i]*normal[0],shape.half[i]*normal[1],0);
    group.add(arm);arm.add(solid,ghost);
    const wall=box(solid,blue,[6,26,30],3,0,15,.13);
    edges(solid,wall,ice,.42);
    // Long edges, lip and the witness line at the minimum seating depth.
    box(solid,steel,[5.95,25.96,.72],3,0,.38,.09);
    box(solid,inset,[.07,25.9,28.92],.029,0,15.2);
    for(const h of [2.1,27.7,29])box(solid,dark,[.06,25.8,.26],.01,0,h);
    box(solid,accent,[.06,25.82,.22],-.016,0,24);
    box(solid,dark,[1.38,25,29.92],5.1,0,15.03,.08);
    for(const sy of [-1,1]){
      const y=9.45*sy;
      cylinder(solid,dark,1.68,.16,3,y,-.024,28);
      cylinder(solid,steel,1.21,.19,3,y,-.055,28);
      cylinder(solid,shell,.75,.225,3,y,-.091,6);
      torus(solid,steel,1.59,.077,3,y,-.114);
      box(solid,inset,[5.65,.22,29.9],3,sy*12.94,15,.06);
    }
    for(let k=0;k<=15;k++)
      box(solid,k%5===0?accent:steel,[.06,k%5===0?2.6:1.24,.09],-.016,4.1,k*2+.05);
    for(const h of [0,24,30])
      stroke(ghost,[[0,-13,h],[0,13,h]],h===24?tint:ice,h===24?.95:.72,h===24?.7:0);
    for(const y of [-13,13]){
      stroke(ghost,[[0,y,30],[0,y,0],[6,y,0],[6,y,30],[0,y,30]],ice,.39);
      for(let k=0;k<10;k++)stroke(ghost,[[0,y,1+k*3],[6,y,3+k*3]],ice,.14);
    }
    const glass=box(ghost,plain(0x7acdee,.045),[6,26,30],3,0,15);
    edges(ghost,glass,ice,.25);
    panels.push({normal,solid,ghost});
  }
  const plinth=box(group,shell,[40,37,3],0,0,31.8,.68);
  edges(group,plinth,ice,.29);
  box(group,steel,[39,36,.43],0,0,33.38,.14);
  box(group,dark,[36,33,2.4],0,0,34.76,.27);
  box(group,blue,[40,37,2.35],0,0,37.05,.44);
  for(const x of [-17.1,17.1])for(const y of [-15.6,15.6]){
    cylinder(group,steel,1.52,.41,x,y,30.22);
    cylinder(group,dark,.87,.47,x,y,30.18,6);
  }
  for(let k=0;k<8;k++)box(group,k===0?accent:inset,[.87,.12,.65],-14+1.67*k,-18.51,31.8,.045);
  stroke(group,[[0,0,-103],[0,0,32]],ice,.48,1);
  const ring=[...shape.polygon,shape.polygon[0]];
  stroke(group,ring.map(([x,y])=>[x,y,-.07]),0xe6f6fe,.98);
  stroke(group,ring.map(([x,y])=>[x,y,24]),tint,.97,.75);
  return {group,panels};
}

function armPart(scene,geometry,tint){
  const pieces=[];
  const dark=mat(0x253b50,.55,.34),steel=mat(0x91a8bd,.68,.25);
  const white=mat(0xe6edef,.26,.25),accent=mat(tint,.34,.26),black=mat(0x0d1c28);
  const target=new T.Group();target.matrixAutoUpdate=false;scene.add(target);
  box(target,dark,[.125,.122,.012],0,0,.037,.003);
  box(target,accent,[.119,.116,.003],0,0,.044,.001);
  const post=box(scene,dark,[.065,.065,1],0,0,.18,.004);
  const foot=box(scene,steel,[.185,.169,.017],0,0,.0085,.005);
  const floor=new T.GridHelper(1.6,32,0x94bcca,0x7198ac);
  floor.material.transparent=true;floor.material.opacity=.38;
  floor.rotation.x=pi/2;floor.position.set(.28,0,.0001);scene.add(floor);
  box(scene,black,[1.38,1.03,.046],.32,0,-.024,.014);
  for(const y of [-.32,.32]){
    box(scene,steel,[1.13,.027,.005],.32,y,0,.001);
    for(let i=0;i<11;i++)cylinder(scene,dark,.006,.003,.32+.104*(i-5),y,.002,6);
  }
  cylinder(scene,steel,.146,.016,0,0,0,72);
  torus(scene,accent,.129,.003,0,0,.009);
  for(let i=0;i<geometry.ngeom;i++){
    const name=geometry.names[i];
    let node;
    if(geometry.geom_type[i]===geometry.meshType){
      node=add(scene,meshGeometry(geometry,geometry.geom_dataid[i]),[1,4,7].includes(i)?steel:white);
    }else if(name==="plug"||name.startsWith("socket-wall-")){
      const dims=Array.from(geometry.geom_size.slice(3*i,3*i+3),x=>2*x);
      node=box(scene,name==="plug"?mat(0xe6ac4c):accent,dims);
    }else continue;
    node.matrixAutoUpdate=false;pieces.push([node,i]);
  }
  return (run,frame)=>{
    const {geom_xpos:x,geom_xmat:r}=poseAt(run,frame);
    for(const [mesh,i] of pieces){
      const k=i*9,j=i*3;
      mesh.matrix.set(r[k],r[k+1],r[k+2],x[j],r[k+3],r[k+4],r[k+5],x[j+1],
        r[k+6],r[k+7],r[k+8],x[j+2],0,0,0,1);
      mesh.matrixWorldNeedsUpdate=true;
    }
    const [a,b,c]=run.axes;
    target.matrix.makeBasis(...[a,b,c].map(v=>new T.Vector3(...v))).setPosition(...run.focus);
    target.matrixWorldNeedsUpdate=true;
    const p=new T.Vector3(0,0,.049).applyMatrix4(target.matrix);
    post.scale.z=p.z;post.position.set(p.x,p.y,p.z/2);
    foot.position.set(p.x,p.y,.009);
  };
}
const home={section:{yaw:.52,pitch:.31},front:{yaw:0,pitch:.002},arm:{yaw:.74,pitch:.33}};
export function resetView(mode){return {...home[mode],zoom:1};}

export function createStage(host,slot,onDrag,onLost,onRelease){
  const canvas=document.createElement("canvas");
  canvas.setAttribute("aria-hidden","true");
  const gl=canvas.getContext("webgl2",{antialias:true,alpha:true,powerPreference:"high-performance"});
  if(!gl)return null;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const world=new T.Scene(),close=new T.Scene(),env=environment();
  close.environment=world.environment=env;
  illumination(close,-1);illumination(world,1);
  const tint=slot===0?0xffaa52:0x39e1c8;
  const camera=new T.OrthographicCamera(-1,1,1,-1,.005,700);
  const plug=plugPart(close,tint),dot=marker(close);
  let socket,arm,current,drag,lastWidth=0,lastHeight=0;
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();onLost();});
  host.prepend(canvas);
  canvas.addEventListener("pointerdown",e=>{
    if(e.button!==0||!e.isPrimary)return;
    drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove",e=>{
    if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
    const dx=e.clientX-drag[0],dy=e.clientY-drag[1];
    drag=[e.clientX,e.clientY];onDrag(dx,dy);
  });
  canvas.addEventListener("lostpointercapture",()=>{drag=null;onRelease();});
  function render(){
    if(!current)return;
    const {run,i,shape,mode,orbit,points}=current;
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    if(w!==lastWidth||h!==lastHeight){
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
      renderer.setSize(w,h,false);lastWidth=w;lastHeight=h;
    }
    const full=mode==="arm",sample=run.trace[i];
    const {yaw,pitch,zoom}=orbit,aspect=w/h;
    const y=Math.cos(yaw)*Math.cos(pitch),x=Math.sin(yaw)*Math.cos(pitch);
    const dir=new T.Vector3(full?x:-x,full?-y:y,(full?1:-1)*Math.sin(pitch));
    const target=new T.Vector3();
    let height;
    if(full){
      arm??=armPart(world,run.geometry,tint);
      arm(run,i);
      height=Math.max(.96,1.08/aspect);
      target.set(.321,.011,.328);
    }else{
      if(socket?.shape!==shape){
        if(socket)release(socket.group);
        socket={...socketPart(close,shape,tint),shape};
      }
      const r=sample.basis,p=sample.center;
      plug.matrix.set(r[0],r[1],r[2],p[0],r[3],r[4],r[5],p[1],r[6],r[7],r[8],p[2],0,0,0,1);
      plug.matrixWorldNeedsUpdate=true;
      for(const {normal,solid,ghost} of socket.panels){
        const visible=normal[0]*dir.x+normal[1]*dir.y<=.07;
        solid.visible=visible;ghost.visible=!visible;
      }
      // Hold the same framing for both sides throughout contact and retry.
      const approach=Math.max(-sample.depth-17,0);
      height=Math.max(78+approach,(points?82:55)/aspect);
      // Keep both cameras on the socket axis. Zoom moves the common
      // target toward the lip instead of cropping the initial contact.
      target.set(0,0,9.5-Math.min(1,zoom-1)*6-approach*.45);
      dot.visible=sample.point!==null;
      if(dot.visible)dot.position.set(...sample.point);
    }
    height/=zoom;
    if(!full&&points?.length){
      // Fit both contact rings in the same camera, even on a narrow phone.
      // Keep the socket axis centered. A deep contact can be well below the lip.
      const depths=points.map(p=>p[2]);
      target.z=Math.max(target.z,(Math.max(...depths)+Math.min(...depths))/2);
      const horizontal=new T.Vector3(-dir.y,dir.x,0).normalize();
      const vertical=new T.Vector3().crossVectors(horizontal,dir);
      for(const p of points){
        const v=new T.Vector3(...p).sub(target);
        height=Math.max(height,Math.abs(v.dot(horizontal))/.41/aspect,Math.abs(v.dot(vertical))/.32);
      }
    }
    if(!full)dot.scale.setScalar(points?Math.max(1,5*height/h):1);
    camera.left=-height*aspect/2;camera.right=-camera.left;
    camera.top=height/2;camera.bottom=-camera.top;
    camera.up.set(0,0,full?1:-1);
    camera.position.copy(target).addScaledVector(dir,full?3:160);
    camera.lookAt(target);camera.updateProjectionMatrix();
    if(dot.visible)dot.quaternion.copy(camera.quaternion);
    renderer.render(full?world:close,camera);
  }
  const observer=new ResizeObserver(render);observer.observe(host);
  return {
    draw(run,i,shape,mode,orbit,points){current={run,i,shape,mode,orbit,points};render();},
    dispose(){observer.disconnect();release(world);release(close);env.dispose();renderer.dispose();canvas.remove();}
  };
}
