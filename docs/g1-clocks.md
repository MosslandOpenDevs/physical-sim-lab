# G1 timing lab

[Run the comparison](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/) · [Data library](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv#viewer) · [Download ZIP](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/data/g1-clocks.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/data/SHA256SUMS) · [Repository](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/README.md)

**Does a faster controller help the foot stay supported?** On one fixed set of 124,224 simulated drops, the controller that updates every 2 ms has 50 more passes at 598 ms. Two milliseconds later the controller that updates every 0.25 ms has 84 more. Both runs advance the physics every 0.25 ms. Moving the observation time alone reverses the lead.

[![Two ankle drops on offset slabs with a one-point and a five-point contact at 600 ms.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-clocks-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/)

## Three ways to inspect the result

1. **Step through the last 2 ms.** Start at [598 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?value=598). Advance one physics step at a time or pick a column in the 21 checks. The badge above each ankle reports the recorded result for the selected rule. The moving sole, contact diagram and force readings follow the replay cursor. A change of cursor alone leaves the rule in place.
2. **Find a counterexample.** On [the rail](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?site=343&d=24&a=6&b=5) only A passes. On [the ledge](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?site=13&d=23&a=6&b=5&span=whole&metric=maximum) both have a triangle at 600 ms, but A has travelled 42.893 mm since first contact and B at most 38.721 mm. Change the metric to see the torque commands held between updates.
3. **Audit a disagreement.** In [the timing matrix](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/#grid), choose a row and column. Replay an A-only or B-only case, or choose a disagreement by number. At [site 415](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?site=415#check), 300 of 336 combinations have both passes and failures during the last 21 checks. Pick a load, then recompute the 336 drops on your device. The 7,056 masks and any discrepancies can be saved as JSON.

These examples were selected after the sweep. The opening placement is 1879, yaw 30°, load 13. Both centres travel less than 0.74 mm from first contact. Yet A passes 20 out of 21 checks and fails the last, while B passes all 21.

## Experiment and scope

Study `g1-ankle-clocks-v1` uses the [isolated G1 left ankle experiment](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/g1-foothold.md) and its fixed `AnkleUpright` controller. The original use of a local foot model was motivated by [Sood et al., SOLE](https://arxiv.org/html/2612.01397v1#S3.SS1). We designed the timing comparison and the numerical checks here independently. They evaluate this rig and its own support criterion.

- Seven terrains, 647 centres at four yaw angles, 48 shared draws of mass, friction, force magnitude and direction. The deliberately dense sampling of the small platform and offset slabs accounts for 83.5% of placements. All counts below weight each placement and draw equally.
- Each setting starts from the same 2,588 × 48 initial conditions. The virtual load has mass 17.5–52.5 kg. The sole friction coefficient is sampled from 0.30–1.00. A horizontal force of up to 30% of the load weight starts at first contact. `source/rigs.json` contains the actual draws.
- The ankle commands are −40q − 2q̇, clipped to ±50 N·m per joint. A separate world-frame torque keeps the virtual load upright, with gain 400 N·m/rad, damping 32 N·m·s/rad and magnitude limited to 200 N·m. Both commands update together. The 2 ms setting holds each between updates. Contact detection, applied force onset, joint limits and maximum horizontal displacement still use every physics step.
- Native MuJoCo 4.1.0 simulates 600 ms. Contact positions and commands are read after `mj_step1`. Summed normal forces come from the solve at that state. At the endpoint, `mj_forward` evaluates forces without advancing time. Peak force depends on the physics step and contact model. It does not establish a hardware load rating.

The seven settings cover **869,568 simulations**. IDs 0 and 1 correspond to 248,448 existing rows of the ankle study and reproduce them byte for byte in the reference environment. The remaining five add 621,120 runs. Replays in other runtimes, the 21 observations of each drop and the extra arithmetic probes are excluded from the count.

## Support rule

The primary endpoint is the 600 ms state. A zero mask means all seven requirements passed. A nonzero mask records every applicable condition.

| Bit value | Failure at observation time t |
|---:|---|
| 1 | No contact yet or sole centre below −250 mm |
| 2 | Absolute sole roll above 15° |
| 4 | Absolute sole pitch above 25° |
| 8 | Tilt of the virtual load above 10° |
| 16 | Either ankle joint has reached a limit at or before t |
| 32 | The largest horizontal triangle formed by three active contact points has area below 1 mm² |
| 64 | The sole centre has moved more than 40 mm horizontally from its first-contact position at any time through t |

Two or fewer contact points give area zero. The area is a geometric proxy that cannot establish pressure distribution, frictional equilibrium or stability of a walking humanoid. The numeric code prioritizes bit 1 (code 3), then bits 2–32 (code 2), then bit 64 (code 1), with code 0 for support. A mask can change without changing the binary result.

## Separate the three clocks

The **integration step** advances the equations of motion. The **control period** defines when torque is recomputed. The **observation time** selects the state used for a verdict. A smaller integration step provides another numerical setting, with no assumption that it is ground truth.

| ID | Physics, ms | Control, ms | Pass at 600 ms | Change from 598 ms | Mixed in 21 checks | At least 11 | All 21 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 2 | 2 | 52,709 | 3,767 | 15,230 | 54,248 | 40,569 |
| 2 | 1 | 2 | 53,666 | 2,801 | 12,511 | 54,940 | 43,262 |
| 1 | 1 | 1 | 53,582 | 2,781 | 12,498 | 54,961 | 43,277 |
| 4 | 0.5 | 2 | 54,158 | 2,193 | 10,441 | 55,077 | 45,331 |
| 3 | 0.5 | 0.5 | 54,285 | 2,116 | 10,329 | 55,085 | 45,437 |
| 6 | 0.25 | 2 | 54,516 | 1,750 | 8,606 | 55,370 | 47,140 |
| 5 | 0.25 | 0.25 | 54,600 | 1,678 | 8,455 | 55,381 | 47,296 |

Of 124,224 matched initial conditions, 7,224 have more than one verdict across the seven settings at 600 ms. Holding the control period at 2 ms, adjacent step refinements of 2 → 1 → 0.5 → 0.25 ms change 3,655, 2,710 and 2,146 verdicts, respectively. At a fixed physics step, compare slow updates (A) and updates at every step (B) below.

| Physics | IDs | A only | B only | Different | B minus A | Triangle bit differs among these |
|---|---|---:|---:|---:|---:|---:|
| [1 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?a=2&b=1#grid) | 2, 1 | 1,380 | 1,296 | 2,676 | −84 | 2,660 |
| [0.5 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?a=4&b=3#grid) | 4, 3 | 999 | 1,126 | 2,125 | +127 | 2,111 |
| [0.25 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?a=6&b=5#grid) | 6, 5 | 828 | 912 | 1,740 | +84 | 1,728 |

In 1,724 of the last 1,740 disagreements, only bit 32 changes. Recomputing the mask **without bit 32 on the entire population** gives 129 disagreements. That number includes trials where both originally failed, so subtracting 1,724 from 1,740 does not recover it.

### What if the observation time changes?

We added this analysis after noticing how often the contact triangle changed. Each run supplies 21 checks from 560 through 600 ms, inclusive, at 2 ms intervals. Cumulative flags include the trajectory up to each check. The extra checks do not alter the original state integration. Mixed counts above refer to drops with at least one pass and at least one failure. Requiring all 21 checks can still miss changes between them.

[![A leads at 598 ms and B at 600 ms. A minimum pass count changes how many pairs disagree.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/g1-clocks-light.svg)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/#effect)

| Rule at 0.25 ms | Only A | Only B | Both | Neither | Different |
|---|---:|---:|---:|---:|---:|
| [598 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?value=598#grid) | 885 | 835 | 53,699 | 68,805 | 1,720 |
| [600 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?value=600#grid) | 828 | 912 | 53,688 | 68,796 | 1,740 |
| [At least 11 of 21](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?rule=votes&value=11#grid) | 145 | 156 | 55,225 | 68,698 | 301 |
| [All 21](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?rule=votes&value=21#grid) | 2,199 | 2,355 | 44,941 | 74,729 | 4,554 |

A leads at nine instants and B at twelve. These are different definitions of success on the same data. A smaller disagreement count alone does not justify selecting one definition. The 48 draws repeat across sites, the timings share trajectories and the 21 observations are correlated. The table describes the fixed grid. It does not estimate a population failure rate.

[Opening row in the library](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/library-clocks-en.webp) · [Timing matrix](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-timing-en.webp) · [Load map](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-loads-en.webp) · [Phone layout](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-clocks-ko-phone.webp)

### What happens if every terrain has the same influence?

[Compare weighting rules](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/#weights) · [Omit draw 45](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?omitDraw=45#weights) · [Replay that draw on the slope](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?site=2584&d=45&omitDraw=45#stage)

The primary comparison counts every placement equally. Each placement is a position and yaw tested under the same 48 draws. A follow-up asks what happens when each of the seven terrains receives one seventh of the weight. This panel always uses all seven, regardless of the matrix filter. It uses the selected A, B and support rule. The physics and previously recorded drops stay fixed.

For a terrain, subtract the number of A-only passes from the B-only count, divide by the number of pairs and multiply by 100. The result is the difference in **percentage points**, positive when B passes more often. The placement result pools counts before division. The terrain result averages the seven differences. Here A and B both integrate every 0.25 ms. A updates torque every 2 ms and B every 0.25 ms.

| Observation | Matched pairs | Equal weight per placement | Equal weight per terrain |
|---|---:|---:|---:|
| [598 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?value=598#weights) | 124,224 | −0.04025 | +0.06786 |
| [600 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?value=600#weights) | 124,224 | +0.06762 | −0.10171 |
| [600 ms without draw 45](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?omitDraw=45#weights) | 121,636 | +0.06248 | +0.04292 |

The two ways of weighting led to opposite rankings at 10 of 21 instants. The 18° slope has four placements, all yaw variants of one centre, compared with 1,140 on offset slabs. At 600 ms the slope alone has four A-only and one B-only passes in 192 pairs. Removing draw 45 drops two of the A-only passes. The slope contribution to the seven-terrain mean changes from −1.5625 / 7 to approximately −0.5319 / 7 percentage points.

[![The diamond marks draw 45. The panel shows the comparison after removing the same draw at every placement.](display/g1-weights-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?omitDraw=45#weights)

Each button removes the same draw at every placement, leaving 47 per placement. At 600 ms, draw 45 was the only removal that reversed the equal-terrain ranking. No removal reversed the placement ranking. At the [11-of-21 criterion](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?rule=votes&value=11&omitDraw=43#weights), draw 43 reverses the equal-terrain result. Ties count as ties. The 48 recalculations overlap, so their range describes sensitivity to these draws. Neither weighting represents a measured distribution of real footfalls.

**Replay omitted pair** shows an original disagreement from the excluded draw. We choose the terrain with a disagreement and the largest absolute change in its own rate difference, breaking ties by terrain order and then lowest site ID. The selected draw only affects this panel. **Weighting CSV** exports 343 rows for the selected settings and rule, covering all seven terrains for the full set and all 48 omissions. The blank omitted-draw field denotes the full set. The two aggregate means repeat across seven rows. The example site belongs to the omitted column.

To reproduce the 600 ms check, run the following in the extracted [timing archive](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/data/g1-clocks.zip) with Python 3. It reads the recorded masks directly.

```python
import csv, gzip
from fractions import Fraction
from collections import defaultdict

with gzip.open("windows.bin.gz", "rb") as stream:
    flags = stream.read()
sites = defaultdict(list)
with open("placements.csv", newline="") as stream:
    for row in csv.DictReader(stream):
        if row["a"] == "6":
            sites[row["terrain"]].append(int(row["site"]))

def passed(mode, site, draw):
    return flags[((mode * 2588 + site) * 48 + draw) * 21 + 20] == 0

for omit in (None, 45):
    draws = [d for d in range(48) if d != omit]
    groups = []
    for ids in sites.values():
        net = sum(passed(5, s, d) - passed(6, s, d) for s in ids for d in draws)
        groups.append((net, len(ids) * len(draws)))
    placement = Fraction(sum(k for k, n in groups), sum(n for k, n in groups))
    terrain = sum(Fraction(k, n) for k, n in groups) / len(groups)
    print(omit, float(100 * placement), float(100 * terrain))
```

## Native and web replay

For each runtime we recomputed all 869,568 runs, compared all 14 final fields and checked 18,260,928 time-specific masks. For draw 0 at every placement and setting, we also checked frame counts, peak force and held commands on the complete traces. That subset contains 18,116 traces with 22,533,716 frames. The reference is the native run on Apple silicon. A match in masks does not require bitwise agreement in coordinates.

| Runtime | Final mask differences | Pass/fail differences | Differences among 21 checks | Area differences over 1 mm² |
|---|---:|---:|---:|---:|
| Node.js 25.4.0 | 1 | 1 | 5 | 2 |
| Chrome 158.0.8127.108 | 1 | 1 | 5 | 2 |
| Playwright WebKit 27.2 | 0 | 0 | 0 | 0 |

[![The same sole has two contact points in the native run and four in the saved Node run. The plot marks changes in contact count.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-exception-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?auditMs=515.5#exception)

**[Site 1947, draw 4, ID 4](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?site=1947&d=4&a=4&b=3&auditMs=515.5#exception)** accounts for the five mask differences at 562, 566, 586, 594 and 600 ms. Each changes only bit 32. The archived native and Node traces first differ in contact count at 515.5 ms. Counts differ in 38 of 1,201 frames. The centres of the soles are furthest apart at 567.5 ms, by 0.694961 µm. This is a difference between computed positions, with no implication for sensor precision.

| At 600 ms | Native | Node |
|---|---:|---:|
| Contact points | 2 | 4 |
| Largest triangle | 0 mm² | 5,228.39 mm² |
| Sum of contact normals | 334.84 N | 365.65 N |
| Failure mask | 32 | 0 |

The [other large area difference](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?site=1585&d=1&a=0&b=2&view=contact#stage) occurs at ID 0, placement 1585, draw 1. That area difference does not change the verdict. The top 3D pair always uses the visitor's own browser physics. It warns when those 21 flags differ from the recorded ones. The separate contact audit starts with fixed native and Node records so it can show the original disagreement in any browser.

For an independent spot check we reran all 336 combinations at site 1947 with a single browser worker. All 4,704 final values and all 7,056 masks were identical to that same engine's full sweep. The opening JSON replay reproduced 274,333 numeric entries exactly in each matching browser. The two engines' files can still differ from each other.

### A one-update rounding experiment

The first difference we identified in the two browsers' applied torques was at 34 ms. The upright controller evaluates `s = hypot(B[2], B[5])` from the load rotation matrix B. For `s > 1e-10` the proportional term uses `400 × tilt / s`. At 34 ms both engines supply the same two input components. The returned lengths differ by one representable binary64 step, and the resulting Y torques differ by 2⁻⁴⁹ N·m. Earlier differences at 8, 12 and 20 ms fall in the branch where the controller does not divide by s.

[![Four timelines for one-step decreases and increases in Chrome and WebKit, with both original and modified records at 34 ms.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-precision-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?probeMs=34&neighbour=-1#precision)

We conducted a **post hoc local sensitivity test** on this single case. In each browser we restarted from the original initial conditions and changed only s at one update to its next lower or higher binary64 neighbour. We covered every active update from 34 to 598 ms at a 2 ms interval. The final 600 ms update has no subsequent integration step. The unmodified instrumented function had to reproduce the original serialized trajectory before any intervention.

| Browser | Neighbour | Runs | Torque changed | Final verdict changed |
|---|---|---:|---:|---:|
| Chrome | Lower | 283 | 253 | 46 |
| Chrome | Higher | 283 | 248 | 40 |
| WebKit | Lower | 283 | 250 | 61 |
| WebKit | Higher | 283 | 249 | 59 |

Each comparison uses that browser's own baseline. [At 34 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?probeMs=34&neighbour=-1#precision) one step down changes WebKit's end count from two contacts to four. The [opposite intervention in Chrome](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?probeMs=34&neighbour=1#precision) changes the torque but leaves the end count at four. The last observed verdict change in the sweep was at 312 ms in Chrome and 288 ms in WebKit. The tests show local sensitivity. They cannot assign every difference to a single early operation or establish a generally preferable formula.

The rounding records also include five controls in `variants`. They use the built-in norm, the square root of the sum of squares, a maximum-scaled norm and the last two alternatives limited to the single 34 ms update. These controls are separate from the 1,132 neighbour probes. The page displays saved records for these probes. It never changes the physics implementation of the visitor's live replay.

## Files and units

The archive includes 40 payloads, a manifest with SHA-256 hashes, this guide and the project license. The source model notice is under `source/models/UNITREE-LICENSE.txt`. [Original model and study details](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/g1-foothold.md). Site, draw and mode IDs are zero-based. All binary arrays use row-major order.

| File | Contents |
|---|---|
| [pairs.csv](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=pairs.csv#viewer) | 168 rows. All 21 unordered setting pairs for each terrain and the pooled grid. The final masks are scored at 600 ms. Force differences use B minus A for the median and absolute differences for the 95th percentile and maximum. |
| [horizons.csv](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=horizons.csv&terrain=all&a=6&b=5&rule=votes&value=11#viewer) | 7,056 rows. For each pair and terrain group, 21 observation instants and 21 minimum pass counts. `site` and `draw` select a replay example. The counts cover the entire group. |
| [switches.csv](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv&a=6&site=1879&draw=13#viewer) | 6,541 rows. Every disagreement at 600 ms for the three comparisons that hold the physics step fixed. These are paired differences, with no unchanged pairs in the file. |
| [placements.csv](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=placements.csv&site=415#viewer) | 18,116 rows. One setting per placement, summarized across 48 draws. `a` is the summarized setting, `b` the replay comparison, and `draw` selects an example. |
| `summary.json` | IDs, field names, outcome counts, votes and checksums. `settings` counts four-step pass patterns with the first step as the high bit. Brier scores reuse the nine original height-scan predictors unchanged, scoring each placement's probability against its 48 binary outcomes. No model is fitted to the timing study. |
| `physics-{step}-feedback-{period}.bin` | Seven files, time units in the name in µs. Each holds little-endian float32 [2588, 48, 14]. Fields in order are code, mask, first contact (s), maximum and final horizontal displacement (m), sole height (m), roll, pitch, load tilt, ankle pitch and ankle roll (rad), triangle area (m²), peak normal force (N) and time of that peak (s). Flags are set before rounding to float32. |
| `windows.bin.gz` | Decompress to uint8 [7, 2588, 48, 21] in ID order. Byte k on the last axis is the seven-bit mask at 560 + 2k ms. |
| `runtime.json`, `replay-chromium.json`, `replay-webkit.json` | Runtime versions, checksums, maxima by field, disagreement counts and sparse differences [mode, site, draw, ms, native mask, replay mask]. The bundle builder uses these differences to reconstruct and hash the entire observed mask stream. |
| `trace.json`, `trace-node.json` | 1,201 frames each. Contact coordinates, pose, forces, commands and masks for the selected disagreement. `columns` defines the order. |
| `rounding-chromium.json`, `rounding-webkit.json` | Browser controls and two neighbouring values at each of 283 updates. Each trial records torque deltas (N·m), first contact-count difference (ms or null), number of differing frames, largest centre separation (µm), final contact metrics and 21 masks. |
| `source/` | Model license, seven XML and seven compiled rigs, layout, draws, initial states, original study report and all original prediction arrays. Initial state array is float64 [2588, 10] with position, quaternion in wxyz order and linear velocity. |

### Read the archive without a simulator

After checking the download against [SHA256SUMS](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/data/SHA256SUMS), run this in a directory containing `g1-clocks.zip`. It verifies each payload and recomputes the primary disagreement counts using Python's standard library.

```python
import gzip, hashlib, json, zipfile

with zipfile.ZipFile("g1-clocks.zip") as z:
    for entry in json.loads(z.read("manifest.json"))["files"]:
        assert hashlib.sha256(z.read(entry["path"])).hexdigest() == entry["sha256"]
    history = gzip.decompress(z.read("windows.bin.gz"))

n = 2588 * 48
assert len(history) == 7 * n * 21
def checks(mode, ms):
    j = (ms - 560) // 2
    return history[mode*n*21+j:(mode+1)*n*21:21]

for ms in [598, 600]:
    pairs = list(zip(checks(6, ms), checks(5, ms)))
    only_a = sum(a == 0 and b != 0 for a, b in pairs)
    only_b = sum(a != 0 and b == 0 for a, b in pairs)
    print(ms, only_a, only_b, only_b - only_a)
# 598 885 835 -50
# 600 828 912 84
```

## Reproduce from the repository

Reference environment on arm64 macOS 27.2.1 with Apple Clang 21.0.0, Python 3.11.14, NumPy 2.4.6, MuJoCo 4.1.0 for both native and WASM runs, Node.js 25.4.0 and Playwright 1.66.0. The native C++17 helper links the library in the Python wheel and disables floating-point contraction. Use a little-endian macOS or Linux environment.

### Quick checks

From the [repository root](https://github.com/MosslandOpenDevs/physical-sim-lab), install the dependencies in isolated directories. All primary records are already included.

```sh
python3.11 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt numpy==2.4.6
npm --prefix web ci
node --test web/clocks.test.js web/fr3-library.test.js
node web/plot-g1-clocks.js --verify
python -m unittest discover -s tests -p 'test_clocks_bundle.py'
python scripts/build_cable_site.py _site
python scripts/verify_lab_downloads.py --study clocks --site _site
python -m http.server 8995 --bind 127.0.0.1 --directory _site
```

On [the local page](http://127.0.0.1:8995/robots/foothold/clocks/), save JSON and CSV without changing the selected time or controls between downloads. In another shell run the following from the same repository. Substitute the two local paths if necessary.

```sh
node web/verify-clocks.js g1-clocks.json g1-clocks.csv
```

The opening export has two 2,401-frame traces. The CSV includes command update indicators and the native and browser masks only at the 21 common observations. The JSON preserves the release, selected rule, clocks, model digests, trajectory and units. The verifier checks the structure and compares finite numerical entries to a fresh replay with a 0.00001 absolute tolerance in the stored units. It checks the CSV against the JSON byte for byte. A mismatch with native labels is retained in the result. If the browser and Node trajectories differ, use the same-browser verifier below.

### Browser checks and images

Leave the local server running. Commands below use the same second shell. Chrome in the reference experiment was the installed macOS application. To use the Playwright Chromium build instead, omit `CHROME_BIN`. The exact version and numerical results may change.

```sh
. .venv/bin/activate
work=$(mktemp -d)
site=http://127.0.0.1:8995/
npm install --prefix "$work/tools" playwright@1.66.0
export NODE_PATH="$work/tools/node_modules"
export PLAYWRIGHT_BROWSERS_PATH="$work/browsers"
"$work/tools/node_modules/.bin/playwright" install chromium webkit
export CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

for engine in chromium webkit; do
  LAB_BROWSER=$engine node web/check-clocks.cjs "$site" "$work/ui-$engine"
  LAB_BROWSER=$engine node web/verify-clocks-browser.cjs "$site" \
    "$work/ui-$engine/g1-clock-json-en.json" "$work/ui-$engine/g1-clock-csv-en.csv"
  LAB_BROWSER=$engine node web/check-clock-math.cjs "$site" "$work/rounding-$engine.json"
done
node web/capture-clocks.cjs "$site" "$work/images"
```

The capture script also needs `cwebp`. It saves the actual WebGL pair, insets and plots in English, Korean and Japanese. The touch and tablet tests use browser emulation. The [arithmetic probe](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/web/check-clock-math.cjs) intercepts an extra module in the local Playwright test and instruments one norm. It never edits the shared solver. Supply `web/public/robots/foothold/clocks/data/rounding-$engine.json --verify` in place of the output path to check the published browser records in matching builds.

### Full sweep

The [native generator](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/scripts/run_g1_clocks.py) checks both original settings against the published records before writing new results. The [reporter](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/scripts/report_g1_clocks.py) reconstructs the complete grid. Use the same local server and temporary directory as above. A complete run is CPU intensive. For a single-site browser check, append a site number after a worker count of 1 and skip the full-grid reporter for that output.

```sh
python scripts/run_g1_clocks.py --output "$work/native" --workers 4
python scripts/run_g1_clocks.py --output "$work/native" --workers 4 --verify
python scripts/report_g1_clocks.py "$work/native" --verify
python scripts/inspect_g1_clocks.py --verify
node web/save-clock-trace.js --verify
node web/run-g1-clocks.js "$work/node" 7
LAB_BROWSER=chromium node web/check-clocks-full.cjs "$site" "$work/chrome" 6
LAB_BROWSER=webkit node web/check-clocks-full.cjs "$site" "$work/webkit" 7
python scripts/report_g1_clocks.py "$work/native" --wasm "$work/node" \
  --browser "$work/chrome" --browser "$work/webkit" --output "$work/report"
```

The new report is written outside the checkout. Use `--verify` instead of `--output "$work/report"` to compare against the published files, including exact runtime versions and browser worker counts. A version difference or a different floating-point trajectory can prevent byte equality. Use the per-field maxima and the sparse mask differences to identify where results diverge.

For an independent replay of the Node and browser checks without a fresh native compile, the public ZIP supplies the native arrays and starting states. The full reporter expects the generator's intermediate layout. The standard-library example above reads the delivered archive directly.
