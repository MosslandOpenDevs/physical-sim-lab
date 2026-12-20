"""Rebuild issue 03 with Python 3.11+, standard library only."""
import csv
import hashlib
import io
import json
import sys
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

here = Path(__file__).resolve().parent
public = here.parents[1] / 'web/public'
dest = public / 'reports/03'
site = 'https://mosslandopendevs.github.io/physical-sim-lab/'
sources = {
    'go2/reference.csv':'robots/landing-grid/data/reference.csv',
    'go2/example.csv':'robots/landing-grid/data/example.csv',
    'g1/predictions.csv':'robots/foothold/unseen/predictions.csv',
    'g1/scores.csv':'robots/foothold/unseen/scores.csv',
    'g1/folds.json':'robots/foothold/unseen/folds.json',
    'g1/flags.bin':'robots/foothold/data/flags.bin',
    'g1/rigs.json':'robots/foothold/data/rigs.json',
    'fr3/runs.csv':'lab/shapes/pilot/runs.csv',
    'fr3/phases.csv':'lab/shapes/pilot/phases.csv',
    'fr3/clocks.csv':'lab/shapes/pilot/clocks.csv',
}
files = {key:(public / path).read_bytes() for key,path in sources.items()}
def table(name):
    return list(csv.DictReader(io.StringIO(files[name].decode())))

entries = []
def add(study, key, family, a, b, unit, state_a, state_b, src_a, src_b, path):
    entries.append([study,key,family,a,b,unit,state_a,state_b,src_a,src_b,site+path])

for i,(a,b) in enumerate(zip(table('go2/reference.csv'),table('go2/example.csv'),strict=True)):
    h,r = a['baseCm'],a['rollDeg']
    assert (h,r)==(b['baseCm'],b['rollDeg'])
    times=[int(q['stableMs']) for q in [a,b] if q['stableMs']]
    hits=[int(q['nonFootMs']) for q in [a,b] if q['nonFootMs']]
    ms=min(hits or times or [3000])
    add('go2',i,h+'cm '+r+'°',a['stableMs'],b['stableMs'],'ms',a['failure'] or 'pass',b['failure'] or 'pass',
        f'go2/reference.csv:{i+2}',f'go2/example.csv:{i+2}',
        f'robots/landing-grid/?base=reference&preset=example&height={h}&roll={r}&ms={ms}#compare')

flags=files['g1/flags.bin']
def supported(i,d):
    return flags[(3*2588+i)*48+d]==0

points={}
groups={}
for line,r in enumerate(table('g1/predictions.csv'),2):
    if r['terrain']=='flat':
        continue
    i=int(r['site'])
    assert sum(supported(i,d) for d in range(48))==int(r['holds'])
    points[i]=(r,line)
    groups.setdefault((r['terrain'],r['yaw']),[]).append(i)
for i,(r,line) in points.items():
    family,yaw=r['terrain'],r['yaw']
    holds=int(r['holds'])
    j={505:489,489:505}.get(i) or max(groups[family,yaw],key=lambda j:abs(int(points[j][0]['holds'])-holds))
    d=29 if i in (489,505) else next((d for d in range(48) if supported(i,d)!=supported(j,d)),0)
    add('g1',i,family,100*float(r['mlp1731']),100*holds/48,'%',yaw,holds,
        f'g1/predictions.csv:{line}',f'g1/flags.bin:{(3*2588+i)*48}',
        f'robots/foothold/?a={i}&b={j}&d={d}&seed=1731&us=2000&k=3&mode=sites&ms={510 if i in (489,505) else 600}#stage')

runs=table('fr3/runs.csv')
for i in range(12):
    a,b=runs[4*i+2:4*i+4]
    assert a['packet']==b['packet'] and [a['freeze'],b['freeze']]==['0','50'] and a['signals']==b['signals']=='both'
    add('fr3',i,a['family']+' '+a['c']+' '+a['x'],a['peakContactN'],b['peakContactN'],'N',a['outcome'],b['outcome'],
        f'fr3/runs.csv:{4*i+4}',f'fr3/runs.csv:{4*i+5}',f'lab/shapes/pilot.html?case={i}&mode=sensor&phase=0&ms=4000')

assert len(entries)==len(set(e[-1] for e in entries))==3376
buf=io.StringIO()
writer=csv.writer(buf,lineterminator='\n')
writer.writerow('study id condition a b unit detail_a detail_b source_a source_b replay'.split())
writer.writerows(entries)
files['index.csv']=buf.getvalue().encode()
files['README.md']=(here/'README.md').read_bytes()
files['sources.json']=(json.dumps(sources,indent=2)+'\n').encode()
files['SHA256SUMS']=''.join(hashlib.sha256(v).hexdigest()+'  '+k+'\n' for k,v in sorted(files.items())).encode()
archive=io.BytesIO()
with ZipFile(archive,'w') as z:
    for k,v in sorted(files.items()):
        z.writestr(ZipInfo(k),v,compress_type=ZIP_DEFLATED)
if '--check' in sys.argv:
    assert (dest/'index.csv').read_bytes()==files['index.csv']
    with ZipFile(dest/'data.zip') as z:
        assert sorted(z.namelist())==sorted(files)
        for k,v in files.items():
            assert z.read(k)==v,k
else:
    (dest/'index.csv').write_bytes(files['index.csv'])
    (dest/'data.zip').write_bytes(archive.getvalue())
print(len(entries),'linked rows;',len(files),'archive files')
