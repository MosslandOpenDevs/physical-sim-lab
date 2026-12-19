# G1 · What changes when a whole terrain family is held out?

[Open the map](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?a=505&b=489&ms=510#unseen) · [Predictions](../web/public/robots/foothold/unseen/predictions.csv) · [All scores](../web/public/robots/foothold/unseen/scores.csv) · [Split and input hashes](../web/public/robots/foothold/unseen/folds.json) · [Rig and outcome definitions](g1-foothold.md)

![Prediction errors on a stepping stone and the 48 load choices](g1-unseen-en.webp)

On the stepping stone, sites 505 and 489 have identical 28 height readings and the same nominal touchdown state. The network trained without stepping stones (seed 1731) predicts 12.0% support at both. One supported 48 of 48 simulated loads and the other 3 of 48. This pair was chosen after inspecting the original study. The ambiguity in these inputs limits what a deterministic predictor can distinguish.

## Results

Lower Brier scores indicate smaller squared errors. The model order changes under both weighting choices for all three seeds. The six terrain rows each use their own separately fitted models. The last two rows summarize the same predictions.

| Held out | Sites | Logistic | MLP 1731 | MLP 17 | MLP 37 |
|---|---:|---:|---:|---:|---:|
| Step edge | 132 | .2076 | .2790 | .2774 | .2557 |
| Gap | 164 | .0548 | .0422 | .0433 | .0430 |
| Narrow beam | 124 | .0789 | .0899 | .0824 | .0857 |
| Stepping stone | 1,020 | .0609 | .0621 | .0606 | .0608 |
| Offset slabs | 1,140 | .1212 | .0747 | .0795 | .0754 |
| Slope | 4 | .5435 | .5726 | .5460 | .5637 |
| Equal sites | 2,584 | .0962 | .0796 | .0807 | .0780 |
| Equal terrains | 2,584 | .1778 | .1868 | .1815 | .1807 |

Stepping stones and offset slabs supply 83.6% of sites. Equal terrain weighting gives the four slope sites one sixth of the total weight. Neither aggregation estimates terrain frequencies in deployment. The flat floor was already absent from fitting. It provides a separate control with four sites evaluated under six folds, all with 48/48 support. Its pooled score counts 24 site–fold pairs and reuses the same four sets of observations.

## Design and limitations

- Each fold removes one family from both development splits before computing normalization on 102,400 retained training rows. The other 5,120 rows provide validation diagnostics only. Each site has 28 terrain heights at 40 mm spacing and five nominal touchdown variables. Features are standardized and clipped to ±6.
- We reuse the [original training functions](../scripts/train_g1_foothold.py). Logistic regression and the 128/128/64 SiLU network receive identical input features. Each MLP trains for 30 epochs with fixed seeds 1731, 17 and 37. No fold-specific tuning. The training support rate and fraction of near-level height samples provide two simple controls.
- At each site a single probability is compared against each of 48 binary support outcomes. For support fraction y the mean Brier score is y(1−p)² + (1−y)p². ECE is the weighted sum of absolute differences between predicted and observed rates in ten equal-width probability bins, pooled after choosing the weights.
- 124,032 labels come from the existing AnkleUpright 2 ms rig with centered sampling. The same load draws recur across sites. These are dependent simulated ankle outcomes. No new physical trials, full-body walking scores or hardware validation are claimed. The question was developed after reviewing the public evaluation data.
- Choose an excluded terrain to open its largest absolute MLP error. Clicking a cell sets A and chooses B at the same angle with the largest difference in support count, breaking ties by proximity then site order. A single-site angle can repeat the same site. Each numbered button opens that load on both sides. The holdout links below the 3D views identify these predictions. The older prediction analysis further down the page uses its own original training set.

## Reproduce

From the repository root with Python 3.11, MuJoCo 4.1.0, NumPy 2.4.6, PyTorch 2.9.1 and the installed web dependencies, run the following. Training rewrites predictions.csv and folds.json. Index digests use zero-based little-endian int32 row indices. Normalization hashes concatenate float32 means and scales.

```sh
python scripts/g1_unseen.py
node --test web/unseen.test.js web/foothold.test.js
```

For a locally built site with Playwright available, run `node web/check-g1-unseen.cjs http://127.0.0.1:46500/`. The browser test changes the excluded family, seed, weighting and shared load, then reopens the replay.
