"""Repeat the pilot with faster command updates or coarser integration only."""
import csv
from itertools import product

import mujoco as mj
import numpy as np
import torch

from fr3_clearance import CASES, OUT
from shape_policy import load_policies
from shape_protocol import SITE, sha
from shape_physics import Socket, contact


class Midpoint(Socket):
    """A second command halfway between the original 2 ms knots. Keep the logger at 2 ms."""
    def tick(self, d, commands, start, bias):
        assert self.us == 250
        for j, ctrl in enumerate(commands):
            i = start+j
            self.q[i], self.vel[i], self.target[i] = d.qpos, d.qvel, ctrl
            following = commands[j+1] if j+1 < len(commands) else (ctrl if start else self.planner.at42)
            for half in (0,1):
                d.ctrl[:] = ctrl if not half else .5*(ctrl+following)
                d.qfrc_applied[:] = bias
                mj.mj_step(self.m,d)
                bias[:] = d.qfrc_bias
                if not half:
                    self.centres[i] = d.geom_xpos[self.plug]
                    self.bases[i] = d.geom_xmat[self.plug].reshape(3,3)
                    self.wrench[i] = d.sensordata
                    self.active[i], self.load[i] = (contact(self.m,d,self.plug,self.walls,self.contact_force)
                                                    if d.ncon else (False,0.))
                mj.mj_step(self.m,d,nstep=3)


def generate():
    torch.set_num_threads(1)
    policies=load_policies(SITE/"fits")
    with (OUT/"runs.csv").open() as f:
        baseline=list(csv.DictReader(f))
    rows=[]
    for rig,period in [(Socket(250),2000),(Midpoint(250),1000),(Socket(500),2000)]:
        for family,c,x in CASES:
            packet=rig.observe(family,c,x,0,"probe").astype("<f4")
            for signals,freeze in product(("joints","both"),(0,50)):
                i=len(rows)%48
                policy=policies[f"{family}-straight-{signals}-17"]
                result=rig.finish(policy.predict(packet,freeze))
                rig.check_clock()
                if signals=="joints":
                    if freeze:
                        assert previous==result
                    previous=result
                r=dict(id=i,family=family,c=c,x=x,signals=signals,freeze=freeze,
                       packet=sha(packet.tobytes()),**result)
                if rig.us==250 and period==2000:
                    assert {k:str(v) if v is not None else "" for k,v in r.items()}==baseline[i]
                rows.append(dict(integrationUs=rig.us,commandUs=period,**r))
        print(rig.us,period,len(rows),flush=True)
    with (OUT/"clocks.csv").open("w",newline="") as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


if __name__=="__main__":
    generate()
