"""Leave one terrain family out of train, normalization and validation."""
import csv
import json
from pathlib import Path
import numpy as np
import torch
from g1_foothold import DATA, TERRAINS, sha
from train_g1_foothold import read_fit, fit_linear, fit_mlp, mlp, SEEDS
from report_g1_foothold import observation

OUT = DATA.parent / "unseen"
FAMILIES = ("edge", "gap", "rail", "island", "tiles", "ramp")


def generate():
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    raw, train, labels, layout = read_fit(DATA)
    family = np.concatenate([np.repeat(g["shape"]["name"], g["rows"]) for g in layout["groups"]])
    if set(family) != set(FAMILIES):
        raise ValueError("Unknown terrain")
    rows = [r for r in csv.DictReader((DATA/"support.csv").open())
            if r["stepUs"] == "2000" and r["controller"] == "AnkleUpright"]
    if [int(r["site"]) for r in rows] != list(range(2588)):
        raise ValueError("Site order")
    terrain = np.array([r["terrain"] for r in rows])
    raw_test = np.vstack([observation(g) for g in TERRAINS])
    flags = np.fromfile(DATA/"flags.bin", dtype=np.uint8).reshape(2, 4, 2588, 48)[0, 3]
    if not np.array_equal((flags == 0).sum(1), [int(r["holds"]) for r in rows]):
        raise ValueError("Flag mismatch")
    meta = dict(torch=str(torch.__version__), numpy=np.__version__, folds={},
                hashes={f:sha((DATA/f).read_bytes()) for f in
                        ["support.csv","fitting.bin","fitting.json","flags.bin"]})
    output = []
    for name in FAMILIES:
        keep = family != name
        split = train[keep]
        if split.sum() != 102400 or (~split).sum() != 5120:
            raise ValueError("Split counts")
        fit = raw[keep][split]
        mean, std = fit.mean(0).astype('f'), fit.std(0).astype('f')
        std[std < 1e-6] = 1
        def scale(a):
            return torch.from_numpy(((a.astype('f')-mean)/std).clip(-6, 6))
        x, y = scale(raw[keep]), torch.from_numpy(labels[keep])
        ids = np.flatnonzero((terrain == name) | (terrain == "flat"))
        test = scale(raw_test[ids])
        w,b = fit_linear(x[split], y[split])
        predictions = [(test @ torch.from_numpy(w)+float(b[0])).sigmoid().numpy()]
        for seed in SEEDS:
            weights, curve, _ = fit_mlp(x,y,split,"State",seed)
            model = mlp()
            with torch.no_grad():
                for p, a in zip(model.parameters(),weights,strict=True):
                    p.copy_(torch.from_numpy(a))
                predictions.append(model(test).sigmoid().numpy().ravel())
        meta["folds"][name] = dict(train=int(split.sum()),validation=int((~split).sum()),
            sites=len(ids)-4,trainIndex=sha(np.flatnonzero(keep & train).astype("<i4").tobytes()),
            validationIndex=sha(np.flatnonzero(keep & ~train).astype("<i4").tobytes()),
            normalization=sha(np.stack([mean,std]).astype("<f4").tobytes()))
        prior=float(y[split].double().mean())
        for j,i in enumerate(ids):
            r=rows[i]
            output.append([name,i,r["terrain"],r["yawDeg"],r["xMm"],r["yMm"],r["holds"],
                           prior,float(np.mean(raw_test[i,:28]>=-.030)),
                           *[float(p[j]) for p in predictions]])
        print(name,len(ids)-4,flush=True)
    with (OUT/"predictions.csv").open("w",newline="") as f:
        writer=csv.writer(f,lineterminator="\n")
        writer.writerow("excluded site terrain yaw xMm yMm holds prior coverage linear mlp1731 mlp17 mlp37".split())
        writer.writerows(output)
    meta["predictions"]=sha((OUT/"predictions.csv").read_bytes())
    (OUT/"folds.json").write_text(json.dumps(meta,indent=2)+"\n")


if __name__=="__main__":
    generate()
