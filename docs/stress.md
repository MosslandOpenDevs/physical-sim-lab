# FR3 tilt and friction atlas

[Open the interactive atlas](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress) · [Inspect the training data](feedback.md) · [Base fixture](insertion.md)

## Can a small wrist rotation change which policy works?

The three frozen policies from the [contact policy test](feedback.md) receive the same two sensor features, normal-load centroid and total load. The fixed controller uses only the sign of the centroid. All three act at most once, at the first sample above 5 N. They get no tilt or friction input. The experiment changes two aspects of contact while leaving the controller code, weights and 4 s budget fixed.

- **Wrist tilt** rotates the desired wrist frame about its nominal local Y axis. The approach axis, socket and commanded wrist path stay fixed. Rotating the attached plug changes where its tip meets the rim. The offset input specifies a wrist target. It is not the measured lateral error at the tip.
- **Sliding friction** sets the same sliding coefficient on the plug and all four walls. The earlier fixture used 0.35 on the plug and 1.0 on the walls. The zero-tilt, unit-friction slice provides a numerical cross-check against those earlier conditions.

| Input | Values | Count |
| --- | --- | ---: |
| Signed target offset | 0 plus both signs of 0.05 to 6.85 mm by 0.20 mm | 71 |
| Wrist tilt | −4°, −2°, 0°, +2°, +4° | 5 |
| Sliding friction coefficient | [0.15](../web/public/lab/stress/sweep-15.csv), [0.50](../web/public/lab/stress/sweep-50.csv), [1.00](../web/public/lab/stress/sweep-100.csv) | 3 |
| Contact time constant | 15 and 25 ms | 2 |
| Correction | Fixed, Affine and Flow | 3 |

The Cartesian product contains 2,130 physical settings and **6,390 deterministic trials**. Each CSV covers one friction coefficient. The grid includes the original 300 nominal policy evaluations as cross-checks. Do not pool them as independent samples. There is no retraining, injected centroid bias or real hardware in this experiment.

## What changed

[![The FR3 comparison at −4° shows a successful fixed correction and an off-center Flow correction, synchronized loads and a map of differences.](fr3-stress.png)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress)

At +6.85 mm, μ = 0.50 and 25 ms, tilting the wrist from 0° to −4° changed the centroid at the trigger from 1.417 to 5.000 mm. Flow changed its commanded shift from −7.616 to −2.071 mm. The fixed correction stayed at −3.500 mm. The two policies exchanged outcomes. Training covered only the untilted wrist.

| Policy | Endpoint seats | Final holds | Seats shorter than 0.20 s | Median hold start among held trials |
| --- | ---: | ---: | ---: | ---: |
| Fixed | 1,613 | 1,604 | 9 | 3.044 s |
| Affine | 1,372 | 1,368 | 4 | 3.044 s |
| Flow | 1,409 | 1,406 | 3 | 3.044 s |

Across matched conditions, Flow alone held in 184 comparisons against Fixed. Fixed alone held in 382. The full-grid ordering depends on the weighting of tilts and offsets. There is no measured distribution of installation errors in this study.

## Read the atlas

Each map fixes friction and contact time constant. The five rows represent tilt. Each of the 71 columns is one offset. The central gap from −0.05 to +0.05 mm contains the zero-offset condition. Cells marked **+** indicate that both policies held. **A** or **B** marks the only policy to hold. **×** means neither held.

**Find a split** chooses the largest final depth difference among cells where only one policy held. **Peak gap** selects the largest absolute peak load difference in the current slice. **Zero tilt** keeps all other settings unchanged. Click a cell to run its two controllers in 3D. The arrow keys move focus among cells and Enter selects one. The share link restores the metric, controllers, physical settings, camera and time.

Switch the map to peak load or normal impulse to see the signed difference B minus A. The color scale adjusts to the largest absolute difference in the current slice. Teal indicates a lower value for B. A smaller load can accompany a failure to engage, so read it together with hold status.

## Metrics

- **Seated** requires tip depth ≥24 mm and lateral center error ≤2 mm at the 4 s endpoint. The badge reports this endpoint criterion.
- **Held** requires the same limits at all 101 samples from 3.800 through 4.000 s. This measures a final uninterrupted interval under active position control. It does not measure passive retention after release.
- **Stable from** is the first timestamp in the final uninterrupted sequence meeting both limits. It is blank if the final frame fails. An endpoint seat can have a shorter hold than 0.20 s.
- **P95 peak** is the nearest-rank 95th percentile of the maximum per-step sums of plug normal forces across trials, including failures.
- **Normal impulse** is the sum of those per-step normal loads multiplied by 0.002 s. It accumulates contact throughout the run. It is a scalar load integral in N·s. Opposing contacts add, so it cannot be interpreted as net change in momentum.

The [CSV schema](feedback.md#data-split-and-outcomes) adds `friction`, `tiltDeg`, `impulseNs`, `stableFrom` (s) and `held`. Depth and lateral distance remain in mm. The downloadable A/B time series use SI units.

## Reproduce

Use the same pinned arm and [local build](insertion.md#reproduce). The first command below rebuilds all three CSV files using the committed weights. To run one friction slice, append `0.15`, `0.5` or `1`.

```sh
npm --prefix web ci
node web/run-fr3-stress.js
node web/plot-fr3-stress.js
node --test web/fr3-stress.test.js
```

The tests check row completeness, recover the previous nominal results, verify the commanded tilt sign against the pose matrices, exercise the 0.20 s boundary and re-integrate the load traces for selected cases. This study covers a limited family of aligned square fixtures. It does not establish field reliability, component strength or safe robot settings.

## Repeat the training

[Compare five training seeds](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&replicas=1). In this mode each dropdown selects a Flow network trained from scratch on the same 183 corrections. The map still fixes friction and time constant. The table below it groups all 2,130 matched settings by the number of networks that held. Click **Find a split** to inspect a case where the two selected fits disagree, if one exists in the current slice.

The additional seeds are 17, 37, 79 and 101. They change network initialization, minibatches, noise and interpolation times. Each uses the same model architecture, 5,000 optimizer steps and a fixed zero latent at inference. The original seed is 1731. Its 2,130 Flow trials are reused from the stress sweep. The other four fits contribute 8,520 new trials. There are still only 2,130 physical settings.

| Training seed | Held at zero tilt / 426 | Held across all tilts / 2,130 |
| --- | ---: | ---: |
| 1731 | 389 | 1,406 |
| 17 | 377 | 1,367 |
| 37 | 377 | 1,363 |
| 79 | 379 | 1,365 |
| 101 | 379 | 1,378 |

All five models held more often than Fixed at zero tilt and less often across the full grid. Of 2,130 matched settings, the number that held with 0, 1, 2, 3, 4 or 5 models was 723, 29, 5, 11, 3 and 1,359 respectively.

Use the [training environment](feedback.md#reproduce) and run these commands from the repository root. The training command writes one weights file for each seed. The rollout command writes one CSV spanning all friction levels.

```sh
for seed in 17 37 79 101
do
  .venv-flow/bin/python scripts/train_fr3_flow.py --seed "$seed"
  node web/run-fr3-stress.js --seed "$seed"
done
node --test web/fr3-seeds.test.js
```

The test verifies identical pre-correction observations and physical inputs for each matched setting. It checks model hashes against the training CSV, reevaluates the stored correction from the weights and replays selected cases through MuJoCo. Differences between these five fits describe training variability under the chosen protocol. They provide no estimate of real-world uncertainty.
