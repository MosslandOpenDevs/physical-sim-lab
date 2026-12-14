# FR3 simulation data card

[Browse files and hashes](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/) · [Download the archive](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/fr3-research.zip) · [Source and model builders](https://github.com/MosslandOpenDevs/physical-sim-lab)

The archive contains **12 CSV tables, 5 model weight files and 16,605 trial rows** from a simulated FR3 insertion task. The files cover repeated physical conditions and related controller variants. Row counts do not measure independent observations. There are no physical robot measurements or personal data in the bundle.

[![FR3 library listing paired data, training examples and checksum downloads.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/fr3-library.png)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/)

## Choose a table

| File | Rows | Use |
| --- | ---: | --- |
| `study.csv` | 606 | Direct and contact-triggered search on 303 matched settings |
| `feedback/continuous.csv` | 303 | Change only the withdrawal start waypoint |
| `feedback/train.csv` | 186 | Privileged teacher rollouts, including three with no trigger |
| `feedback/test.csv`, `feedback/bias.csv` | 300 each | Matched nominal and biased policy tests |
| `stress/sweep-{15,50,100}.csv` | 2,130 each | Wrist tilt and friction changes, three policies |
| `seeds/flow-{17,37,79,101}.csv` | 2,130 each | Additional trained networks on the same stress grid |

The original Flow network uses seed 1731. Its weights and affine coefficients are in `feedback/weights.json`. Recover its stress outcomes by selecting `controller == "Flow"` from the three stress tables. The additional networks have matching CSV and JSON filenames. Match by friction, tiltDeg, timeMs and offset. The seed changes training randomness. It does not randomize the physics.

## Interpretation

The plug is a rigid 10 mm square and the socket is a 14 mm square opening. The arm uses joint position actuators and model bias compensation. Each 4 s rollout uses 2 ms simulation steps. Seating requires ≥24 mm final tip depth and ≤2 mm lateral error. The stress tables additionally require the last 0.20 s to remain seated for the `held` flag. Blank fields indicate absent events or unused sensors. Peak load sums plug contact normals at each step. Normal impulse sums those loads over time.

Nominal and biased tables reuse the same grid. The unit-friction, zero-tilt stress slice overlaps nominal tests. Repeated seeds share 183 training examples. Keep these groups intact when constructing a new split. The teacher knows the true relative offset. The learned policies use simulated contact features. No results establish real-world success rates, component strength or calibrated forces.

Read the detailed [insertion protocol](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/insertion.md), [training recipe](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/feedback.md) and [stress protocol](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/stress.md). Use the browser to download full A/B time series. The archive stores summaries and weights. It excludes the robot binary, engine, screenshots and raw traces.

## Verify an extracted archive

Run this from the extracted folder with Python 3. The manifest lists file sizes, SHA-256 values, CSV column names, row counts, time step, engine and robot model hash. The separate SHA256SUMS file on the website covers the ZIP archive.

```python
from pathlib import Path
import hashlib, json

manifest = json.loads(Path("manifest.json").read_text())
for item in manifest["files"]:
    payload = Path(item["path"]).read_bytes()
    assert len(payload) == item["bytes"]
    assert hashlib.sha256(payload).hexdigest() == item["sha256"]
    if "rows" in item:
        assert len(payload.splitlines()) - 1 == item["rows"]
print(manifest["rows"], "rows verified")
```
