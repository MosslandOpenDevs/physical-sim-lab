import { createViewer } from "../view.js";
import { createReach } from "./physics.js";

const byId=id=>document.getElementById(id);
const yaw=byId("yaw"),post=byId("post"),reset=byId("reset"),status=byId("status");
const labels=["Column clearance","Tool position error","Tool angle error","Joint 3 angle"];

try {
  const response=await fetch("../assets/fr3-post.mjb");
  if (!response.ok) throw new Error(`FR3 model HTTP ${response.status}`);
  const reach=await createReach(new Uint8Array(await response.arrayBuffer()));
  const viewers=Object.fromEntries(["locked","free"].map(id=>{
    const viewer=createViewer(byId(`${id}-view`));
    viewer.load(reach[`${id}View`]);
    for (const label of labels) {
      const term=document.createElement("dt");
      term.textContent=label;
      byId(`${id}-metrics`).append(term,document.createElement("dd"));
    }
    return [id,viewer];
  }));
  function update() {
    byId("yaw-value").textContent=`${yaw.value}°`;
    byId("post-value").textContent=`${post.value} cm`;
    const result=reach.compare(Number(yaw.value)*Math.PI/180,Number(post.value)/100);
    for (const [id,viewer] of Object.entries(viewers)) {
      const {q,clearance,positionError,angleError}=result[id];
      byId(`${id}-outcome`).textContent=clearance<0?"Overlap":clearance<0.005?"Under 5 mm":"Clear";
      const values=[
        `${(clearance*1000).toFixed(1)} mm`,`${(positionError*1000).toFixed(2)} mm`,
        `${angleError.toFixed(3)}°`,`${(q[2]*180/Math.PI).toFixed(1)}°`,
      ];
      values.forEach((value,index)=>{byId(`${id}-metrics`).children[2*index+1].textContent=value;});
      viewer.showGoal(result.target,clearance<0);
      viewer.draw();
    }
  }
  let frame;
  for (const control of [yaw,post]) {
    control.addEventListener("input",()=>{
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(update);
    });
    control.disabled=false;
  }
  reset.disabled=false;
  reset.addEventListener("click",()=>{yaw.value=0;post.value=6;update();});
  update();
  status.textContent="MuJoCo 4.1.0 · inverse kinematics and collision distances";
} catch (error) {
  status.textContent="The FR3 simulation could not load. Try reloading in a WebGL 2 browser.";
  console.error(error);
}
