# G1 walking challenge entries

Your **display name** appears on the public board. You can use English, Korean or Japanese. Your **filename** is your GitHub handle in lowercase plus `.json`, for example `my-lab.json`. Open a pull request with only your parameter file. To update an entry, edit the same file.

[![G1 walking challenge replay and ranked results, including a recorded fall.](../../docs/g1-walking-challenge.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/g1/#leaderboard)

1. Open the [G1 walking challenge](https://mosslandopendevs.github.io/physical-sim-lab/robots/g1/#try-controller).
2. Enter your controller name, tune the scales and offsets, and select **Evaluate here**. Download the entry when ready.
3. Fork the repository, rename the download to `<github-handle>.json` using lowercase, and add it to this directory. Open a pull request with that file. Update the same file to replace your entry.
4. Read the generated score in the **Publish browser demos** workflow summary. After review and merge, the workflow rebuilds the public leaderboard.

Example submission:

```json
{
  "name": "Reduced hip-pitch action",
  "scale": [0.8, 1, 1, 1, 1, 1],
  "offset": [0, 0, 0, 0, 0, 0]
}
```

Each array lists hip pitch, hip roll, hip yaw, knee, ankle pitch, and ankle roll, in this order. Each value applies to both legs. Scales range from 0 to 1.5. Offsets range from −0.15 to +0.15 radians. The file must be at most 4 KiB. Controller names can contain at most 40 characters.

Scores use the pinned 12-action Unitree G1 policy and the joint target calculation `neutral + 0.25 * learnedAction * scale + offset`. See the [fixed trial and scoring rules](../../README.md#g1-walking-challenge).
