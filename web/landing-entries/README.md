# Go2 landing entries

Your **display name** appears on the public board. You can use English, Korean or Japanese. Your **filename** is your GitHub handle in lowercase plus `.json`, for example `my-lab.json`. Open a pull request with only your parameter file. To update an entry, edit the same file.

[![Go2 landing replay, controller inputs, and ranked results.](../../docs/go2-landing.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/)

Add a single JSON parameter file named `<github-handle>.json` and open a pull request. Edit the same file for later attempts. Keep each submission PR scoped to that file.

The three values in each vector apply to hip, thigh and calf joints on every leg. The accepted controller family and evaluation rules are in the [challenge instructions](../../README.md#go2-landing-challenge).

```json
{
  "name": "Example team",
  "kp": [34, 34, 34],
  "kd": [2.4, 2.4, 2.4],
  "offset": [0, 0, 0]
}
```
