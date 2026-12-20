"""Separate 48-run FR3 clearance pilot. Original scores remain frozen."""
import csv
from itertools import product
import numpy as np
import torch
from shape_policy import load_policies
from shape_protocol import SITE,FAMILIES,sha
from study_fr3_sampling import Instrument

OUT=SITE/"pilot"
CASES=list(product(FAMILIES,(.55,.85),(-1.6,1.6)))
def generate():
    torch.set_num_threads(1)
    rig=Instrument(250)
    policies=load_policies(SITE/"fits")
    runs,phases=[],[]
    for family,c,x in CASES:
        packet=rig.observe(family,c,x,0,"probe").astype("<f4")
        # Reconstruct all four inner faces from MuJoCo transforms and actual box widths.
        for geom,(_,dim,sign) in rig.walls.items():
            normal=rig.start.geom_xmat[geom].reshape(3,3)[:,dim]
            half=sign*((rig.start.geom_xpos[geom]-rig.origin)@normal)-rig.m.geom_size[geom,dim]
            measured=half*1000-5*np.abs((rig.rotation.T@normal)[:2]).sum()
            if abs(measured-c)>1e-8:
                raise ValueError((family,c,measured))
        for signals,freeze in product(("joints","both"),(0,50)):
            policy=policies[f"{family}-straight-{signals}-17"]
            shift=policy.predict(packet,freeze)
            result=rig.finish(shift)
            i=len(runs)
            force=rig.dense_force
            np.testing.assert_array_equal(force[::8],rig.load)
            if signals=="joints":
                if freeze:
                    assert result==previous and np.array_equal(force,stored) and np.array_equal(q,rig.q)
                else:
                    previous,stored,q=result,force.copy(),rig.q.copy()
            runs.append(dict(id=i,family=family,c=c,x=x,signals=signals,freeze=freeze,
                             packet=sha(packet.tobytes()),**result))
            for phase in range(8):
                series=force[phase::8]
                peak=int(series.argmax())
                phases.append(dict(id=i,phaseUs=phase*250,peakN=series[peak],
                                   peakUs=(peak*8+phase)*250 if series[peak] else None))
            assert max(p["peakN"] for p in phases[-8:])==force.max()
        print(family,c,x,[r['outcome'] for r in runs[-4:]],flush=True)
    for name,rows in [('runs',runs),('phases',phases)]:
        with (OUT/(name+'.csv')).open("w",newline="") as f:
            writer=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)

if __name__=="__main__":
    generate()
