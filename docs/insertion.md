# FR3 insertion protocol

[Open the microscope](https://mosslandopendevs.github.io/physical-sim-lab/lab/) · [View the paired results](../README.md#insertion-microscope) · [Browse experiments](https://mosslandopendevs.github.io/physical-sim-lab/explore/)

## Experiment

A simulated seven-joint arm carries a 10 mm square plug toward a 14 mm square opening. Four 30 mm long walls define the socket. The test holds geometry, actuator gains, bias compensation, duration and initial pose **within each pair** fixed. The requested lateral target also affects the starting pose. The sweep spans −5.0 to +5.0 mm in 0.1 mm steps. For each offset, the plug and all four socket walls share a MuJoCo `solref` time constant of 10, 20 or 30 ms. The contact time constant is a solver parameter. It does not set a sensor delay.

- **Direct** uses inverse kinematics to precompute 81 joint targets on a straight approach. The arm holds until 0.25 s and advances over 2.5 s. The final pose is held for the rest of the four-second trial.
- **Search** starts with that approach. A summed plug normal load above 5 N triggers withdrawal, a lateral shift and a probe. The two candidate shifts are −3.5 mm and +3.5 mm relative to the initial target, in that order. Each probe cycle uses 180 ms for withdrawal, 160 ms for translation and 380 ms for approach. The second probe depends on continuing load and the depth check in the [controller](../web/public/robots/socket/model.js). The withdrawal starts from a fixed path waypoint. That target change can introduce a load spike.
- **Continuous** uses the same search order and starts withdrawal from the previous command. Its [303 recorded trials](../web/public/lab/feedback/continuous.csv) include the peak but omit event times. The browser computes those times from the replay.
- The search rule uses simulated load and depth with no observation noise. It assumes the known approach axis and a single lateral error direction. It was designed on this geometry. The trial set has no independent train/test split.

The experiment takes inspiration from the question of how contact feedback and exploration interact in [FINEST, Zhang et al.](https://arxiv.org/abs/2612.04960). The rule here is hand-written. The study does not reproduce the paper's learned policies, submillimeter clearances or hardware experiments.

## Inspect a run

Select **A** or **B**, choose the controller for the map and pick a cell. Press **Zoom ±0.5 mm** for an eleven-column window centered near the destination offset. With keyboard focus in the map, use arrows and Enter. Outside the controls, A and B change the destination. A numeric field on each panel also accepts signed offsets.

The synchronized cameras show the collision geometry in socket coordinates. The arm inset shows the full pose. The cutaway hides one wall only in the renderer. The red marker is the world position of the strongest normal contact for a loaded step. Ticks on the right are spaced 1 mm apart. The **Final** badge always refers to the endpoint. The depth, lateral error and load update with the selected step.

Click the plot, an event or the slider to move both trials. With focus outside controls, Space toggles playback and the left or right arrow steps by 2 ms. Hold Shift with an arrow to move 100 ms. **No contact** disables the contact shortcut. **Fit view** restores the camera. **Copy view link** encodes both offsets, time constants, controllers, camera, cutaway and frame. **Save plot** exports a PNG of both load histories. **Download A/B traces** exports JSON. The 303 map cells come from the committed summary. The two timelines are recomputed in the browser.

## Opposite offsets

[Compare ± offsets](https://mosslandopendevs.github.io/physical-sim-lab/lab/?pair=3.2) links controller and time constant across A and B. A is negative and B is positive. Drag across the profile, press the arrow keys on it or choose a nonzero map cell. While dragging, the profile previews recorded measurements. Releasing the slider loads both traces. The solid line represents A and the dashed line B. Shading indicates a different endpoint category. On narrow screens **Stack views** enlarges each view and restores the arm inset.

Each slice contains 50 pairs at magnitudes from 0.1 to 5.0 mm. Zero has no opposite and is excluded. **50 pairs · CSV** includes the raw endpoints, peak load and retry count for both signs, plus signed differences B − A. The CSV and the shaded bands always describe complete trials, even when the replay is paused at first contact.

| Direct time constant | Magnitudes with different categories | Pairs with a seat on only one side |
| --- | --- | ---: |
| 10 ms | 2.6 and 2.7 mm | 0 / 50 |
| 20 ms | 2.9 through 3.2 mm | 0 / 50 |
| 30 ms | 3.0 through 3.6 mm | 0 / 50 |

At [±3.2 mm and 20 ms](https://mosslandopendevs.github.io/physical-sim-lab/lab/?pair=3.2) both first contacts occur at 1.864 s. A reaches 15.325 mm and B reaches 24.796 mm. The difference is 9.471 mm. The [negative boundary](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=-3.2&b=-3.3) changes from partial insertion to a 0.223 mm stall. The positive boundary goes from outside tolerance to a 0.544 mm stall.

Search and Continuous seat on both sides for all 150 pairs each. For both controllers, 31 of 50 pairs at each time constant have different retry counts. [At ±2.0 mm](https://mosslandopendevs.github.io/physical-sim-lab/lab/?pair=2&bc=Continuous&measure=attempt) A retries twice and B never triggers. The arm poses and planned joint paths vary with signed target. The search order is fixed. This experiment does not isolate the cause of the asymmetry.

## Data dictionary

[CSV](../web/public/lab/study.csv) and [JSON](../web/public/lab/study.json) share a composite key of `timeMs`, `offset` (mm) and `controller`. Each row represents one deterministic four-second trial. Repeated executions of the same row are reproducibility checks.

| Field | Definition |
| --- | --- |
| `depthMm` | Signed tip depth along the socket axis relative to the entrance plane |
| `lateralMm` | Norm of the plug center displacement perpendicular to that axis |
| `peakN` | Maximum step sum of normal forces on the plug, excluding tangential components |
| `contactTime` | First step ending with a force sum above 0.05 N, in seconds |
| `peakTime` | First step ending with the maximum positive load, in seconds |
| `attempt` | Number of triggered retries, from 0 to 2 |
| `state` | Endpoint category, evaluated before rounding |

**Seated** passes both depth ≥24 mm and lateral error ≤2 mm. **Outside tolerance** passes depth only. **Blocked** has a recorded contact and depth below 3 mm. **Partial** covers remaining failures. Missing event times are null in JSON and blank in CSV.

Browser traces use SI units. Each sample contains `time` in seconds, `q` in radians, `depth`, signed `side` and `lateral` in meters, `load` in newtons, `point` in world meters when a positive contact exists, and `attempt`. Sample zero contains the starting pose. Subsequent samples pair the force solved during the preceding 2 ms interval with the pose at its end. The load is neither a vector resultant nor a measured wrist wrench.

## Reproduce

From the repository root with Node.js 24 or later, npm and Python 3, run the following commands. Regeneration overwrites the signed sweeps and SVG figure. The audit alone is read-only.

```sh
npm --prefix web ci
node web/run-fr3-study.js
node web/fr3-feedback.js continuous
node web/plot-fr3-study.js
node --test web/fr3-study.test.js web/fr3-pairs.test.js
node web/audit-fr3-replay.js
python3 scripts/build_cable_site.py _site
python3 -m http.server 8995 --bind 127.0.0.1 --directory _site
```

Open [the local experiment](http://127.0.0.1:8995/lab/). The saved sweep used Node.js 25.4.0, MuJoCo WASM 4.1.0, a 2 ms fixed step and [this binary](../web/public/robots/assets/fr3-socket.mjb). The SHA-256 is `d2ca3ec24362ff499f8b3f49a20ee2ad7b69107238df948d7e7cf008946e5ba9`. The [model builder](../scripts/build_open_robots.py) records the fixture geometry.

The [exhaustive replay check](../web/audit-fr3-replay.js) runs all 909 trials with trace recording enabled. On the above runtime, maximum absolute differences from the committed endpoints were zero for tip depth, lateral error and peak load. It also checked outcome, retry count, first contact and peak timing against the traces, and compared event times to stored values where available. This verifies consistency within one simulator.

For optional browser checks in a second shell, install Playwright outside the project. Use an installed Chrome executable via `CHROME_BIN` or install the matching Chromium build.

```sh
pw=$(mktemp -d)
npm install --prefix "$pw" playwright@1.66.0
"$pw/node_modules/.bin/playwright" install chromium
NODE_PATH="$pw/node_modules" node web/check-lab.cjs http://127.0.0.1:8995/ "$pw/captures"
NODE_PATH="$pw/node_modules" node web/check-pairs.cjs http://127.0.0.1:8995/ "$pw/captures"
```

The check covers 390, 768 and 1440 CSS pixels, a touch-enabled phone viewport, condition selection, export, link restoration, a missing model, invalid URL parameters and the catalog. These are desktop browser checks. Physical phones and robot hardware remain untested.

## Rendering and performance checks

The default view loads two small endpoint images and the recorded table first. A module worker runs MuJoCo, stores 2,001 poses and transfers the pose buffer to the renderer. The UI caches up to four selections in memory. The renderer reads the exact selected step. Changing the camera or cutaway never advances the solver. When module workers are unavailable the same simulation can run on the main thread.

The playback controls activate after the recomputed depth, lateral error, peak load and seat flag match the recorded trial. A mismatch leaves the recorded summary visible and the timeline disabled. Use the model hash in the JSON when diagnosing a deployment mismatch.

With the optional Playwright installation above, these commands measure the default view and regenerate the README loop. The capture command also requires `img2webp` from libwebp.

```sh
NODE_PATH="$pw/node_modules" node web/measure-lab.cjs http://127.0.0.1:8995/
NODE_PATH="$pw/node_modules" node web/capture-fr3.cjs http://127.0.0.1:8995/ docs/fr3-loop.webp
```

The measurement runs five fresh browser contexts with a 390 × 860 CSS pixel viewport, 10 Mbps page network emulation and 40 ms latency. Preview time ends after both preview resources and 303 map buttons are present and two animation frames have elapsed. Ready time includes both recalculated timelines. Each cached seek measures a contact or peak jump through two animation frames. Playback sampling counts browser animation callbacks for 1.2 seconds. The script reports nearest-rank percentiles. An emulated viewport does not reproduce the CPU, GPU or thermal limits of a phone.

On an Apple M4 Pro running macOS 27.2.1 and headless Chrome 158.0.8127.108, the uncompressed Python server produced a 0.614 s preview, 8.435 s readiness and 34.2 ms cached seek at the 75th percentile. The median callback rate was 59.9 per second. The local server and public site have different transfer sizes and cache behavior.

The same script against the public GitHub Pages build at commit `2fdd545` measured 0.413 s for preview, 3.211 s for readiness and 33.5 ms for a cached seek at the 75th percentile. The median callback rate was 60.0 per second. The slowest preview took 1.413 s. This small sample describes one desktop browser under network emulation, with other simulation jobs running on the same machine.
