# G1 Research Workspace · 50 ms within a stride

[Open the workspace](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/) · [Paired CSV](../web/public/robots/workspace/pairs.csv) · [Underlying protocol and model provenance](g1-balance.md)

A walking policy commands 1 m/s on level ground. Does shifting a push by one 50 ms phase bin change which walks cross the fall threshold? This is a secondary analysis of the existing 4,096 MuJoCo runs. The browser recomputes the selected pair plus an unperturbed walk. It checks the two summaries against the archive with an absolute tolerance of 10⁻⁶ per numeric field.

The archived outcomes appear before the simulation ends. The opening pair also shows two frames captured from an earlier run of the same page, labeled **Recorded frame** until the live 3D view replaces them. The unperturbed walk is only needed for the overlay, so it runs after the pair.

| Push duration | Pairs | Both upright | Both fell | Only A fell | Only B fell |
|---|---:|---:|---:|---:|---:|
| 100 ms | 1,920 | 1,741 | 91 | 43 | 45 |
| 200 ms | 1,920 | 1,771 | 79 | 32 | 38 |
| Total | 3,840 | 3,512 | 170 | 75 | 83 |

Match direction, impulse and duration. For each of those 256 combinations pair each of 15 starts with the next one, excluding wraparound. A starts at 2.400 s plus its offset. B is 50 ms later. Each simulation ends at 8 s from reset, so B has 50 ms less post-push observation. The latest recorded fall is 2,632 ms after a push, within both windows for every pair. The 158 changes (4.11%) are descriptive. Adjacent pairs share trials. These results do not estimate an independent probability of falling, imply a safer delay or test transfer from the separate foothold rig.

## Reading a trace

- Time zero is each push onset. The shaded band is the push. Pink dashes mark the first fall and, on the height trace, the 0.50 m threshold. The first sampled pelvis height strictly below it is a fall. Upright does not require returning to the original path.
- A ghost uses the no-push pose at the same absolute simulation time. The circular inset spans 1 m around the pelvis. Pink marks the projected center of mass of the pelvis subtree. Colored dots are foot-floor contacts with positive vertical load. Their convex hull can collapse to a point, a line, or nothing. Other contacts after a fall are excluded. This is not a dynamic stability test.
- The maximum absolute joint actuator torque excludes the six floating-base degrees of freedom. The interval starts at the displayed time. The final state without an outgoing interval is omitted. CSV traces use SI units except milliseconds and degrees. Missing fall times in pairs.csv mean no fall. The change column is B's fall indicator minus A's.
- At +762 ms in the default case, A has zero load on both feet and B has about 333 N under its left foot. A crosses the height threshold 100 ms later. A single frame cannot establish the cause.

## Reproduce

After installing the [web dependencies](../web/package.json), run from the repository root.

```sh
node web/workspace-data.js
node --test web/workspace.test.js
git diff --exit-code -- web/public/robots/workspace/pairs.csv
```

To refresh the recorded frames of this page and the [terrain page](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html) after a change to the opening pair, the camera or the lighting, serve a built site and run the capture with Playwright and `cwebp` installed.

```sh
node web/capture-stills.cjs http://127.0.0.1:8995/ web/public/robots/workspace
```

With Playwright available, run `node web/check-workspace.cjs https://mosslandopendevs.github.io/physical-sim-lab/` to check the deployed player. For each comparison the download button exports two synchronized traces sampled every 2 ms.

[Mobile view · second example, torque trace](workspace-mobile.webp)
