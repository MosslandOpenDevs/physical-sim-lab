# Learning a lateral correction from simulated contact

[Open the policy test](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy) · [See results](../README.md#contact-policy-test) · [Fixture and measurements](insertion.md)

## Question and limits

Can a single contact observation predict a relative lateral correction for a square plug? A controller should work at offsets absent from its training data and remain useful when its observation is biased. The study evaluates one fixture, one approach direction and one deterministic model of contact. A sensor on a physical robot may give different observations. A new socket, random disturbances, sensor calibration and multi-axis errors are outside this evaluation.

We use [flow matching](https://arxiv.org/abs/2210.02747) for a scalar continuous action. Related research includes [flow matching for robot manipulation](https://arxiv.org/abs/2409.01083) and [exploration and force feedback for insertion](https://arxiv.org/abs/2612.04960). This implementation fits a small conditional velocity field from synthetic labels and evaluates its decisions through the full simulated arm. It makes no claim to reproduce those papers' benchmarks.

## Separate the withdrawal command from the learned decision

In the original [fixed search](insertion.md), each withdrawal starts at waypoint 54. In the [Continuous variant](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=3.3&ac=Search&b=3.3&bc=Continuous&frame=933), the start is the previous commanded waypoint. The probe order, trigger and timing are unchanged. This is position continuity at the transition. Velocity can still change abruptly.

Across [303 paired conditions](../web/public/lab/feedback/continuous.csv), Continuous preserved all 303 seats. Peak load changed by more than 0.001 N in 180 pairs, decreasing in 123 and increasing in 57. The largest increase was 0.01432 N. At a 0.1 N reporting threshold, 120 decreased and none increased. At +3.3 mm and 20 ms the peak changed from 67.01 to 24.69 N. Threshold sensitivity matters when comparing small solver differences.

## One retry, three policies

Every controller uses the continuous withdrawal and a single relative shift. The normal loads at the first step above 5 N determine the observation. For contact i, project the vector from the plug center to the contact point onto the plug's local X axis. The signed pressure centroid c is the mean of these coordinates, in millimeters, weighted by normal load. The total normal load is F in newtons. A bias, when selected, is added once to c after this calculation. The 3D red marker represents the strongest individual contact, which can differ from c.

Only c and F reach the [correction policy](../web/public/lab/feedback/policy.js). The simulator knows the nominal geometry and initial target to convert a **relative** command to joint targets. At inference the learner receives no signed target error or socket position. When the load does not exceed 5 N, no correction occurs.

| Method | How it chooses the shift |
| --- | --- |
| Fixed | Move 3.5 mm opposite the sign of c |
| Affine | Fit correction magnitude with ordinary least squares and an intercept |
| Flow | Integrate a learned conditional velocity field for 16 explicit Euler steps |

Both fits take the same three features, `abs(c) - 4`, `sign(c)` and `(F - 25) / 25`. The regression target y is the absolute teacher shift in millimeters minus 3.5. Both recover the magnitude by adding 3.5, clip it to [0, 8] mm and apply the direction opposite c. This sign convention encodes task knowledge.

The flow model has two 32-unit hidden layers with SiLU activation. At each update it samples a standard normal z and uniform time t in [0, 1], interpolates `x = (1 - t) z + t y` and predicts `y - z` from the features, x and t. It minimizes mean squared velocity error for 5,000 AdamW steps at learning rate 0.003 with batch size 128 and seed 1731. Browser inference starts at z = 0 for deterministic comparisons. This is a fixed prediction from a learned generative model. We did not evaluate a distribution of sampled actions.

## Data split and outcomes

| File | Conditions | Rows |
| --- | --- | ---: |
| [Training](../web/public/lab/feedback/train.csv) | Both signs of 2.0 through 5.0 mm by 0.1 mm at 10, 20 and 30 ms | 186 |
| [Nominal](../web/public/lab/feedback/test.csv) | Both signs of 2.05 through 6.85 mm by 0.20 mm at 15 and 25 ms, three policies | 300 |
| [Biased](../web/public/lab/feedback/bias.csv) | Same evaluation grid and policies with +0.75 mm centroid bias | 300 |

The teacher returns the negative of the true offset when triggered. Training retains 183 rows with a correction and successful seat. The three +2.0 mm trials never trigger. All test offsets and time constants are disjoint from training. Of 100 evaluation conditions per policy, 60 lie inside the training offset range and 40 exceed it. Nominal and biased rows form pairs. These are deterministic cases, with one training seed and one bias magnitude.

| Nominal result | Within range | Beyond range | Mean lateral error beyond range |
| --- | ---: | ---: | ---: |
| Fixed | 58 / 60 | 12 / 40 | 2.372 mm |
| Affine | 58 / 60 | 40 / 40 | 0.391 mm |
| Flow | 58 / 60 | 40 / 40 | 0.161 mm |

At [the shared failure](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy&offset=2.05&tau=25), the unrounded center error is 2.00195 mm at 25 ms. No action is triggered. The overall mean error includes this failure and every other endpoint. The [biased results](../README.md#contact-policy-test) show why a binary seat count can hide precision loss.

Rows include the true target `offset` in mm, `timeMs`, `controller`, the raw pre-bias `centroidMm`, `triggerN`, signed `correctionMm`, `seated`, `depthMm`, `lateralMm`, `peakN` and retry count `attempt`. Empty observation and correction fields indicate that a one-shot policy was never invoked. The two-probe Continuous ablation does not use this observation interface.

## Reproduce

The initial run used Node 25.4.0, MuJoCo WASM 4.1.0 and CPU PyTorch 2.9.1. Use the [same model and local server](insertion.md#reproduce). Commands below replace the generated data files. To evaluate committed weights, skip the training data and Python commands.

```sh
npm --prefix web ci
node web/fr3-feedback.js continuous
node web/fr3-feedback.js train
python3 -m venv .venv-flow
.venv-flow/bin/python -m pip install torch==2.9.1
.venv-flow/bin/python scripts/train_fr3_flow.py
node web/fr3-feedback.js test
node web/fr3-feedback.js bias
node --test web/fr3-feedback.test.js
```

The [weight file](../web/public/lab/feedback/weights.json) includes the training CSV hash, seed and layer coefficients. Retraining twice produced identical weights on the development machine. Different numerical libraries can change the last digits. The [tests](../web/fr3-feedback.test.js) check the split, recompute predictions from saved observations and rerun representative conditions in MuJoCo.
