# What changed in 250 microseconds?

**[Compare two controllers at their own peaks](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay).** Start the same 2 ms clock 500 µs later. Which load is larger now? [Waveform, 324 paired results and replay checks](peaks/)

[Inspect the peak in 3D](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay) · [Slide the first reading](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling) · [한국어](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling) · [日本語](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling) · [Experiment design](../fr3-shapes-design.md)

The FR3 plug catches on the lip of a square socket. At **3.99800 s** the summed wall load is **147.527 N**. Just **250 µs** later it reaches **264.448 N**. The view below shows the second instant. The ring marks the contact carrying the strongest normal force. The value in the corner sums the normal forces across all plug-wall contacts.

[![Two FR3 plug poses at 3.99825 s with normal loads of 155.496 and 264.448 N](contact-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay)

[Shift the clock in Report 02](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?every=2000&phase=250#p9) · [Reopen both peaks for any of the 648 commands](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?rank=1#p10) · [Run the Python comparison](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e8)

### Inspect one change

1. Use the **−** button under the two cutaways, then **+**. Watch the live force on side B. Both poses come from the same run. The **167.5 N** under B is the largest reading on the separate 2 ms control trace. The gap and force in the 3D view refresh at each physics step.
2. Choose **Pose and forces · JSON**. Check `instantUs`, both source IDs and the contact points. The points are in socket coordinates in millimetres. Select **Robot arm** to inspect the entire pose or return to the cutaway and zoom up to 2.5×.
3. Open the [16 ms graph](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling). Set the period to 2 ms and switch between [0 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3240&us=3240000&phase=0&frame=3240000&magnify=2#sampling) and [250 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling). The first clock sees its largest value at 3.24000 s. The second catches the late spike. Each records exactly 2,000 samples.
4. Select **Omit the final 2 ms**. The range across the eight peaks drops from **96.998 N** to **0.378 N**. These two windows end at 4.000 and 3.998 s respectively, excluding the endpoint. Every clock loses the same interval. No force sample exists at 4.000 s.
5. **All starting times · CSV** exports both sides and all periods available at the chosen integration step. **Copy this instant** preserves the timing, camera magnification, socket and controller pair. Changing the integration step or the motion at evaluation starts another simulation.

[![The 250 µs phase catches the final peak. The eight buttons show measured maxima, with bar heights measured from zero.](clocks-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling)

### How often does the choice matter?

This follow-up uses the 648 learned trials in the primary block with no wrist freeze. All use 250 µs integration and a probing motion at evaluation. The 54 distinct fixtures each appear under three training seeds and four model configurations. The eight clock offsets observe the same trajectory. Treating them as extra trials would inflate the sample size.

For each run, take the maximum recorded wall load for every offset. Subtract the smallest of those peaks from the largest. P95 uses nearest rank over all 648 ranges, including zeroes. The 1 N and 10 N cutoffs describe the distribution. They have no hardware safety interpretation.

| Logging period | Offsets | Range >1 N | Range >10 N | P95 | Largest | Range >1 N without last 2 ms |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 ms | 8 | 81 | 9 | 3.336 N | 96.998 N | 80 |
| 1 ms | 4 | 46 | 3 | 1.571 N | 47.824 N | 45 |
| 500 µs | 2 | 20 | 2 | 0.507 N | 47.147 N | 19 |
| 250 µs | 1 | 0 | 0 | 0 N | 0 N | 0 |

The 250 µs row has one possible start, so the range is zero by construction. A finer physical model could give a different answer. The extreme example was chosen after inspection. Removing the terminal bin was a second, exploratory check. The control-aligned 2 ms clock alone missed the dense peak by more than 1 N on 27 of these 648 rows. That count asks a different question from the 81 above.

### Check the measurements

[Offset records](evidence/phases.csv) · [16,000-point example](evidence/force.csv) · [Native trial](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fsampling.csv&row=11#record) · [Chrome](evidence/phase-chromium.json) · [WebKit](evidence/phase-webkit.json)

- Each source `id` has eight offsets. `earlyPeakUs` and `earlyPeakN` cover times below 3,998,000 µs. `lastN` is the sample at 3,998,000 µs plus `phaseUs`. Zero load throughout a window leaves the peak time blank. Ties use the earliest positive maximum. To reconstruct a 1 ms clock starting at 250 µs, take the larger of the 250 and 1,250 µs maxima.
- The [native instrument](../../scripts/study_fr3_sampling.py) reuses each recorded correction. The new view stores MuJoCo integration state once per control tick, after applying the command and bias. It restores the nearest preceding state in separate solver data and advances to the requested force sample. Positions and solver forces refer to the start of the integration interval.
- Each browser reconstructed two instants per phase for all 648 commands. The first is the peak before the last bin, or the phase origin for an unloaded trace. The second is the final reading. All **10,368** restored wall and wrist values agreed with the same browser's dense trace. Across the 5,184 records, all early peak times matched native. This isolates the clock by replaying the saved shifts. [Model inference and its numerical differences](../fr3-shapes.md#files-versions-and-audit-trail) are checked separately.

From a checkout, the first command uses only Python 3.9 or later. The remaining steps use the [web environment](../display.md) and the [native study environment](../fr3-shapes.md). The generation step writes new CSVs into a fresh directory.

```sh
python3 docs/fr3-recording/check.py
node --test web/fr3-clock.test.js web/fr3-shapes.test.js
out="$(mktemp -d)"
python3 docs/fr3-recording/phase.py "$out" --workers 3
for name in phases force; do cmp "docs/fr3-recording/evidence/$name.csv" "$out/$name.csv"; done

# Set NODE_PATH for Playwright and serve the built site locally first.
for engine in chromium webkit; do
  LAB_BROWSER="$engine" node web/check-recording.cjs http://127.0.0.1:8995/ "$out/$engine"
  LAB_BROWSER="$engine" node docs/fr3-recording/check-phase.cjs http://127.0.0.1:8995/ "$out/$engine.json" 3
done
```

| | Replay | Clock | Phone |
| --- | --- | --- | --- |
| 한국어 | [접촉점](contact-ko.webp) | [측정 시작 시점](clocks-ko.webp) | [모바일](phone-ko.webp) |
| 日本語 | [接触点](contact-ja.webp) | [記録の開始時刻](clocks-ja.webp) | [スマートフォン](phone-ja.webp) |
