# When does a walking G1 lose balance?

[Try the 3D push map](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/) · [Replay a walk with and without feedback](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/feedback/) · [Filter the CSV](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=balance&file=sweep.csv&metric=drift#viewer) · [Download the data](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/g1-balance.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/SHA256SUMS)

**One push, 50 ms apart.** A force of 240 N acts to the left for 100 ms. At 2.400 s the right foot carries 270 N just before the push. The pelvis drops below 0.50 m at 3.262 s. At 2.450 s the left foot carries 358 N and the robot completes eight seconds upright. Its final sideways displacement is +2.29 m.

[![An actual browser replay of the two timings, including the push and pelvis height](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-loop.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?a=0&b=50&width=100&angle=90&j=24&ms=862)

The examples were chosen after the sweep. This is one simulated model, one pre-trained walking policy and one initial state. The public [G1 walking challenge](https://mosslandopendevs.github.io/physical-sim-lab/robots/g1/) keeps its original scoring and has no push.

## Three questions to try

1. **Does timing matter?** [Filter the four falls](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=balance&file=sweep.csv&metric=drift&durationMs=100&directionDeg=90&impulseNs=24&result=Fall#viewer) among the sixteen start times for that push. Open a row in 3D to pair it with the next phase. Use the phase buttons or arrow keys to select A and B independently.
2. **Does a longer, weaker push help?** [Hold the impulse fixed at 24 N·s](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?mode=duration&a=0&ms=862). A falls and B stays up. [Move both onsets by 600 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?mode=duration&a=600&ms=772). Now only B falls. A walks 5.64 m sideways.
3. **How much of the force can we reconstruct?** [Slow down the first 100 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?window=push&ms=40&rate=0.1#signals). Change the estimator. The plots show the projection along the push, while the error uses both horizontal components.

The cameras orbit together. Switch between the display shell and model geometry or superimpose the unperturbed walk at each robot’s own simulation time. The map uses saved outcomes and stays useful without WebGL. The browser computes the selected traces in MuJoCo WASM. A status message reports a difference if a summary departs from its saved row. Timeline zero means **push onset**. Each 3D clock shows time since simulation start. The shared range excludes frames outside either walk.

## Experiment design

The 32.1069 kg model has a free pelvis, twelve powered leg joints and a rigid upper body. The controller uses a recurrent policy every 20 ms and joint position and velocity feedback (PD) every 2 ms. It receives a 1.00 m/s forward command. No observer output enters the controller.

| Variable | Design |
| --- | --- |
| Time | 8 s, 2 ms browser integration, 4,001 state samples |
| Start | 2.400 s plus 0, 50, …, 750 ms on the policy’s 800 ms phase clock |
| Direction | 0°, 22.5°, …, 337.5° in fixed world coordinates. +X points forward at reset. +Y points left. |
| Impulse | 4, 8, …, 32 N·s. The force acts at the pelvis body’s centre of mass. |
| Duration | 100 ms primary sweep, 200 ms paired comparison at half the force |
| Support | Vertical contact load over the last 2 ms before onset. A foot counts as loaded above 20 N. |
| Fall | First sampled pelvis height strictly below 0.50 m. Simulation continues until 8 s. |
| Speed | World X speed RMSE over 1–8 s, including samples after falls |
| Speed return | After the force ends, time to the start of the first continuous 400 ms in the range 0.75–1.25 m/s before any fall |

The grid has 16 × 16 × 8 × 2 = **4,096 distinct pushes**. A separate no-push run follows the same clock. Phase labels describe the policy clock. Actual contact can be checked against the two load curves. Keep repetitions of the same physical settings together when splitting data. Counts describe a deterministic grid and have no interpretation as real-world failure probabilities.

[![Two support histories and the corresponding world-frame pelvis paths](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-phase-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/#phase-map)

| Duration | No fall | Fall | Both outcomes across phases¹ | No fall and speed returned |
| --- | ---: | ---: | ---: | ---: |
| 100 ms | 1,904 | 144 | 35 / 128 | 1,818 |
| 200 ms | 1,929 | 119 | 29 / 128 | 1,858 |

¹ Each group fixes direction and impulse across 16 phases. A larger impulse sometimes restores an upright outcome after a smaller one causes a fall. This occurs in 6 of 256 direction and phase pairs at 100 ms and 12 at 200 ms. A single safe force threshold would hide these reversals.

Matching direction, impulse and onset across the durations gives 1,868 pairs upright in both cases, 83 falls in both, **61 falls avoided and 36 new falls** at 200 ms. The count difference alone conceals changes in both directions.

**Exploratory path check.** The no-push endpoint is (+6.893, −0.710) m relative to the start. Measure the horizontal distance from this point at 8 s. Of the 1,818 upright speed returns at 100 ms, 898 end over 1 m away (median 0.989 m, 95th percentile 2.701 m). At 200 ms, 929 of 1,858 do. The 1 m cut was selected for interpretation after collecting the grid. The challenge has no endpoint constraint.

## External force estimate

The [observer](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/web/public/robots/balance/observer.js) uses the known model, the generalized velocities at both ends of a 2 ms interval, the configuration at its start and the applied motor torques. It has no input for the imposed force, unperturbed trajectory, true acceleration, constraint forces or contact list. This deliberately favourable setting assumes accurate inertial parameters, base motion and actuation.

1. Form a finite difference `a = (v₁ − v₀) / Δt`. Compute the generalized residual `r = M a + bias − passive − actuator + Δt D a + frictionloss sign(v₀)`. The last two terms account approximately for implicit damping and joint friction.
2. For each leg, take the six leg columns of the foot body Jacobian, with linear components above angular ones. Estimate a six-component foot wrench by solving `(J Jᵀ + λ² I) w = J r_leg` with λ = 0.002. [MuJoCo’s Jacobian API](https://mujoco.readthedocs.io/en/stable/APIreference/APIfunctions.html#mj-jacbody) and [dynamics conventions](https://mujoco.readthedocs.io/en/stable/computation/index.html) specify the quantities.
3. Subtract both inferred foot reactions from the horizontal floating-base residual. Integrate over the **known** push interval and compare the estimated vector with the imposed impulse using Euclidean distance. Independently measure the RMS magnitude of the estimate between 1 s and onset, when no push is present.

| Estimate | 100 ms median / p95 (N·s) | 200 ms median / p95 (N·s) | Median quiet RMS (N) |
| --- | ---: | ---: | ---: |
| Robot mass × change in pelvis velocity | 4.862 / 9.823 | 5.357 / 11.193 | 44.087 |
| Residual, rounded velocity differences | 0.016 / 0.033 | 0.018 / 0.040 | 8.086 |
| Residual, full velocity precision | 0.009 / 0.024 | 0.013 / 0.027 | 0.305 |

The baseline ignores ground reaction and uses pelvis velocity as a proxy for centre-of-mass velocity. Both residual variants have a smaller impulse error on all 2,048 pairs at each duration. Rounding the two velocities to increments of 0.001 m/s and 0.01 rad/s affects **only the finite difference**. Integration can cancel large instantaneous errors. Contact on other body parts, ill-conditioned leg poses, modelling errors and sensor latency can all compromise this estimate. We did not test detection of unknown push times or physical sensors.

The question draws on [Lyu et al., ADAPT](https://arxiv.org/abs/2606.16542), [Kim et al., Hold Before You Step](https://arxiv.org/abs/2611.38538) and [van Marum et al. on locomotion evaluation](https://arxiv.org/abs/2404.19173). This is an independent two-foot calculation on an existing walking policy. It does not reproduce those training pipelines or establish a benchmark ranking.

## What changes on a second runtime?

The native path uses MuJoCo 4.1.0 and a separate NumPy implementation of the recurrent policy. The maximum absolute difference on the five stored policy outputs was 5.96 × 10⁻⁷. Substeps change the integration interval. Motor commands, state measurements and the fall criterion still update every 2 ms. The policy always runs every 20 ms.

| Runtime and step | Falls / 4,096 | Falls removed vs row above | New falls vs row above |
| --- | ---: | ---: | ---: |
| WASM 2 ms | 263 | — | — |
| Native 2 ms | 263 | 0 | 0 |
| Native 1 ms | 250 | 24 | 11 |
| Native 0.5 ms | 251 | 10 | 11 |
| Native 0.25 ms | 250 | 10 | 9 |

All browser and native 2 ms fall labels matched. The largest differences in final X and Y were 0.626 m and 0.544 m. The finest two settings still disagree on **19 individual outcomes**. The grid gives a sensitivity check, with no evidence that individual trajectories have converged.

### Which feedback is needed to reproduce a walk?

[![Recorded torques and recorded targets with live PD at 4.398 s](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-feedback-figure-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/feedback/)

Replay 128 deterministically selected pushes (one per phase and impulse pair) and the no-push control. The [sampling script](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/web/export-g1-balance.js) assigns direction and duration. The browser had 10 falls in these 129 walks. Compare each native replay with its own WASM reference at every 2 ms.

| Native input | Falls | Matching fall decisions | Pelvis within 1 mm throughout | Largest 3D position gap |
| --- | ---: | ---: | ---: | ---: |
| Recorded torque commands | 129 | 10 | 0 | 4.457 m |
| Recorded target angles with live PD | 10 | 129 | 127 | 41.51 mm |
| Recomputed policy with live PD | 10 | 129 | 119 | 177.30 mm |

The [feedback viewer](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/feedback/) uses **four saved recordings** of the same no-push control. With recorded torque commands the first position difference over 1 mm occurs at 3.662 s, followed by a fall at 4.398 s. A logarithmic chart makes small divergences visible. The torque curve compares the commanded values before any actuator limits. These observations concern replay across these two implementations.

## Data layout

The ZIP carries **20,484 CSV rows** and associated diagnostics. Model and policy files are separate. The manifest includes their SHA-256 digests. With the repository checked out, `scripts/verify_lab_downloads.py` verifies both assets and every archive member.

| File | Contents |
| --- | --- |
| `sweep.csv` | 4,096 browser rows. Join by `durationMs,phaseMs,directionDeg,impulseNs`. |
| `native/dt-{2000,1000,500,250}us.csv` | Four tables. Each starts with the no-push control (`impulseNs=0`), followed by the same 4,096 keys. |
| `protocol.json` | Browser reference, model and policy identifiers, timing and sweep digest |
| `resolution.json` | Fall times in ms, paired changes, per-table checksums |
| `feedback.json` | Separate 129-walk diagnostic and aggregate comparisons |
| `feedback/motion.json`, `feedback/motion.bin.gz` | No-push recordings, body transforms, columns and hash of uncompressed motion bytes |

CSV distances and heights are in metres. `distance` and `drift` are signed X and Y displacements. `maxDrift` is the largest absolute Y displacement. `rmse` is in m/s. `fallTime` and `speedReturn` are in seconds. A blank means the specified event did not occur. `leftN` and `rightN` are pre-push support loads. `estX/Y`, `roundedX/Y` and `rawX/Y` are impulse components in N·s. Corresponding `err` fields contain vector errors. The three `quietRms` fields are in N. All recorded sweeps completed.

After unzipping, inspect the trajectories locally with NumPy.

```python
import gzip, hashlib, json
from pathlib import Path
import numpy as np

info = json.loads(Path("feedback/motion.json").read_text())
raw = gzip.decompress(Path("feedback/motion.bin.gz").read_bytes())
assert hashlib.sha256(raw).hexdigest() == info["sha256"]
q = np.frombuffer(raw, dtype=info["dtype"]).reshape(4, 22, 4001)
for mode, z in zip(info["modes"], q[:, info["columns"].index("z")]):
    falls = np.flatnonzero(z < 0.50)
    print(mode, falls[0] * info["stepSeconds"] if len(falls) else "upright")
```

Browser A/B exports contain 8,002 samples across the two walks. Time is in seconds, relative time in ms, tilt in degrees and force in N. Forces and estimates apply to the outgoing interval. The final sample has no outgoing interval. CSV cells are empty and JSON values are null for these fields. The no-push feedback viewer has its own four-recording CSV.

## Reproduce

Run from the repository root. The reference machine used macOS arm64, Node 25.4.0, Python 3.11.14, MuJoCo 4.1.0 and NumPy 2.4.6. The first three checks use the saved grid. The full replay takes longer and records every state.

```sh
npm ci --prefix web
node web/report-g1-balance.js
node web/prepare-g1-checks.js --verify
node --test web/g1-balance.test.js web/g1-replay.test.js
node web/run-g1-balance.js --verify
python3 scripts/verify_lab_downloads.py --study balance
```

To check a downloaded browser pair, save JSON and CSV for the same view. The script checks the settings, recomputes both walks and compares every channel within 10⁻⁶ in its own units. It checks the CSV against the JSON byte for byte.

```sh
node web/verify-g1-balance.js g1-pair.json g1-traces.csv
```

Run the native diagnostics into a new directory. Exact bytes can depend on platform and compression library. Compare decoded arrays and trial keys before interpreting any discrepancy.

```sh
python3.11 -m venv .venv-g1
.venv-g1/bin/python -m pip install numpy==2.4.6 mujoco==4.1.0
export OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
out=$(mktemp -d)
.venv-g1/bin/python scripts/check_g1_balance.py --output "$out/feedback.json"
.venv-g1/bin/python scripts/build_g1_replay.py --output "$out/feedback"
for n in 1 2 4 8
do
  .venv-g1/bin/python scripts/run_g1_balance.py --substeps "$n" --output "$out/dt-$((2000/n))us.csv"
done
```

The model and weights originate from [Unitree RL Gym, revision 276801e](https://github.com/unitreerobotics/unitree_rl_gym/tree/276801e46c5d433564f24658bac64f254b7d2d4b) under the [retained BSD-3-Clause license](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/web/public/robots/g1/UNITREE-LICENSE.txt). The display shell uses 26 simplified surfaces from that revision. An inner visor and coloured accents are display details. Use **Model geometry** to see the model inputs. The renderer leaves the simulation model and collision contacts unchanged.

To rebuild the optional shell, install `fast-simplification==0.2.0` alongside NumPy and run `python scripts/build_g1_visual.py --output "$out/surface"`. The script downloads the pinned XML and STL files. `surface.json` records the source hashes, transforms and scale.

To capture the README loop, use the Playwright setup in [display.md](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/display.md) and install the WebP command-line tools. The capture script samples the live pair every 20 ms from −280 to +1,160 ms and checks both clocks. The last frame is held for 960 ms.

```sh
frames=$(mktemp -d)/walk
NODE_PATH="$pw/node_modules" node web/capture-g1-loop.cjs http://127.0.0.1:8995/ "$frames"
img2webp -loop 0 -lossy -q 79 -m 4 -d 80 "$frames"/0[0-6]*.png "$frames"/07[01].png \
  -d 960 "$frames"/072.png -o g1-loop.webp
```
