# 04 · Still upright. Did it get through?

[Interactive report](https://mosslandopendevs.github.io/physical-sim-lab/reports/04/) · [Research Workspace](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html) · [17 results](../../web/public/robots/workspace/terrain.json)

[![Two simulated G1 walks at the first step](../../web/public/reports/04/en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?a=stairs3&b=stairs4&ms=2398)

## Protocol

The 12-actuator G1 model and recurrent policy are from the [existing walking experiment](../../docs/g1-balance.md). See the [model license](../../web/public/robots/g1/UNITREE-LICENSE.txt). The policy receives proprioception, command and gait phase, with no map or terrain label. Its training distribution is unknown here. This is a whole-body simulation with a simplified upper body, separate from Report 03's ankle fixture. No hardware trials or new training were performed.

We used MuJoCo WASM 4.1.0, a fixed 1 m/s command and 8 s per run. Control updates every 20 ms. The 4,000 measurements start at 0 and end at 7.998 s, before each 2 ms interval. There is one deterministic trajectory per setting. No randomization, repeated seeds or inference about population success rates.

The test strip runs from x = 1.5 to 3.2 m. The entire track spans y = ±2.5 m. Outside the decks the safety floor is at z = −0.1 m. The entry is level. The controller, initial state and all other parameters are shared.

| Course | Variation | Passed | Fell | Short |
|---|---|---:|---:|---:|
| Level | μ = 1 | 1 | 0 | 0 |
| Low grip | strip μ = 0.50, 0.25, 0.12, 0.08 | 2 | 2 | 0 |
| Ramp | rise 6, 12, 18, 24 cm over 1.7 m with a level exit | 4 | 0 | 0 |
| Two steps | rise 3, 6, 9, 12 cm per step, one at each boundary | 2 | 1 | 1 |
| Depression | depth 2, 4, 6, 8 cm with a return to entry height | 3 | 1 | 0 |

A fall is the first simultaneous crossing of **pelvis clearance < 0.50 m and pelvis tilt ≥ 45°**. Clearance is vertical distance above the nominal surface directly below the pelvis. It can change abruptly at an edge. This study-specific rule differs from the absolute height rule of the flat push study. A pass requires no fall and pelvis x > 3.2 m at the final sample. A non-fall short of the exit is recorded separately. There is no minimum end speed or lateral accuracy requirement.

## What to inspect

- [Step edge at 2.398 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?a=stairs3&b=stairs4&ms=2398). The right knee link first contacts the 9 cm edge at x = 1.500 m. The fall follows 124 ms later. The 12 cm run contacts the edge at 2.088 s but remains short of the exit. Contact alone is insufficient to classify a fall.
- [Low grip at 3.308 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?a=flat&b=slick4&ms=3308&metric=loadedSpeed). The ankle reaches 6.084 m/s under load before the 3.408 s fall. Ankle translation includes foot roll and cannot isolate slip at the contact patch.
- [After leaving the depression](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?a=ramp4&b=dip4&ms=4424). The pelvis is at x = 3.720 m at the fall. The first non-foot contact follows at 4.538 s. Contact timing suggests mechanisms to investigate, not a causal diagnosis.

## Data and replication

In the JSON, entry is the first foot contact with positive normal force on the central deck (including an edge). Impact is the first such contact between any deck or floor and a non-foot robot link. Hit gives that link and world XYZ in metres. The pink marker is visible within 50 ms of impact. The load arrows use positive vertical components at each foot, with display length capped at 700 N. Peak is the maximum horizontal ankle-link speed in m/s among feet carrying more than 20 N from entry through the first fall or final frame. Speeds use consecutive position samples. Times are milliseconds from reset. The x coordinate is sampled at fall or the final frame. Null means no event. Export both traces from the player for all 8,000 rows, including torque and center-of-mass height.

From the repository root, with the web dependencies installed, run

```sh
node web/terrain-study.js --check
node web/terrain-study.js --check --no-midphase
node --test web/terrain.test.js
```

The first command recomputes the archived summaries with the pinned simulator and policy. The second disables collision midphase pruning to test the conservative world bounds after modifying the static boxes. It must reproduce the same summaries. Use the first command without --check to regenerate. With Playwright installed, run `node web/check-terrain.cjs https://mosslandopendevs.github.io/physical-sim-lab/` for the report and player.
