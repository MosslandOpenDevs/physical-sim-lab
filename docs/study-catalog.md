# From a chart to one simulation

[Open the data library](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes) · [한국어](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=shapes) · [日本語](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=shapes) · [Index](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/catalog.json) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/catalog.sha256) · [30 example references](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/examples.json)

Start with the three bars for one question. Open a bar and inspect the original CSV fields, copy a link or save a small JSON reference. **Replay in 3D** loads the corresponding conditions. A summary can represent many trials. Where that happens, the page explains which member appears in 3D.

[![Three FR3 peak measurements in the browser, with all ten studies in the selector](study-catalog/overview-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes)

[Compare two placements in Report 02](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?pair=4609&key=2#p11) · [Reproduce the three matching rules in Python](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e9)

## What the numbers mean

The ten archives contain **323 files listed in their manifests**. Their 71 CSV tables have 198 distinct column names and **547,951 data rows**. Of those, **424,425** link to a simulation or a representative member of a group. Counts include calibration and training data, repeated settings, different sensor readings of the same motion, engine comparisons and aggregate rows. A confidence interval using the full row count as independent observations would be misleading.

Choose a study name below for its JSON metadata. The last column links to the three original rows behind that study’s opening chart.

| Study and metadata | CSV rows | With a 3D link | Chart source | Open a source row |
| --- | ---: | ---: | --- | --- |
| [FR3 offset and tilt](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/metadata/insertion.json) | 16,605 | 16,419 | `study.csv` | [#168](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=insertion&file=study.csv&row=168#record) · [#370](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=insertion&file=study.csv&row=370#record) · [#572](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=insertion&file=study.csv&row=572#record) |
| [FR3 probe](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/metadata/probe.json) | 74,544 | 48,552 | `scores.csv` | [#659](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=probe&file=scores.csv&row=659#record) · [#661](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=probe&file=scores.csv&row=661#record) · [#663](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=probe&file=scores.csv&row=663#record) |
| [FR3 joint and wrist](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/metadata/transfer.json) | 56,384 | 32,768 | `dt-250us.csv` | [#3141](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=transfer&file=dt-250us.csv&row=3141#record) · [#3139](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=transfer&file=dt-250us.csv&row=3139#record) · [#3143](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=transfer&file=dt-250us.csv&row=3143#record) |
| [G1 balance](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/metadata/balance.json) | 20,484 | 4,096 | `sweep.csv` | [#38](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=balance&file=sweep.csv&row=38#record) · [#166](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=balance&file=sweep.csv&row=166#record) · [#294](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=balance&file=sweep.csv&row=294#record) |
| [FR3 inference budget](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/metadata/step.json) | 101,376 | 50,176 | `clean.csv` | [#2042](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=step&file=clean.csv&row=2042#record) · [#2045](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=step&file=clean.csv&row=2045#record) · [#2048](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=step&file=clean.csv&row=2048#record) |
| [FR3 wrist outage](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/metadata/wrist.json) | 145,408 | 145,408 | `tail.csv` | [#4600](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=wrist&file=tail.csv&row=4600#record) · [#4603](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=wrist&file=tail.csv&row=4603#record) · [#4606](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=wrist&file=tail.csv&row=4606#record) |
| [G1 ankle support](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/metadata/foothold.json) | 67,513 | 67,513 | `support.csv` | [#3717](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=foothold&file=support.csv&row=3717#record) · [#3719](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=foothold&file=support.csv&row=3719#record) · [#3720](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=foothold&file=support.csv&row=3720#record) |
| [G1 timing](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/metadata/clocks.json) | 31,881 | 31,881 | `switches.csv` | [#1796](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv&row=1796#record) · [#1797](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv&row=1797#record) · [#1803](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv&row=1803#record) |
| [Go2 landing grid](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/metadata/landing.json) | 16,380 | 16,380 | `margins/native.csv` | [#1194](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=landing&file=margins%2Fnative.csv&row=1194#record) · [#1191](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=landing&file=margins%2Fnative.csv&row=1191#record) · [#1190](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=landing&file=margins%2Fnative.csv&row=1190#record) |
| [FR3 unseen sockets](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/metadata/shapes.json) | 17,376 | 11,232 | `data/sampling.csv` | [#11](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fsampling.csv&row=11#record) · [#1415](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fsampling.csv&row=1415#record) · [#2819](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fsampling.csv&row=2819#record) |
| **Total** | **547,951** | **424,425** | **71 tables** | **30 examples** |

Each study file lists its analysis unit, split guidance, known overlaps, missing-value conventions, units, calculation inputs, model origin and license, runtime details, commands and file hashes. Upstream model terms remain in effect. Each archive also has a data card and a separate checksum. This collection contains simulated data. It provides no measurements on physical robots.

## Three ways to check an interpretation

### 1. Ask what counts as a new observation

**[Try three matching rules](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=probe&join=xy&pair=4609#overlap).** The probe and joint sensing studies each include 5,184 training or validation positions. The map highlights the selected subset. Pick a point or use the arrow keys, open either source row, or export all matched pairs for the current rule.

[![A shared XY offset has different clearance, contact time and split in the two studies](study-catalog/split-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=probe&join=xy&pair=4609#overlap)

| Match by | Pairs | Different physical settings | Training in one, validation in the other | Both signal windows available |
| --- | ---: | ---: | ---: | ---: |
| X and Y | 5,156 | 236 | 17 | 5,049 |
| X, Y and clearance | 5,086 | 166 | 0 | 4,981 |
| X, Y, clearance and contact time constant | 4,920 | 0 | 0 | 4,821 |

For example, generator ID 4625 has the same XY offset (+0.291, +3.515 mm) in [probe row 4,609](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=probe&file=fixtures.csv&row=4609#record) and [joint sensing row 4,592](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=transfer&file=fixtures.csv&row=4592#record). Its clearance, time constant and split are 0.25 mm, 10 ms and validation in the first file, and 1 mm, 30 ms and training in the second. The split discrepancy matters **if you pool the archives** and want to test generalization to unseen locations. For that question keep every occurrence of the same XY pair together. To compare measurements under matching socket settings, join on all four fields and retain the protocol label. Even matching settings can yield different observations.

The other studies have their own units of analysis. The wrist study reuses the 1,024-position inference grid and reproduces 6,144 earlier dense-model trials. Each new Go2 margin uses the same grid of poses. The 1 mm margin repeats 2,340 controller and pose combinations. The ankle timing study includes 248,448 drops already present in the support study. [Verify the overlap claims](../web/verify-overlaps.js) before pooling any of them.

### 2. Recount a summary from its inputs

Open [this G1 drop](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv&row=1796#record) and choose **Recalculate this row**. Input sizes appear before the download. After verifying each SHA-256 digest, a browser worker reads the archived state flags and measurements. For the same 1 ms physics step, A updates feedback every 2 ms and B every 1 ms. A passes 17 checks, B passes 14. At 564 ms both fail the support test. At 600 ms only A passes. Click either instant to view the two drops side by side.

[![One drop examined at 21 times in the browser with each support outcome and a link into 3D](study-catalog/checks-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv&row=1796#record)

A second example, [ankle row 3,719](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=foothold&file=support.csv&row=3719#record), has 48 different loads at one placement. The two symbols in each tile compare 2 ms and 1 ms steps. Choose any tile to reopen that load. [Phone capture](study-catalog/draws-en.webp)

- **Ankle support.** Classify the 48 outcomes, then take the 46th of 48 sorted travel and peak force values independently. This is the nearest-rank 95th percentile used in the original support table.
- **Predictions.** Score each prediction against the 48 binary labels. A perfect estimate of the observed fraction can still have nonzero Brier loss. The registration table scores 2,588 sites per shift and opens the largest absolute error. The calibration calculation uses ten fixed bins and awards half credit for tied scores in AUC.
- **Timing.** The pair and horizon tables use one placement and load as a pair. In the placements table, the 95th percentiles use linear interpolation on float32 samples. Retain this convention when comparing to the stored values. All 21 observations from 560 to 600 ms belong to one trajectory.

The [independent JavaScript reconstruction](../web/public/lab/data/aggregates.js) checks all fields in **99,394 rows** across seven G1 tables. Group and selection fields tell it which inputs to read. For numeric values the acceptance tolerance is `1e-11 × max(1, abs(recomputed))`. The largest absolute residual measured here was about 1.41 × 10⁻¹⁵ for a prediction statistic. This check uses stored binary records. A fresh physics run is a separate experiment.

### 3. Follow a measurement back to its command

Start at [sampling row 11](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fsampling.csv&row=11#record). A peak can occur between the 2 ms command ticks. The 250 µs record catches **264.448 N** at **3.99825 s**, compared with **167.450 N** at the controller rate. Open the original command, or choose 3D and step through the eight substeps. The sampling table preserves all 5,616 command IDs from the learned and reference tables. IDs, sensor packets and physics steps are checked before the view combines them. A row number alone cannot join these files. [Sampling row 1,415](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fsampling.csv&row=1415#record) maps to [learned row 1,307](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fruns.csv&row=1307#record).

The [Go2 margin example](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=landing&file=margins%2Fnative.csv&row=1190#record) provides a different check. Click the source row number in the table for 18 controller and margin combinations at one pose. Replay the 0.95 mm case to see how moving the solver margin changes the trajectory. Applying a cutoff to an existing trace leaves that trajectory fixed.

## Verify a download or a citation

Hover over a displayed value for more precision where available. **All fields and SHA-256** shows the original values, full CSV line and hashes. The first data row after the header is 1. Line hashes cover UTF-8 without the line ending. Table hashes cover all original file bytes, including the header and line endings. Filtering, changing languages, sorting or moving to another page preserves the row number. A filtered CSV is a new file.

Use HTTPS or localhost for Web Crypto. The local download check reads a file in your browser. It sends no file contents. A row reference contains the study and table identifiers, source row, exact fields, hashes and canonical links. It contains no browser storage or participant details. A URL tracks the current site, so keep the JSON, table and repository revision together for a durable citation. Hashes detect changes relative to a trusted copy. They do not independently authenticate the publisher.

From a checkout with Node 24 or later and Python 3.11 or later, run the following commands. These checks use the saved measurements and no GPU. The full model training and solver commands appear in the individual guides.

```sh
npm --prefix web ci
python3 scripts/build_cable_site.py _site
python3 scripts/verify_lab_downloads.py --site _site
python3 scripts/study_catalog.py _site --check
node web/verify-rows.js _site
node web/verify-overlaps.js _site
node web/verify-aggregates.js _site
python3 -m http.server 8995 --bind 127.0.0.1 --directory _site
```

Open [the local library](http://127.0.0.1:8995/lab/data/?set=shapes&file=data%2Fsampling.csv&row=11#record) and download **Row reference**. In another terminal, give the verifier the saved file’s path.

```sh
node web/verify-rows.js _site --row "$HOME/Downloads/shapes-sampling-11.json"
```

The verifier resolves the table through the local index and regenerates the full reference. It ignores supplied links for file access and makes no external request. An unknown file, a modified field, a different digest or a changed destination fails verification. [Browser tests and screenshot commands](display.md#verify-in-a-browser) cover the visible controls and the 30 replay destinations. [Report 01](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/) retains the earlier eight-study snapshot.
