// Rigid bodies in metres, Z up. The column is a visual link to the centre
// of the virtual load. The only collision shape on the rig is the sole.
import * as T from "three";
import {assemble,loadSurface} from "../g1/surface.js";

const V=(...coords)=>new T.Vector3(...coords);
const paint=(color,metalness=.2,roughness=.42,options={})=>
  new T.MeshStandardMaterial({color,metalness,roughness,...options});
function put(parent,shape,material,x=0,y=0,z=0){
  const item=new T.Mesh(shape,material);
  item.position.set(x,y,z);
  parent.add(item);
  return item;
}
const simple=(color,options)=>new T.MeshBasicMaterial({color,...options});
function steelPost(parent,tint){
  const dark=paint("#25374b",.58,.38),steel=paint("#becbd4",.51,.27),glow=simple(tint);
  function rod(a,b,z,h,material){
    const post=put(parent,new T.CylinderGeometry(a,b,h,40).rotateX(Math.PI/2),material,0,0,z);
    post.castShadow=true;
    return post;
  }
  rod(.009,.009,.09,.16,steel);
  rod(.014,.018,.045,.062,dark);
  rod(.016,.016,.073,.009,steel);
  rod(.016,.016,.066,.003,glow);
  rod(.017,.013,.131,.026,dark);
  rod(.018,.018,.14,.004,glow);
  rod(.021,.021,.146,.008,steel);
  // Visual target at the load centre, deliberately smaller than its radius of gyration.
  const ball=put(parent,new T.SphereGeometry(.034,48,28),paint("#57697b",.45,.25),0,0,.18);
  ball.castShadow=true;
  for(const a of [-.018,0,.018]){
    put(parent,new T.TorusGeometry(Math.sqrt(.034**2-a*a),a?.001:.002,8,64),
      a?dark:glow,0,0,.18+a);
  }
  for(let i=0;i<2;i++){
    const loop=put(parent,new T.TorusGeometry(.044,.00052,6,64),simple(tint,{opacity:.7,transparent:true}),0,0,.18);
    loop.rotation.x=Math.PI/2;loop.rotation.y=i*Math.PI/2;
  }
  rod(.011,.014,.213,.007,steel);
  rod(.008,.008,.217,.002,glow);
}
function sole(parent,tint){
  const shade=paint("#263444",.22,.73);
  const sole=put(parent,new T.BoxGeometry(.18,.07,.012),shade,.035,0,-.029);
  sole.castShadow=true;
  const band=put(parent,new T.BoxGeometry(.18025,.07025,.002),simple(tint),.035,0,-.0314);
  const rim=new T.LineSegments(new T.EdgesGeometry(sole.geometry),new T.LineBasicMaterial({color:tint,opacity:.82,transparent:true}));
  sole.add(rim);
  for(let i=0;i<15;i++){
    put(parent,new T.BoxGeometry(.006,.0705,.0023),paint("#0e1b27",.1,.9),-.049+.012*i,0,-.03395);
  }
  band.renderOrder=1;
}
function datum(parent,color){
  const target=new T.Group();parent.add(target);
  const dim=new T.LineDashedMaterial({color,dashSize:.005,gapSize:.003,transparent:true,
    opacity:.78,depthWrite:false,depthTest:false});
  const path=[[-.09,-.035],[.09,-.035],[.09,.035],[-.09,.035],[-.09,-.035]];
  const footprint=new T.Line(new T.BufferGeometry().setFromPoints(path.map(([x,y])=>V(x,y,0))),dim);
  footprint.computeLineDistances();footprint.renderOrder=4;target.add(footprint);
  return target;
}
function lightRig(scene){
  const sky=new T.HemisphereLight("#eff8ff","#9baabb",1.48);
  sky.position.set(0,0,1);scene.add(sky);
  function add(pos,color,value){
    const beam=new T.DirectionalLight(color,value);
    beam.position.set(...pos);
    scene.add(beam);return beam;
  }
  const sun=add([.52,-.46,1.15],"#fff3df",2.8);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-.54,right:.54,top:.54,bottom:-.54,near:.01,far:3.5});
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.bias=-.0001;sun.shadow.normalBias=.00045;
  add([-.65,.48,.72],"#b1edff",3.1);
  add([.14,-1,.1],"#f6ffff",.58);
}

function ground(parent,g,light){
  const rock=paint(light?"#8ea7b6":"#37475a",.22,.76);
  const face=paint(light?"#8096ac":"#516a7c",.28,.5);
  const lower=paint(light?"#92a6b3":"#203042",.12,.7);
  const gridInk=light?"#60788d":"#7793a8";
  const edge=light?"#e6f4ff":"#a5baca";
  for(const part of g.parts){
    const [a,b,c]=part.size;
    const block=new T.Group();
    block.position.fromArray(part.center);block.rotation.y=-part.slope;
    parent.add(block);
    const top=part.slope?0:c;
    const deep=block.position.z+top<-.24;
    const land=put(block,new T.BoxGeometry(2*a,2*b,2*c),deep?lower:[rock,rock,rock,rock,face,rock],0,0,top-c);
    land.receiveShadow=true;
    if(!deep){
      const edges=new T.LineSegments(new T.EdgesGeometry(land.geometry),new T.LineBasicMaterial({color:edge,transparent:true,opacity:.74}));
      land.add(edges);
      const line=put(block,new T.BoxGeometry(2*a+.0004,2*b+.0004,.0035),
        paint(light?"#315a70":"#21344b",.29,.42),0,0,top-.011);
      line.receiveShadow=true;
    }
    const pairs=[];
    for(let i=-Math.floor(a/.02);i<=a/.02;i++)pairs.push(i*.02,-b,top+.00014,i*.02,b,top+.00014);
    for(let j=-Math.floor(b/.02);j<=b/.02;j++)pairs.push(-a,j*.02,top+.00014,a,j*.02,top+.00014);
    const grid=new T.BufferGeometry();
    grid.setAttribute("position",new T.Float32BufferAttribute(pairs,3));
    block.add(new T.LineSegments(grid,new T.LineBasicMaterial({color:gridInk,transparent:true,opacity:deep?.24:.34})));
  }
}
function dispose(group){
  const mats=new Set();
  group.traverse(o=>{
    if(o.geometry)o.geometry.dispose();
    if(o.material)for(const m of [].concat(o.material))mats.add(m);
  });
  mats.forEach(m=>m.dispose());
}
function background(light){
  const c=document.createElement("canvas");c.width=512;c.height=512;
  const ctx=c.getContext("2d"),g=ctx.createRadialGradient(228,188,4,240,230,355);
  g.addColorStop(0,light?"#ffffff":"#294054");
  g.addColorStop(1,light?"#dce9f1":"#0c1927");
  ctx.fillStyle=g;ctx.fillRect(0,0,512,512);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
function path(parent,tint){
  const curve=new T.BufferGeometry();
  // Include both endpoints at the finest published step (250 µs).
  curve.setAttribute("position",new T.Float32BufferAttribute(new Float32Array(2401*3),3));
  const material=new T.LineBasicMaterial({color:tint,transparent:true,opacity:.8,depthTest:false,depthWrite:false});
  const outline=new T.Line(curve,material);
  outline.frustumCulled=false;outline.renderOrder=5;parent.add(outline);
  let previous;
  return (trace,at)=>{
    if(previous!==trace){
      if(trace.length>curve.attributes.position.count)throw new Error("Path exceeds buffer");
      previous=trace;
      for(let i=0;i<trace.length;i++)curve.attributes.position.setXYZ(i,...trace[i].center);
      curve.attributes.position.needsUpdate=true;
    }
    curve.setDrawRange(0,at+1);
  };
}
const initial=[.61,1.21,1];
export function drag(canvas,onChange,read){
  let active;
  const apply=(azimuth,angle,scale)=>{
    const clip=(x,a,b)=>+Math.max(a,Math.min(b,x)).toFixed(5);
    const a=Math.atan2(Math.sin(azimuth),Math.cos(azimuth));
    onChange([clip(a,-Math.PI,Math.PI),clip(angle,.05,1.57),clip(scale,.35,4)]);
  };
  canvas.addEventListener("pointerdown",e=>{
    if(e.button!==0||!e.isPrimary)return;
    active={start:[e.clientX,e.clientY],pose:read()??initial};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove",e=>{
    if(!active||!canvas.hasPointerCapture(e.pointerId))return;
    const [x,y]=active.start,[a,b,c]=active.pose;
    apply(a-(e.clientX-x)*.009,b-(e.clientY-y)*.009,c);
  });
  canvas.addEventListener("lostpointercapture",()=>{active=null;});
  canvas.addEventListener("keydown",e=>{
    const [a,b,c]=read()??initial;
    const moves={ArrowLeft:[a+.13,b,c],ArrowRight:[a-.13,b,c],ArrowUp:[a,b-.13,c],ArrowDown:[a,b+.13,c],
      "+":[a,b,c*1.15],"-":[a,b,c/1.15],Home:initial};
    if(Object.hasOwn(moves,e.key)){e.preventDefault();apply(...moves[e.key]);}
  });
}
export const zoom=(v,mul)=>{
  const [a,b,z]=v.camera??initial;
  return [a,b,+Math.max(.35,Math.min(4,z*mul)).toFixed(5)];
};
export async function rig(canvas,side){
  const parts=await loadSurface();
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,alpha:false});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,6);
  camera.up.set(0,0,1);
  lightRig(scene);
  const tint=side?"#ffad5c":"#4ef4ce";
  const names=["world","load","left_ankle_pitch_link","left_ankle_roll_link"];
  const ankle=assemble(parts.filter(p=>names.includes(p.body)),names);
  scene.add(ankle.root);
  steelPost(ankle.bodies[1],tint);sole(ankle.bodies[3],tint);
  const launch=datum(scene,tint);
  const arrow=new T.ArrowHelper(V(1,0,0),V(0,0,0),.08,"#fce078",.018,.012);
  arrow.line.material.transparent=true;arrow.line.material.opacity=.92;
  scene.add(arrow);
  const tip=put(scene,new T.CylinderGeometry(.0022,.0022,1,8),simple("#ffe084"));
  const marker=put(scene,new T.SphereGeometry(.004,14,10),simple(tint,{depthTest:false,transparent:true}));
  marker.renderOrder=7;
  const dots=new T.Group();scene.add(dots);
  const trajectory=path(scene,tint);
  const land=new T.Group();scene.add(land);
  const dark=background(false),bright=background(true);
  let lastTheme,lastShape;
  const render=(trace,index,g,v,light)=>{
    const frame=trace[index],start=trace[0];
    if(!frame||!canvas.clientWidth||!canvas.clientHeight)return;
    if(lastTheme!==light||g!==lastShape){
      dispose(land);land.clear();ground(land,g,light);
      scene.background=light?bright:dark;
      lastTheme=light;lastShape=g;
    }
    ankle.update(frame.body,frame.quat,-3,-4);
    launch.position.fromArray(start.center);
    launch.quaternion.set(start.quat[9],start.quat[10],start.quat[11],start.quat[8]);
    trajectory(trace,index);
    marker.position.fromArray(frame.center);
    marker.visible=frame.slideM>.001;
    while(dots.children.length<frame.points.length){
      const ball=put(dots,new T.SphereGeometry(.0046,14,12),simple("#ff625e",{depthTest:false,transparent:true}));
      ball.renderOrder=8;
    }
    dots.children.forEach((dot,i)=>{
      dot.visible=i<frame.points.length;
      if(dot.visible)dot.position.fromArray(frame.points[i]);
    });
    const f=V(...frame.force,0),strength=f.length();
    tip.visible=arrow.visible=strength>1e-9;
    if(arrow.visible){
      f.normalize();
      const length=.055+strength*.0008;
      arrow.position.fromArray(frame.load).addScaledVector(f,.044);
      arrow.setDirection(f);arrow.setLength(length,.016,.013);
      tip.scale.y=length-.012;
      tip.position.copy(arrow.position).addScaledVector(f,tip.scale.y/2);
      tip.quaternion.setFromUnitVectors(V(0,1,0),f);
    }
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(renderer.getSize(new T.Vector2()).x!==w||renderer.getSize(new T.Vector2()).y!==h)renderer.setSize(w,h,false);
    const aspect=w/h,[az,angle,scale]=v.camera??initial;
    // Keep the moving sole and the load in view, preserving the same world
    // scale on both sides. Follow large falls only after they leave the stone.
    const focus=V(...frame.center).lerp(V(...frame.load),.37);
    const offset=V(...start.center).sub(V(...frame.center)).clampLength(0,.08);
    focus.addScaledVector(offset,.32);
    const high=.426*Math.max(1,1.08/aspect)/scale;
    camera.left=-high*aspect/2;camera.right=-camera.left;
    camera.top=high/2;camera.bottom=-camera.top;
    camera.position.copy(focus).addScaledVector(V(Math.sin(az)*Math.sin(angle),-Math.cos(az)*Math.sin(angle),Math.cos(angle)),1.85);
    camera.lookAt(focus);camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  };
  return {render};
}
