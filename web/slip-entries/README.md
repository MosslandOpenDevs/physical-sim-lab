# G1 low-grip challenge entries

[![G1 low-grip trial replay and leaderboard](../../docs/g1-slip-challenge.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/#leaderboard)

Tune a controller in the [browser challenge](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/#leaderboard), preview it, and download the JSON. Rename it to `<github-handle>.json` in lowercase and submit it here by pull request. Use a file of at most 4 KiB and a name of at most 40 characters.

```json
{"name":"Shorter steps","slow":0.82,"scale":0.9,"trigger":1.1}
```

`slow` multiplies the course speed command (0.45–1). `scale` multiplies the learned hip-pitch action on both legs (0.65–1.15). `trigger` is the base X position in metres at which adaptation starts (0.70–1.50). The controller returns to the original command once past the strip. [Scoring and fixed cases](../../README.md#g1-low-grip-recovery)
