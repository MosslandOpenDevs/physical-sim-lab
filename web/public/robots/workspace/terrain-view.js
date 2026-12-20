import * as T from "three";
import {profile,ground} from "./courses.js";

export function courseLayer(world,floor,accent){
  floor.position.z=-.102;
  const decks=[0,1,2].map(i=>{
    const deck=new T.Mesh(new T.BoxGeometry(1,5,.08),new T.MeshStandardMaterial({roughness:.68}));
    deck.receiveShadow=true;
    const edge=new T.LineSegments(new T.EdgesGeometry(deck.geometry),new T.LineBasicMaterial({color:accent}));
    deck.add(edge);
    world.add(deck);
    return deck;
  });
  const grid=new T.GridHelper(5,20,0x7196a9,0x53778a);
  grid.rotation.x=Math.PI/2;
  grid.position.set(-1.01,0,.001);
  world.add(grid);
  const marks=new T.Group();
  world.add(marks);
  const strips=[];
  const paint=new T.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.55});
  for(let i=0;i<=17;i++){
    const stripe=new T.Mesh(new T.PlaneGeometry(i%5===0?.016:.007,5),paint);
    marks.add(stripe);strips.push(stripe);
  }
  const vectors=[0,1].map(()=>{
    const arrow=new T.ArrowHelper(new T.Vector3(0,0,1),new T.Vector3(),.3,accent);
    world.add(arrow);return arrow;
  });
  const hit=new T.Mesh(new T.SphereGeometry(.032,20,12),
    new T.MeshBasicMaterial({color:"#ff467a",depthTest:false}));
  hit.renderOrder=20;
  world.add(hit);
  let current;
  return (run,frame,circles,projection)=>{
    const {course,series:s,contact}=run;
    hit.visible=run.summary.hit!==null&&Math.abs(frame*2-run.summary.impact)<=50;
    if(hit.visible)hit.position.fromArray(run.summary.hit.point);
    if(current!==course){
      current=course;
      const layers=profile(course);
      layers.forEach(({length,x,z,pitch},i)=>{
        const d=decks[i];
        d.scale.x=length;
        d.position.set(x,0,z);
        d.rotation.y=pitch;
        const colors={flat:0x496576,slick:0x217ca0,ramp:0x25867b,stairs:0xba7144,dip:0x705aa4};
        d.material.color.setHex(i===1?colors[course.type]:0x405568);
      });
      const p=layers[1];
      marks.position.set(p.x,0,p.z);marks.rotation.y=p.pitch;
      strips.forEach((s,i)=>s.position.set(p.length*(i/17-.5),0,.041));
    }
    const x=s.pelvisX[frame],y=s.pelvisY[frame];
    projection.position.set(x,y,ground(course,x,y)+.005);
    projection.rotation.y=course.type==="ramp"&&x>1.5&&x<3.2?-Math.atan(course.level/1.7):0;
    for(let j=0;j<2;j++){
      const f=(j?s.rightN:s.leftN)[frame],c=circles[j],a=vectors[j];
      a.visible=c.visible=f>1;
      if(!c.visible)continue;
      c.position.fromArray(contact,6*frame+j*3);
      c.position.z+=.009;
      c.rotation.y=course.type==="ramp"&&c.position.x>1.5&&c.position.x<3.2?-Math.atan(course.level/1.7):0;
      c.scale.setScalar(.13*Math.sqrt(Math.min(f,800)/400));
      a.position.copy(c.position);
      a.setLength(Math.min(.7,f/1000),Math.min(.06,f/3000),Math.min(.045,f/4000));
    }
  };
}
