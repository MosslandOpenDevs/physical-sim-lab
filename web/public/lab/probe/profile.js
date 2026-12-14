import * as threshold from "./protocol.js";
import * as scheduled from "../transfer/protocol.js";

// Both pages share the rendering and replay controls. Each keeps its own
// fixtures, compatible controller list, map spacing and experiment URL.
export const timed=globalThis.document?.documentElement.dataset.study==="transfer";
export const {clearances,offsets,policies,testTimes}=timed?scheduled:threshold;
export const columns=offsets.length;
export const mapSize=columns**2;
export const defaults=timed?
  {dxMm:3.75,dyMm:-.25,clearanceMm:.75,timeMs:13,a:"Fusion",b:"FusionMix",step:250}:
  {dxMm:1,dyMm:2,clearanceMm:.5,timeMs:15,a:"Dwell",b:"Sweep",step:2000};
export const names={
  Straight:"Straight",Snapshot:"Single sample",Dwell:"Dwell",Axial:"Axial only",Sweep:"Lateral probe",
  Ridge:"Ridge fit",Oracle:"Known offset",Repeat:"Repeat in place",
  Wrench:"Force + torque · fixed",WrenchMix:"Force + torque · mixed",
  Joints:"Joints · fixed",JointsMix:"Joints · mixed",Fusion:"All signals · fixed",FusionMix:"All signals · mixed",
};
export const heading=timed?"FR3 / JOINT SENSING":"FR3 / SIX-AXIS FORCE & TORQUE";
export const downloadName=timed?"fr3-transfer":"fr3-probe";
export const gapLabel=n=>n.toFixed(timed?3:2);
export const signed=n=>(n>0?"+":"")+n.toFixed(timed?2:1);
export const coordinates=(x,y)=>"X "+signed(x)+" mm · Y "+signed(y)+" mm";
