# Verification report · What changes between measurements?

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md)

2026-12-15 · [aeb8c50](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4) · [Interactive results](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=en) · [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/research/physical-sim-lab-validation-aeb8c50.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/research/SHA256SUMS)

**A robot cleared the slippery strip, then fell 182 ms later.** Across these three studies the motion can stay fixed while the answer changes with the measurement rule. The records here cover the published simulator at the revision above. The current site can evolve independently.

## 1 · Find the first fall

[Move the G1 timeline](https://mosslandopendevs.github.io/physical-sim-lab/research/?case=g1&ms=4500&lang=en) or [open the full replay at 4.500 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500&lang=en#replay) and advance 2 ms. The course checks the exit every 20 ms. The first pelvis height strictly below 0.50 m triggers a fall on a 2 ms clock. The angle of the body is not used. A clear requires the full eight seconds.

| Course and speed multiplier | Exit | Fall | Delay | Pelvis relative to 0.50 m, one step apart |
|---|---:|---:|---:|---:|
| [Reference × 0.84](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500&lang=en#replay) | 4.320 s | 4.502 s | 182 ms | +3.77 → −0.13 mm |
| [Lower friction × 0.82](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?course=slick&ms=4250&lang=en#replay) | 4.220 s | 4.250 s | 30 ms | +1.25 → −2.69 mm |
| [Faster approach × 0.82](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?course=fast&ms=4314&lang=en#replay) | 4.120 s | 4.314 s | 194 ms | +1.07 → −2.84 mm |

The first row is the late-fall example. The other two use the shorter-step reference controller. Each pair of heights comes from consecutive steps. The delay subtracts two observed event times with different sampling periods.

| [4.500 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500&lang=en#replay) | [4.502 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4502&lang=en#replay) |
|---|---|
| ![Captured in the published 3D replay · 4.500 s · +3.77 mm](screens/g1-4500-en.png) | ![Captured in the published 3D replay · 4.502 s · −0.13 mm](screens/g1-4502-en.png) |

## 2 · Change the deadline

[Compare hip position gains 34 and 39](https://mosslandopendevs.github.io/physical-sim-lab/research/?case=go2&deadline=500&lang=en) over the same 780 Go2 poses. Raising the gain increases total passes from **752 to 754**. With a 500 ms deadline the count falls from **413 to 405**. At 700 ms both pass 696 times. Failures have no stabilization time. [Scoring rule](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/go2-grid.md)

A separate [worksheet replay](evidence/classroom.json) compared gains 37 and 39. Both passed 754 poses. The 90th percentile among passes was 688 and 690 ms respectively. The 500 ms counts were 409 and 405. The worksheet pair and the main comparison use different starting gains.

## 3 · Shift the first force sample

[Offset the recorder](https://mosslandopendevs.github.io/physical-sim-lab/research/?case=fr3&phase=250&lang=en) by 250 µs without changing the four-second FR3 motion. Sampling every 2 ms gives a peak summed wall load of **167.450 N** at offset zero and **264.448 N** at 250 µs. The peak difference is 96.998 N. By contrast, the two consecutive solver readings at 3.99800 and 3.99825 s differ by 116.921 N. Excluding the final 2 ms reduces the spread across eight offsets to 0.378 N.

This example was selected after inspecting all 648 motions. Peak spread across the eight starts exceeded 1 N for 81 motions. Starting at zero missed the full-resolution peak by more than 1 N in 27. [Original row 11](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fsampling.csv&row=11&lang=en#record) · [Inspect contact in 3D](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2&lang=en#replay) · [Held-out shape comparison](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?test=primary&demo=probe&cell=138&lang=en#p7)

## Evidence and checks

| Check | Observations from the recorded run |
|---|---|
| [OpenUSD drop](evidence/drop.json) | Python 3.11.14, usd-core 26.8, MuJoCo 4.1.0. With a 1 ms step the first contact was at 0.320 s. The block centre was 0.099892 m high at 2 s. |
| [Data](evidence/datasets.json) | 10 archives, 165,830,859 bytes. The 71 CSV tables hold 547,951 rows, including repeated measures, aggregates and training rows. [424,425 link to a replay or representative case](evidence/publication.json). |
| [Release files](evidence/release-files.json) | The 7 assets from [issue 01](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12) and 8 from [issue 02](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12-02) matched their SHA-256 digests. The second tag is the publication snapshot at 2e82cbc. The later website checks refer to aeb8c50. |
| [Corruption checks](evidence/reject-altered-copies.json) | The issue 02 checker rejected each of 19 individually altered inputs and an altered expected result. |
| [Report notebooks](evidence/public-notebooks.json) | Three languages, 33 cells each. The 11 code cells and 5 SVG outputs matched saved results in each language. [Browser exercises](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=en) |
| [Links](evidence/link-checks.json) | Each engine opened 144 site links from the PDFs and 20 README links. Six G1 links were checked again after deployment. Identical address lists are stored once with the three engine names. |
| [Screen matrix](evidence/views.csv) | 58 routes or states × 4 widths × 3 languages × 2 themes × 3 engines = 4,176 checks. A second, overlapping G1 pass covered 288 cases. Both recorded zero automated axe violations and zero horizontal page overflows. [Versions and rules](evidence/view-summary.json) |
| [Node](evidence/tests-node.txt) and [Python](evidence/tests-python.txt) | 202 and 15 tests passed. [Five CI jobs](evidence/ci.json) succeeded across [Pages](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/runs/49499121147) and [OpenUSD](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/runs/49499121175). [23 source paths](evidence/confirmed-repo.json) were compared to the published commit. |

## What belongs to the classroom?

For teaching, use the [Go2 lesson](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=en), [instructor guide](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.html?lang=en), [lesson ZIP](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip) and [its checksum](https://mosslandopendevs.github.io/physical-sim-lab/classroom/SHA256SUMS). The archived issue 02 package remains available. Of 58 files only the local launcher and checksum list changed. The launcher avoids waiting for name resolution and handles interrupted requests.

[Classroom records](evidence/classroom.json) cover Python 3.9.6, 3.11.14 and 3.12.12. In each environment six of twelve concurrent transfers were cancelled. The other requests and follow-ups returned 68 matching responses. Each of the three teaching notebooks has ten code cells. Their numerical output matched across languages. These notebooks are separate from the report notebooks.

## Recheck offline

Unzip the evidence archive and run `python3 verify.py` in the extracted directory with Python 3.9 or later. The standard-library script checks [file hashes](SHA256SUMS), [recorded measurements](evidence/readings.json), paired comparisons and counted rows. To reconstruct the three comparisons from the five source files, run `python3 verify.py --source /path/to/repository` with a checkout at the tested revision. For saved downloads, pass `--downloads DIR` with the ten dataset ZIPs and lesson ZIP directly in DIR and release assets in subdirectories named after their tags.

The public archive contains selected records, eight original screenshots, normalized tables and the verification code. It omits environment setup output, temporary paths, repeated address lists and duplicate downloads. The verifier audits saved evidence without starting a simulator or browser. The figures describe limited simulation models. They do not establish equipment ratings, performance on physical robots or the experience of people using assistive technology. The narrow screens used emulation or resized browser windows.
