# FR3 column insertion entries

[![FR3 insertion routes and leaderboard](../../docs/fr3-column-insertion.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/insertion/#leaderboard)

Tune the elbow angle and preparation fraction in the [browser challenge](https://mosslandopendevs.github.io/physical-sim-lab/robots/insertion/#leaderboard). Download your JSON, rename it to `<github-handle>.json` in lowercase, and add it here in a pull request. The workflow evaluates the [fixed insertion trial](../../README.md#fr3-column-insertion). Merged entries appear on the public leaderboard.

```json
{"name":"Example detour","joint3":1.08,"prep":0.28}
```

`joint3` is the elbow reconfiguration target for joint 3, in radians (−1.56 to +1.56). `prep` is the fraction of the four-second trial spent repositioning before the approach (0.10 to 0.60). Use a name of up to 40 characters and a JSON file of up to 4 KiB.
