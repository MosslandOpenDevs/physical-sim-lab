# Go2 · 780 landing poses

This separate track keeps the [single-pose challenge](../landing-entries/) unchanged. The evaluator accepts one UTF-8 JSON file per GitHub handle. Only controllers merged into this directory can appear on the public grid. The calibration workflow uses a temporary directory and deletes every test entry.

## Submit

[Open the experiment](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/) · [Public board](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/#leaderboard) · [Scoring and checks](../../docs/go2-grid.md)

Run all 780 before exporting. Choose **Download entry**, then **Load JSON** to review the file. Open a pull request adding just that file here. Edit the same file for a new attempt. Check the provisional Go2 grid scores in the **Publish browser demos** workflow. A review and merge are required for publication. Keep your local CSV, image, traces and run record out of the pull request.

## File format

Use your GitHub handle in lowercase for the filename, for example `my-lab.json`. Keep the file at or below 4 KiB. Choose a public display name of 1–40 characters. Start with a letter or a digit. Korean and Japanese names are welcome. Spaces, periods, hyphens and underscores are allowed after the first character. Both filename and display name will be public. Use a lab alias if appropriate.

```json
{
  "name": "Lab 7",
  "kp": [39, 34, 34],
  "kd": [2.4, 2.4, 2.4],
  "offset": [0, 0, 0]
}
```

Each array is ordered **hip, thigh, calf** and applies to every leg. The limits are 0 to 100 for proportional gains, 0 to 10 for derivative gains and −0.30 to 0.30 radians for target offsets. Use finite numbers. Leave out scores, scripts, URLs and additional fields.

## Reproduce the evaluation

From the repository root with Node 24, put your JSON in a separate directory to try it locally.

```sh
npm --prefix web ci --ignore-scripts
node --test web/landing-grid.test.js
node web/run-landing-grid.js --dir /path/to/entries --output /path/to/new-results
```

A clean run also recalculates the three published examples and checks the CSV bytes. You can add `--cache /path/to/trusted-local-cache` for repeat runs. Use only caches created by your own evaluator. See the [protocol](../public/robots/landing-grid/protocol.js) and [trial loop](../public/robots/landing-grid/trial.js).

The primary score is the number of successful landings out of 780. For equal counts, the lower 90th percentile time among successful poses wins. Equal pairs share a place and a controller with no successes stays unranked. All poses are public. Scores measure this one model, controller family and fixed set of initial states.
