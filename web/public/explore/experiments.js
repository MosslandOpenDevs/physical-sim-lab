const robot="Robotics", industry="Industry", building="Buildings", basics="Fundamentals";
const dynamics="Dynamics", pose="Kinematics", rules="Rules", energy="Analytical";

const local=[
  [robot,dynamics,"Go2 landing","How fast can the quadruped recover from a tilted drop?","robots/landing/","go2-landing",true],
  [robot,dynamics,"Go2 landing grid","Test 780 releases with one controller. Find the first contact that changed a score.","robots/landing-grid/","go2-grid",true],
  [robot,dynamics,"G1 walking","Track 1.00 m/s without falling. Compare speed RMSE on the leaderboard.","robots/g1/#leaderboard","g1-walking-challenge",true],
  [robot,pose,"FR3 column insertion","Plan an elbow detour and measure clearance along the route.","robots/insertion/","fr3-column-insertion",true],
  [robot,dynamics,"G1 low-grip recovery","Cross four slippery courses with different gait parameters.","robots/slip/#leaderboard","g1-low-grip-recovery",true],
  [industry,dynamics,"Cable insertion","Pair alignment and slack settings from a grid of 437 trials.","cable/","rack-cable-cutaway"],
  [industry,dynamics,"Cable retry","Withdraw and correct the plug after wall contact.","retry/","cable-retry-compare"],
  [robot,dynamics,"Go2 stair dynamics","Compare foot placement schedules under gravity at three riser heights.","robots/stairs-dynamics/","go2-stair-dynamics"],
  [robot,dynamics,"G1 speed tracking","Change the walking speed command with a fixed policy.","robots/g1/","g1-speed-tracking"],
  [robot,dynamics,"Open Robot Bench","Run live actuation and contact tests with Go2 and FR3.","robots/","open-robot-bench"],
  [robot,pose,"FR3 obstacle reach","Compare reachable poses with joint 3 locked and free.","robots/reach/","fr3-obstacle-reach"],
  [robot,pose,"Go2 stair clearance","Inspect foot overlap on a prescribed path across three steps.","robots/stairs/","go2-stair-ascent"],
  [robot,dynamics,"FR3 socket","Inspect the wrist and plug at four target offsets.","robots/socket/","fr3-contact-insertion"],
  [industry,dynamics,"Cart delivery","Control a loaded cart at a doorway. Only cart and cargo dynamics are simulated.","robots/cart/","humanoid-cart-delivery"],
  [industry,rules,"Parcel transfer","Compare fixed and updated grasps after scripted slips.","parcel/","parcel-dock"],
  [robot,rules,"Hotel housekeeping","Release a snagged sheet corner and try a second grasp.","housekeeping/","housekeeping"],
  [robot,energy,"Robot barista","Measure spillage from the overlap of the cup and stream.","barista/","barista-compare"],
  [robot,rules,"Obstacle arena","Trade course time against a hurdle fall threshold.","arena/","obstacle-arena"],
  [building,energy,"Self-shadow","Trace window exposure and room cooling with a neighboring wing.","solar/","building-self-shadow"],
  [building,energy,"Overhang depth","Follow the sun patch across the floor and compare peak cooling.","daylight/","overhang-daylight"],
  [building,rules,"HVAC and smoke control","Compare normal and stuck dampers in an illustrative sequence.","fire/","hvac-smoke-control"],
  [building,energy,"Vestibule airflow","Open a door and track modeled air exchange and pressure.","door/","vestibule-door"],
];
const live=[
  [basics,"Single-cube drop","drop-test","Follow the cube from free fall through first contact to rest."],
  [basics,"Two-cube stack","stack-test","Watch the blue cube land on the orange one and settle."],
  [basics,"Incline friction","ramp-test","Release two cubes on the same slope. Which one slips?"],
  [industry,"Robot tray push","robot-tray","Watch a gantry lower the tool and push a tray into a dock."],
  [industry,"Data-center cable","rack-cable","Follow the bend in the cable as a robot pushes the plug into a rack."],
  [industry,"Cable presets","rack-cable-cases/interactive","Adjust socket alignment and cable slack with the actuator sliders."],
  [industry,"Wafer transfer","wafer-transfer","Follow a wafer from the transfer blade onto two receiving pads."],
  [industry,"Automotive fixture fit","fixture-fit","Shift a panel by 37 mm and see where its pins catch on the fixture."],
];
export const experiments=[
  [robot,dynamics,"FR3 unseen sockets","Reverse the offset. See when a wrist sensor helps or hurts on a new socket shape.","lab/shapes/","fr3-shapes"],
  [robot,dynamics,"Go2 contact margins","At a 0.95 mm cutoff, rescoring passes and a new simulation fails. Follow the gap in 2 ms steps.","robots/landing-grid/margins/","go2-margins"],
  [robot,dynamics,"FR3 wrist signal","Restore one missing wrist reading. Watch both robots try again or score your own predictions.","lab/wrist/","fr3-wrist"],
  [robot,dynamics,"FR3 inference budget","Guide a plug by touch. Compare one prediction with sixteen and replay a sensor freeze.","lab/step/","fr3-step"],
  [robot,dynamics,"G1 ankle support","Try a landing on seven terrains. Shift the height sensor and compare predicted and observed support.","robots/foothold/","g1-foothold"],
  [robot,dynamics,"G1 timing lab","Step forward 2 ms and watch one ankle lose support. Change the control period without changing the physics step.","robots/foothold/clocks/","g1-clocks"],
  [robot,dynamics,"G1 balance map","Apply the same impulse at different points in a stride. Compare 4,096 pushes and inspect foot loads.","robots/balance/","g1-balance"],
  [robot,dynamics,"G1 feedback replay","Compare the same walk with saved torques, saved targets and full feedback. Find the first millimeter of drift.","robots/balance/feedback/","g1-feedback"],
  [robot,dynamics,"FR3 sensor transfer","Compare joint signals, wrist sensing and both together at an unseen integration step.","lab/transfer/","transfer"],
  [robot,dynamics,"FR3 contact probe","Change the socket position and compare seven controllers using six-axis sensor traces.","lab/probe/","probe"],
  [robot,dynamics,"FR3 insertion microscope","Compare 909 trials, scrub contact loads and export joint trajectories.","lab/","microscope"],
  [robot,dynamics,"FR3 contact policy test","Test fixed, affine and flow matching corrections on unseen offsets and biased observations.","lab/?study=policy","policy"],
  [robot,dynamics,"FR3 tilt and friction atlas","Find where policies change rank under wrist tilt and sliding friction across 6,390 rollouts.","lab/?study=stress","atlas"],
  [robot,dynamics,"Go2 landing map","Compare two PD controllers at 780 release poses and inspect each foot at 2 ms intervals.","robots/recovery/","go2-recovery"],
  ...local,
].map(([domain,method,title,description,path,art,challenge=false])=>({
  id:art,domain,method,title,description,url:"../"+path,art:"art/"+art+".webp",challenge,
})).concat(live.map(([domain,title,scene,description])=>({
  id:"mjcf-"+scene.split("/").pop(),domain,method:dynamics,title,description,
  url:"https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/"+scene+".xml",
})));
