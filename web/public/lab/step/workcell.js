// Display-only details, measured in socket coordinates (millimetres). Neither
// the clearance calculation nor the contact model reads the rendered surfaces.
import * as T from "three";
import {RoundedBoxGeometry} from "../../vendor/RoundedBoxGeometry.js";
import {makeStage} from "../probe/stage.js";

const metal=(color,metalness=.35,roughness=.4)=>new T.MeshStandardMaterial({color,metalness,roughness});
const plain=color=>new T.MeshBasicMaterial({color});
function part(parent,geometry,material,x,y,z){
  const m=new T.Mesh(geometry,material);
  m.position.set(x,y,z);parent.add(m);return m;
}
function box(parent,material,size,x,y,z,r=0){
  const geometry=r?new RoundedBoxGeometry(...size,2,r):new T.BoxGeometry(...size);
  return part(parent,geometry,material,x,y,z);
}
function round(parent,material,radius,height,x,y,z,n=32){
  const m=part(parent,new T.CylinderGeometry(radius,radius,height,n),material,x,y,z);
  m.rotation.x=Math.PI/2;
  return m;
}
const texture=(width,height,draw)=>{
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=height;
  draw(canvas.getContext("2d"),width,height);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
};
function reflector(){
  // Small photographic soft boxes in a studio reflection map.
  const map=texture(256,128,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,"#ccccd4");g.addColorStop(.43,"#5d7590");g.addColorStop(.55,"#142639");
    g.addColorStop(.74,"#52687b");g.addColorStop(1,"#263849");
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(const [x,y,width,height] of [[12,19,47,43],[63,19,4,43],[169,32,69,26],[225,70,16,31],[125,10,16,82]]){
      c.fillStyle="#f2f7ff";c.fillRect(x,y,width,height);
    }
  });
  map.mapping=T.EquirectangularReflectionMapping;
  return map;
}
function ruler(){
  const map=texture(104,800,(c,w,h)=>{
    c.fillStyle="#162e40";c.fillRect(0,0,w,h);
    c.font="bold 27px ui-monospace,monospace";c.textAlign="right";c.textBaseline="middle";
    for(let i=0;i<=30;i++){
      const y=h*(i+1)/32;
      c.fillStyle=i===24?"#ffbe69":i%5?"#8cabbf":"#e7f6ff";
      c.fillRect(0,y-2,i===24?104:i%5===0?44:21,i%5===0?5:3);
      if(i%5===0)c.fillText(i,98,y);
    }
  });
  return new T.MeshBasicMaterial({map});
}

function instrument(side){
  return ({part:frame,world,close,plug,walls,marker,bench,plate,post})=>{
    const env=reflector();
    close.environment=world.environment=env;
    close.environmentIntensity=1.12;
    world.environmentIntensity=.76;
    const silver=metal(0xb0c8d6,.74,.26);
    const navy=metal(0x132a3a,.48,.34);
    const steel=metal(0x476581,.58,.32);
    const socket=metal(0x304f68,.56,.31);
    const accent=metal(side?0xff9947:0x24b4a6,.27,.32);
    const signal=plain(side?0xffb05c:0x50efce);
    const gold=metal(0xe4a24c,.62,.28);
    const edge=plain(0xe4c083);
    const black=plain(0x101820);
    const markerRing=part(frame,new T.TorusGeometry(1,.065,6,32),plain(0xff717d),0,0,0);
    markerRing.material.depthTest=false;markerRing.material.transparent=true;markerRing.renderOrder=6;
    marker.material.color.set(0xff5469);
    marker.scale.setScalar(.71);
    function finish(mesh,material,radius){
      const {width,height,depth}=mesh.geometry.parameters;
      mesh.geometry.dispose();
      mesh.geometry=new RoundedBoxGeometry(width,height,depth,2,radius);
      mesh.material.dispose();mesh.material=material;
      // Preserve the thin depth stripe, remove the original flat box outline.
      if(mesh.children[0]?.isLineSegments)mesh.children[0].visible=false;
    }
    finish(plug,gold,.047);
    // A narrow stripe marks 24 mm from the tip. The upper bands are decorative.
    const band=(z,h,mat)=>box(plug,mat,[10.024,10.024,h],0,0,z,.035);
    band(-4,.27,navy);
    band(-11,.22,edge);
    band(-12,.46,navy);
    band(-12.7,.18,edge);
    band(-17.8,2.1,accent);
    for(const sign of [-1,1]){
      for(let i=0;i<3;i++)box(plug,navy,[.36,.05,2.75],sign*(3.95-i*.68),5.006,-14.7);
    }
    // Illustrated tool holder behind the modelled 10 × 10 × 40 mm box.
    box(plug,navy,[13.5,13.5,2.4],0,0,-21.3,.52);
    round(plug,silver,8.6,2,0,0,-23.38);
    round(plug,navy,7.7,3,0,0,-25.86);
    round(plug,signal,7.78,.35,0,0,-25.5);
    round(plug,steel,9.65,3.1,0,0,-28.84);
    round(plug,silver,9.65,.45,0,0,-30.25);
    round(plug,navy,6,15,0,0,-38);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      round(plug,navy,.71,.25,7.82*Math.cos(a),7.82*Math.sin(a),-30.51,8);
    }
    function screw(parent,x,y,z){
      round(parent,navy,1.47,.15,x,y,z);
      round(parent,silver,1.17,.25,x,y,z-.08);
      round(parent,black,.62,.13,x,y,z-.198,6);
    }
    for(const {wall,axis,sign} of walls){
      finish(wall,socket,.075);
      if(axis){
        box(wall,steel,[25.96,5.93,.62],0,0,-14.67,.07);
        box(wall,signal,[7,.34,.025],0,-.22,-15.018);
        continue;
      }
      for(const y of [-9,9])screw(wall,0,y,-15.02);
      // Off-axis ribs end at the front cut plane and leave the opening unobscured.
      box(wall,steel,[.87,23,28.5],sign*3.33,-.55,.5,.18);
      for(const z of [-10.4,-9.45,-8.5,10.4,11.3]){
        box(wall,navy,[.07,23.3,.31],sign*3.8,-.55,z);
      }
      box(wall,silver,[5.9,.18,29.8],0,13,0,.07);
      box(wall,navy,[4.7,.21,27.7],0,13.08,0,.05);
      box(wall,accent,[1.1,.06,27.6],sign*1.63,13.2,0);
      for(const z of [-11.65,11.65]){
        const locked=round(wall,silver,.92,.18,-.43*sign,13.26,z);
        locked.rotation.x=0;
        const recess=round(wall,navy,.41,.22,-.43*sign,13.32,z,6);
        recess.rotation.x=0;
      }
      box(wall,signal,[1.3,.11,3],-1.9*sign,13.23,9);
      for(let i=0;i<=6;i++)box(wall,silver,[.12,1.85,.07],-2.83*sign,0,-15+i*5+.06);
    }
    const scale=part(frame,new T.PlaneGeometry(4.5,32),ruler(),15.5,12.9,15);
    scale.rotation.x=-Math.PI/2;
    const support=box(frame,navy,[37,35,2.7],0,0,31.45,.6);
    box(support,steel,[36.4,34.5,.36],0,0,1.24,.17);
    for(const x of [-15.2,15.2])for(const y of [-14.4,14.4])screw(frame,x,y,30.08);
    for(const x of [-7.6,7.6])box(frame,accent,[5,.25,.8],x,17.51,31.36);
    const surround=part(frame,new T.RingGeometry(21.7,22.1,84),signal,0,0,30.01);
    surround.material.side=T.DoubleSide;
    surround.material.transparent=true;surround.material.opacity=.45;
    bench.material.color.set(0x263447);post.material.color.set(0x3c576c);
    plate.material.color.copy(accent.color);
    return {
      home:{cut:[39,41,99],arm:[1.12,-1.07,.89]},
      zoom:{cut:1.04,arm:1.03},
      theme(light){
        socket.color.set(light?0x44617b:0x304f68);
        bench.material.color.set(light?0x647789:0x263447);
        scale.material.color.set(light?0xe1e7ed:0xffffff);
      },
      update(run,index,clearance,view){
        if(view!=="cut")return;
        // The wall spans 30 mm along the axis. Leave the entire depth scale
        // visible at the resting camera angle for either A/B outcome.
        frame.position.y+=9;
        const s=run.trace[index];
        markerRing.visible=s.load>.05&&!!s.point;
        if(markerRing.visible){
          markerRing.position.copy(marker.position);
          markerRing.scale.setScalar(1.25+Math.min(2.2,Math.sqrt(s.load)*.16));
          markerRing.material.opacity=.84;
        }
      },
    };
  };
}
export function stage(element,side,orbit){
  return makeStage(element,orbit,instrument(side));
}
