# Go2 landing recovery across release poses

To bring your own gains to these 780 poses, open the [multi-pose challenge](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/). [Its companion study](go2-grid.md) tests the contact rule and the model’s collision margins separately.

[Open the paired viewer](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/) · [Download the results](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/recovery.csv) · [Challenge rules](../README.md#go2-landing-challenge) · [Generator](../web/run-go2-recovery.js)

The [public challenge](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/) ranks submissions at a single initial pose. Here we ask whether the ordering of its two successful reference controllers persists at other poses. The map has no effect on challenge scores.

[![Two Go2 replays with measured foot contact bands and the corresponding condition map.](display/go2-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?height=48&roll=31&frame=900)

## Three comparisons

| Release pose | A · Reference PD | B · Damped PD | Measured difference |
| --- | ---: | ---: | --- |
| [40 cm, 8°](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?height=40&roll=8&frame=83) | 330 ms | 310 ms | Both have four feet down at 166 ms. B settles 20 ms sooner. |
| [40 cm, 28°](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?height=40&roll=28&frame=221) | 610 ms | 648 ms | Both first touch at 124 ms. Four feet touch at 442 ms for A and 500 ms for B. |
| [48 cm, 31°](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?height=48&roll=31&frame=803) | 1,374 ms | Failed | B makes non-foot contact at 1,606 ms. |

A stabilizes earlier in 114 pairs where both runs succeed, B in 628. Four pairs tie at 2 ms resolution. A alone recovers at ±31° for 44, 48 and 52 cm. Both fail in 28 conditions. Across the 780 settings, A succeeds 752 times and B succeeds 746 times. The ranking depends on the chosen metric as well as the initial pose.

## Model and test design

- We used [the Go2 binary](../web/public/robots/assets/go2.mjb) and [the challenge evaluator](../web/public/robots/landing/challenge.js) with MuJoCo WASM 4.1.0, Node.js 25.4.0 and 2 ms integration steps. See [the model license](../web/public/robots/assets/go2-LICENSE.txt).
- The base starts at 36 through 80 cm above the floor in 4 cm increments. Initial roll varies from −32° through +32° in 1° increments. Both controllers start from the same home joints and zero velocity. All sampled launches start clear of the floor. The drop distance of the feet varies with body roll.
- The same proportional and derivative gains apply to all twelve actuators. A uses 34 and 2.4, B uses 42 and 3. Both use zero target offsets and actuator limits from the model. Changing both gains prevents attributing the difference to damping alone.
- We record one deterministic three-second rollout per pose and controller. The 1,560 records cover 780 paired settings including opposite roll directions. They are not independent random draws. The sweep was chosen after exploring some release poses, so it is descriptive. There is no estimate of real-world success probability or hardware validation.
- Each step checks four distinct foot contacts, base height ≥ 0.16 m, tilt ≤ 12°, linear speed ≤ 0.14 m/s and angular speed ≤ 0.55 rad/s. Any contact between the floor and another robot geometry during the trial disqualifies it. Stabilization time is measured from release to the start of the final unbroken stable interval. At least 0.40 s of stability must remain at the end.
- The rendered shell is a schematic articulated model driven by the simulator's body transforms. Choose **Collision shapes** for the contact primitives. Rings and time bands mark observed contacts. A contact flag is binary and does not measure force.

## Reuse the data

The CSV contains one row per run. Pair by `baseCm` and `rollDeg`. The `controller` field is 0 for A and 1 for B. Keep paired rows together in any train/test split. Also group mirrored rolls if testing generalization to new tilt magnitudes.

| Field | Meaning |
| --- | --- |
| `firstFootMs`, `fourFeetMs` | First sample with any or all four feet touching |
| `nonFootMs` | First floor contact by a non-foot geometry, blank if absent |
| `stableMs` | Start of final stable interval, blank on failure |
| `minBaseMm`, `peakTiltDeg` | Minimum base height and maximum unsigned tilt over three seconds |
| `failure` | Disqualifying event or missing terminal stability, blank on success |

The browser recalculates the selected two runs and checks both summaries before enabling replay. Select **Download A/B traces** for 3,002 rows with time, height, tilt, four individual contact flags and a cumulative non-foot contact flag. Frame 0 is the initial state. Frame 1500 is the three-second endpoint.

## Reproduction

From the repository root, regenerate the table and verify representative poses. The generator overwrites the tracked CSV.

```sh
npm --prefix web ci
node web/run-go2-recovery.js
node --test web/recovery.test.js web/landing.test.js
git diff --exit-code -- web/public/robots/landing/recovery.csv
```

| File | SHA-256 |
| --- | --- |
| go2.mjb | `e043ddc38513dfb1478a79ef77161f75eaa543976dc06439478b7169516766fd` |
| recovery.csv | `25ef0e1bbb3a3f1390a229f771de43ca73551771e0310af59de73bd43eb493e9` |

After the [browser setup](display.md#verify-in-a-browser), run the replay checks at three viewport sizes.

```sh
NODE_PATH="$pw/node_modules" node web/check-recovery.cjs http://127.0.0.1:8995/ "$pw/recovery"
```
