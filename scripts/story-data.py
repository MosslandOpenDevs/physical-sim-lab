"""Regenerate the article's visual comparisons from archived simulation runs."""
import csv
import json
import statistics
from pathlib import Path
root=Path(__file__).resolve().parents[1]/"web"/"public"
replay=json.loads((root/"explore/reels/insert.json").read_text())["frames"]
shots=[[int(t),float(a.split()[0]),float(b.split()[0])] for t,a,b in replay]
assert shots[-1]==[2000,24.8,.54] and len(shots)==42
studies={}
with (root/"lab/study.csv").open() as f:
    for row in csv.DictReader(f):
        key=(int(row["timeMs"]),round(float(row["offset"])*10),row["controller"])
        assert key not in studies
        studies[key]=[float(row[n]) for n in ("depthMm","lateralMm","peakN")]+[int(row["state"]=="Seated")]
assert len(studies)==606
counts=[0,0]
grid={}
for t in (10,20,30):
    cells=[]
    for x in range(-50,51):
        a,b=[studies[t,x,m] for m in ("Direct","Search")]
        for k,q in enumerate([a,b]):
            counts[k]+=q[3]
            assert q[3]==int(q[0]>=24 and q[1]<=2)
        cells.append([*[round(q,6)for q in a[:3]],a[3],*[round(q,6)for q in b[:3]],b[3],int(b[2]>a[2]+.001)])
    grid[t]=cells
band=[q for r in grid.values() for i,q in enumerate(r) if 20<=abs(i-50)<=26]
assert len(band)==42 and sum(q[8] for q in band)==23
assert sum(q[6]>q[2] for r in grid.values() for q in r)==23
assert counts==[123,303]
assert [sum(p[8]for p in row)for row in grid.values()]==[4,8,11]
assert [round(statistics.median(p[n]for p in grid[30]),1)for n in (2,6)]==[37.6,59.6]
assert [round(grid[20][i][0],2)for i in [82,83]]==shots[-1][1:]
assert round(grid[20][82][1],2)==2.33
(root/"why-data.js").write_text("// lab/study.csv and explore/reels/insert.json. See scripts/story-data.py.\nwindow.storyData="+json.dumps({"shots":shots,"grid":grid},separators=(',',':'))+";\n")
