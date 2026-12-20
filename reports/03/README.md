# Report 03 · What changes the verdict?

[Interactive charts](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/) · [Download the evidence](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/data.zip)

Open the replay column of index.csv to inspect a condition. Join on (study,id). The 3,376 records have different units and must never be pooled as trials. These are simulations. No hardware validation or leaderboard ranking is implied.

|Study|Unit of analysis|A and B|Details and selection|
|---|---|---|---|
|Go2|780 base heights and rolls in combination|Reference PD and Hip39 stabilization time in ms|Empty means failed. Replay seeks to the first non-foot impact, otherwise the earlier stabilization. Compare speed only on joint passes.|
|G1|2,584 non-flat sites, each tested under 48 loads|MLP seed 1731 predicted support and empirical support in percent|Yaw and hold count. Leave one terrain family out. The replay shows the selected site on the left and a comparison site under one shared load. The two bars describe the left site only.|
|FR3|12 fixtures, shape / clearance / lateral offset in mm|Peak contact N at phase zero with live wrist sensing and a 50 ms freeze|Outcome in each arm. Both use the same packet, 250 µs integration and 2 ms sampling. A sampled peak can miss a transient.|

In the extracted ZIP, source_a and source_b point to one-based CSV lines including the header, or a zero-based byte offset into flags.bin (48 bytes per site, zero means supported). See sources.json for paths relative to web/public. Verify with `shasum -a 256 -c SHA256SUMS`. G1 scores.csv reports Brier loss (lower is better). Compare the site-weighted result with an unweighted mean across the six held-out families. Large families dominate the former. FR3 has only one packet per paired condition, so the differences cannot establish a general effect of stale measurements.

From the repository root, run `python3.12 reports/03/build.py` to regenerate and add `--check` to verify all archived files against the repository. Serve the built demos and run `node reports/03/check.cjs http://127.0.0.1:46502/` with Playwright installed. The capture script accepts the same base URL.
