# Language and appearance

Open the [experiment catalog](https://mosslandopendevs.github.io/physical-sim-lab/explore/). Choose **English**, **한국어** or **日本語** in the header. The sun switches to light mode and the moon switches to dark mode. The first visit follows the browser language when it is English, Korean or Japanese, uses English otherwise and starts in dark mode. The browser remembers each preference on this site when local storage is available.

| Korean · Light | Japanese · Dark |
| --- | --- |
| [![Korean catalog in light mode](display/catalog-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&theme=light) | [![Japanese microscope in dark mode at 3.284 seconds](display/microscope-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ja&theme=dark&frame=1642) |

## Share a particular view

Add `lang=en`, `lang=ko` or `lang=ja` and optionally `theme=dark` or `theme=light` to a page URL. Explicit settings replace the stored preferences. A link without these parameters uses the visitor's own choices. The microscope retains explicit display parameters in **Copy view link**. A [Japanese seed comparison](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&replicas=1&lang=ja&theme=light) and the [same study in Korean](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&replicas=1&lang=ko&theme=dark) use identical data.

The controls cover all 41 interactive pages. A change updates labels, charts and accessible descriptions in place. The camera position, heatmap categories, input values and time axis stay fixed. The G1 balance and feedback studios also adapt their floor and guide colors to the selected theme. Search accepts experiment names and descriptions in all three languages. CSV column names, JSON keys, controller identifiers, SI symbols and code stay consistent across languages. The eight links marked ↗ in the experiment grid open an external viewer with its own interface.

## Teach the landing experiment

Open the [45-minute Go2 workshop](https://mosslandopendevs.github.io/physical-sim-lab/classroom/). A prediction unlocks the shared timeline. The keyboard controls move by 2 ms on the playback slider, one degree or 4 cm on the map, and 2 ms in the deadline control. The worksheet stays on the device. Shared URLs restore only the numerical settings. The [instructor guide](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.html) keeps its answer key folded until opened and prints the key on a second A4 page. Its 24 language, theme and width combinations are checked separately.

[![A and C by 500 ms. A leads by eight, and the largest lead changes sides between 672 and 686 ms.](classroom/scores-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&criterion=byTime#scores)

[Student exercise and tests](classroom.md) · [English phone](classroom/phone-en.webp) · [한국어](classroom/phone-ko.webp) · [日本語](classroom/phone-ja.webp)

## Compare and share a landing

The [Go2 grid](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/) shares a validated set of nine control parameters, release height, roll, replay sample, reference, filters, camera preset, section scale, language and theme. Display names and local evaluation results stay out of the URL. Save a PNG to capture a manually rotated camera. [Control and verification guide](go2-grid.md#reproduce-the-browser-checks)

## Read a study and reopen the same trial

On the [report index](https://mosslandopendevs.github.io/physical-sim-lab/reports/), switch between issues or choose one of three contact frames in **Between samples**. Each frame opens at the displayed simulation step. In the [second report](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?deadline=686&pose=129#p3), pick a landing with the arrow keys and adjust the time limit. On [page 7](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?test=primary&cell=138#p7) the selected cell follows the socket, seed, clearance and error controls. On [page 9](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?every=2000&phase=250#p9), move the first reading. On [page 10](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?metric=miss&rank=1#p10), use the chart or slider to select a trajectory. Both peak times link to 3D. **Copy link** saves the report settings and page. **Reset** restores the published conditions.

[![Choose the recording interval, window and first reading in the FR3 section of Issue 02](display/between-page9-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?every=2000&phase=250&lang=en&theme=dark#p9)

The [code companion](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e5) shows the saved Jupyter outputs for ten exercises. The downloaded kit opens locally through `index.html`. Its chapter links reopen `report.html` in the same language and theme. See the [reproduction guide](../reports/2026-12-02/README.md) for browser checks with the downloaded files and fresh Python runs.

The [Issue 01 preview](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=1) pairs four captured G1 poses with measured pelvis heights. Choose a time and open that instant in 3D. The [interactive reader](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/) has a page selector and previous and next buttons. On page 8 pick a height and roll, then use pages 10 and 11 to change the G1 scoring time and omit one load. **Copy link** preserves the page, display settings and these selections. The [downloadable HTML](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-results.html) also works offline. Its copied links point to the public report.

The [robotics library](study-catalog.md) uses `set`, `file` and `row` to restore an original CSV row. Use `#record` for a source reference. On the [G1 timing example](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv&row=1796#record), choose **Recalculate this row**. Each tile opens a common time in both 3D panes. Use arrow keys for the adjacent tile and Home or End for the endpoints. The [fixture comparison](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=probe&join=xy&pair=4609#overlap) restores the matching rule, subset and source position. Selecting either study title opens that source row.

## G1 fall replay

[Open the leaderboard](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/#leaderboard). Choose the name of a course to replay both runs from the start. An orange interval links to the first simulation step below the height threshold. The link keeps the course, controller, language, theme and exact replay time. At phone widths each entry has its own group of four trials and the robots remain side by side.

| [Slick strip at 4.250 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?course=slick&ms=4250&lang=ko&theme=light#replay) · 390 px | [Four courses](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ja&theme=dark#leaderboard) · 320 px |
| --- | --- |
| ![Korean replay with a signed height difference for each robot](landing-grid/g1-run-ko.webp) | ![Japanese ranking with 30 ms and 194 ms links beneath the two falls](landing-grid/g1-board-ja.webp) |

- Use **−2 ms** or **+2 ms** to inspect adjacent samples. Both buttons update the address bar. The slider also accepts the arrow keys. Release the slider to share a link to the controls and the exact sample. Scrubbing backward resets the simulation and integrates it again to the selected time.
- The height comes from the pelvis coordinate `qpos[2]`. The marker is at 0.50 m. The signed value is the current deviation in millimetres. The first sample below the marker sets the fall time, which stays on record even if the pelvis rises again. After an exit, **No fall** describes the samples seen so far. The score depends on pelvis height. A robot can already be tipping when the last sample above the threshold is taken. **Clear** appears only at the end of a successful eight-second trial.
- Drag either pane or focus its canvas and press an arrow key. **Home** or **Reset view** restores both cameras. **Collision shapes** switches from the [joint-driven surface](../web/public/robots/g1/surface.js) to the model geometry. If the surface download fails, both panes use model geometry and the scoring logic stays the same.
- The floor grid has a 0.25 m pitch. The two cross-track lines mark the ends of the low-friction strip. The evaluator samples horizontal position every 20 ms and checks for falls every 2 ms. The [timing example](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500#replay) starts one step before the fall.

## Catalog previews

[Open the FR3 at first contact](https://mosslandopendevs.github.io/physical-sim-lab/explore/?sample=932). The graph, both images and the measured values follow a single time cursor. Drag it, use the arrow keys to step through individual captures or press Home or End. The button below the graph jumps to a named event. **Open in 3D** opens the original experiment at the displayed instant. **Research data** opens the relevant table with the comparison settings applied. The daylight example links to the daily charts.

[![FR3 insertion preview with the depth traces, event button and five comparison tabs](experiment-catalog.png)](https://mosslandopendevs.github.io/physical-sim-lab/explore/)

| Preview | Sampled frames | URL sample unit | Table or chart |
| --- | ---: | --- | --- |
| [FR3 insertion](https://mosslandopendevs.github.io/physical-sim-lab/explore/?feature=insert&sample=932) | 42 | 2 ms simulation steps | Direct, 20 ms contact time constant, 101 offsets |
| [G1 balance](https://mosslandopendevs.github.io/physical-sim-lab/explore/?feature=balance&sample=862) | 41 | ms from each push onset | 16 gait phases with 24 N·s over 100 ms to the left |
| [G1 ankle](https://mosslandopendevs.github.io/physical-sim-lab/explore/?feature=ankle&sample=510) | 40 | ms from release | Site 489, 2 ms physics, four mechanical configurations |
| [FR3 wrist](https://mosslandopendevs.github.io/physical-sim-lab/explore/?feature=wrist&sample=1055) | 41 | 2 ms simulation steps | Reading 23 restored, fixture 206, seed 1731, two networks |
| [Daylight](https://mosslandopendevs.github.io/physical-sim-lab/explore/?feature=sun&sample=144) | 49 | 5 min intervals from midnight KST | Room 1E on 21 July, overhang depths 0.25 and 0.70 m |

The 213 captures come from live browser runs. Each sample stores the original control value and both rounded readouts. The trace joins those samples with straight lines. The cursor snaps to a recorded pair. **Play preview** spans about 5.6 s per clip at its own playback speed. Use the linked simulation for the full time resolution. A failure to load the preview leaves the main experiment link available.

Only the posters and selected trace are needed initially. The larger WebP sheet loads on demand when you reach the playback controls. The catalog does not start a physics engine. The small MJCF thumbnails are local renders from the corresponding scene files. Their external viewer has its own controls.

### Find an experiment

Eight questions under the featured comparison each open one experiment. All 45 experiments follow in seven groups by robot or topic. Phones and tablets show the group names first. Press a name to see its rows. A search, a filter or a saved list shows matching rows without groups. Going back from an experiment, or pressing **All experiments** there, returns to the pressed row with the same groups and filter.

### Prepare a lab session

Press `/` to focus search. Words can come from different languages, such as `반도체 wafer`. Choose a domain and model type or select **Challenges** to see the trial, tunable settings and score for each task.

[![Three saved experiments in Korean, ordered by the time they were bookmarked](display/explore-list-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&list=g1-foothold,fr3-wrist,g1-balance#catalog)

The bookmark on a row adds its catalog ID to local storage. Open **Saved** for the list. **Copy saved list link** there includes every saved ID in order, even if a filter hides some of them. It omits the search string, account details and simulation records. Anyone who receives the URL can see the IDs. Opening a [shared list](https://mosslandopendevs.github.io/physical-sim-lab/explore/?list=g1-foothold,g1-balance,g1-feedback#catalog) keeps it separate. **Add these to my list** appends only new entries. A link with an unknown entry keeps its address and says that something was not found. If storage is blocked the list lasts until the page closes or reloads. If clipboard access is blocked, open the displayed link and copy the address.

### Recreate the catalog captures

Use the built site and Playwright setup below. Install `ffmpeg`, `cwebp` and the repository's Python requirements for the image encoders and native renders. These commands write to a new temporary folder. The first two scripts use the website's own cameras. The third renders the eight MJCF scenes in MuJoCo with the cameras, actuator values and step counts in [render_catalog.py](../scripts/render_catalog.py).

```sh
out=$(mktemp -d)
site=http://127.0.0.1:8995/
NODE_PATH="$pw/node_modules" node web/capture-catalog.cjs "$site" "$out/reels"
NODE_PATH="$pw/node_modules" node web/capture-cards.cjs "$site" "$out/art"
python3 scripts/render_catalog.py "$out/art"
```

The rows use small crops of these pictures. Run `python3 scripts/build_catalog_thumbs.py` after changing a file in `web/public/explore/art` or a poster in `reels`. It writes all crops to `web/public/explore/thumbs`.

Compare the five JSON files against [the recorded samples](../web/public/explore/reels/). Encoded pixels can vary with the renderer or compression version. The catalog check repeats all five experiments and compares all 426 displayed measurements with the new runs. It also checks deep links, list sharing, malformed URLs, keyboard navigation, touch, and missing preview data.


## Maintain the translations

The English source is the key in [messages.js](../web/public/ui/messages.js). Each entry holds Korean followed by Japanese. Keep a complete thought together when possible. The build gives the catalog page a smaller file with only the texts it can show, see [build-catalog-messages.js](../web/build-catalog-messages.js). Use [locale.js](../web/public/ui/locale.js) for sentences with changing values and units. It retains the source of each translated node and watches dynamic status updates. Keep machine-readable values independent of displayed text. Assign an explicit value to new options and use stable data attributes for filters. Place code, identifiers and uninterpreted user data in elements with `translate="no"` when appropriate.

## Verify in a browser

Build the site with [the reproduction steps](insertion.md#reproduce) and install Playwright as shown there. Use the same temporary directory and server. Populate the scoreboards and contact sweeps as the Pages workflow does before running the browser check.

```sh
node web/run-landing-board.js _site/robots/landing/leaderboard.json
node web/run-g1-board.js _site/robots/g1/leaderboard.json
node web/run-fr3-board.js _site/robots/insertion/leaderboard.json
node web/run-slip-board.js _site/robots/slip/leaderboard.json
node web/run-contact-sweeps.js _site
NODE_PATH="$pw/node_modules" node web/check-catalog.cjs http://127.0.0.1:8995/ "$pw/catalog"
NODE_PATH="$pw/node_modules" node web/check-display.cjs http://127.0.0.1:8995/ "$pw/display"
NODE_PATH="$pw/node_modules" node web/check-side-by-side.cjs http://127.0.0.1:8995/ "$pw/side-by-side"
NODE_PATH="$pw/node_modules" node web/check-research-links.cjs http://127.0.0.1:8995/
NODE_PATH="$pw/node_modules" node web/check-challenge-links.cjs http://127.0.0.1:8995/ "$pw/challenge-links"
NODE_PATH="$pw/node_modules" node web/check-reports.cjs http://127.0.0.1:8995/ "$pw/reports"
NODE_PATH="$pw/node_modules" node web/check-issue02.cjs http://127.0.0.1:8995/ "$pw/report02"
NODE_PATH="$pw/node_modules" node web/check-workbook.cjs http://127.0.0.1:8995/ "$pw/workbook"
NODE_PATH="$pw/node_modules" node web/check-clocks.cjs http://127.0.0.1:8995/ "$pw/clocks"
NODE_PATH="$pw/node_modules" node web/check-foothold.cjs http://127.0.0.1:8995/ "$pw/foothold"
NODE_PATH="$pw/node_modules" node web/check-wrist.cjs http://127.0.0.1:8995/ "$pw/wrist"
NODE_PATH="$pw/node_modules" node web/check-step.cjs http://127.0.0.1:8995/ "$pw/step"
NODE_PATH="$pw/node_modules" node web/check-balance.cjs http://127.0.0.1:8995/ "$pw/balance"
NODE_PATH="$pw/node_modules" node web/check-library.cjs http://127.0.0.1:8995/ "$pw/library"
NODE_PATH="$pw/node_modules" node web/check-rows.cjs http://127.0.0.1:8995/ "$pw/references"
NODE_PATH="$pw/node_modules" node web/check-overlap.cjs http://127.0.0.1:8995/ "$pw/overlap"
NODE_PATH="$pw/node_modules" node web/check-aggregates.cjs http://127.0.0.1:8995/ "$pw/aggregates"
NODE_PATH="$pw/node_modules" node web/check-margins.cjs http://127.0.0.1:8995/ "$pw/margins"
NODE_PATH="$pw/node_modules" node web/check-shapes.cjs http://127.0.0.1:8995/ "$pw/shapes"
NODE_PATH="$pw/node_modules" node web/check-probe.cjs http://127.0.0.1:8995/ "$pw/probe"
NODE_PATH="$pw/node_modules" node web/check-transfer.cjs http://127.0.0.1:8995/ "$pw/transfer"
```

The [display check](../web/check-display.cjs) uses desktop Chrome and a 390 CSS pixel touch viewport. It opens 45 routes across 41 pages, changes languages and colors, checks heading scripts and page width, and verifies that select values survive a round trip. It also exercises localized search, Go2 form errors and evaluation, data filters, FR3 playback position and shared settings, the damper cutaway and the vestibule door. It saves three screenshots when given an output folder. These are desktop browser tests with emulated touch input. They do not establish performance on a physical phone.

The [side-by-side check](../web/check-side-by-side.cjs) opens the seven two-run pages at 320, 390, 820 and 1,440 CSS pixels. Both runs must start at the same height, the controls must stay in sight on phones, and neither loading nor playback may move the views.

The [research link check](../web/check-research-links.cjs) opens all 15 research notes’ experiments and dataset selections. It follows three G1 courses to the sample before the fall and advances one step. It also checks four Go2 deadlines and all eight FR3 peaks in the original players. The test reads the controls at the destination, with browser storage disabled.

The [challenge link check](../web/check-challenge-links.cjs) carries a Go2 controller into the grid, then compares the G1 board links with the score JSON. It follows the 30 ms and 194 ms links, checks heights on either side of the 182 ms example, moves both cameras, toggles collision shapes and tests a missing surface. It writes the G1 screenshots used in the three READMEs to the supplied directory.

The study-specific checks also cover a 768 px tablet viewport. The archive test verifies checksums locally, rejects a modified file without sending it to a server, restores a filtered page and follows a record into its 3D replay. The FR3 contact studies verify the controller inputs, plots, trace exports and degraded operation when a model or graphics context is unavailable. The G1 check compares the live walks with the sweep, checks the linked foot load and path displays, moves through the saved feedback recordings and verifies the exported samples.

The [30 source checks](../web/check-rows.cjs) open ten studies at three viewport sizes, download real row references and compare them to the regenerated hashes and URLs. The [fixture comparison](../web/check-overlap.cjs) checks CSV export, URL restoration and selecting a point by touch or keyboard. The [aggregate check](../web/check-aggregates.cjs) reconstructs seven G1 table types, opens selected members in 3D and tests cancellation and corrupted inputs. To regenerate the library screenshots with `cwebp` on the executable path, use the following command.

```sh
NODE_PATH="$pw/node_modules" node web/capture-library.cjs http://127.0.0.1:8995/ docs/study-catalog
```

### Check touch behavior in WebKit

The same scripts accept `LAB_BROWSER=webkit`. The research, challenge link and accessibility checks also support `LAB_BROWSER=firefox` with a Playwright Firefox installation. Firefox uses a touch-enabled viewport without mobile browser emulation. Install the browser in the temporary Playwright directory, then run the paired-offset and study checks against the same local site.

```bash
PLAYWRIGHT_BROWSERS_PATH="$pw/browsers" "$pw/node_modules/.bin/playwright" install webkit
for suite in display research-links challenge-links reports issue02 workbook catalog lab pairs timeline library probe transfer recovery balance step wrist foothold clocks margins; do
  LAB_BROWSER=webkit PLAYWRIGHT_BROWSERS_PATH="$pw/browsers" NODE_PATH="$pw/node_modules" \
    node "web/check-$suite.cjs" http://127.0.0.1:8995/ "$pw/webkit-$suite" || break
done
```

The paired-offset check taps the magnitude profile in a 390 px touch viewport. It verifies that both offsets change on release, then checks the exported CSV and the reloaded view. This catches range controls that update the preview without committing a new comparison. Browser emulation does not measure frame rate or GPU behavior on a physical phone.

The [G1 timing check](../web/check-clocks.cjs) pairs 3D replays, reopens saved controls and verifies the exported CSV, JSON and PNG. It changes the timing matrix, checks 7,056 observations at a single placement, inspects a 1,201-frame difference between runtimes and checks all 1,132 rounding experiments in the CSV. The test also disables WebGL, workers and individual resources to exercise recovery. [Timing protocol](g1-clocks.md) · [Phone view](display/g1-clocks-ko-phone.webp).

The [G1 support check](../web/check-foothold.cjs) changes terrain, angle and sensor offset in three languages. It checks camera controls, paired timing, prediction downloads, the weighting diagram and all 384 drops at one site. It also tests unavailable WebGL, worker, model, reference and network data. See [the experiment guide](g1-foothold.md) for the full browser sweeps and loop capture commands.

### Audit labels, keyboard scrolling and contrast

The [optional accessibility check](../web/check-accessibility.cjs) opens the same 45 routes, three additional report views (Issue 01 preview, adjusted Issue 02 parameters and exercise 5 with results open), the [FR3 physics-step replay](fr3-recording/), the four later stages of the [Go2 classroom](classroom.md) and six library states covering a filtered G1 table, four source rows and the FR3 matching tool. At widths of 320, 390, 768 and 1,440 CSS pixels it checks all six language and theme combinations, for **1,416 page states per browser**. It verifies that the G1 feedback readouts on phones have the same labels and values as the wide table. It also checks horizontal overflow and keyboard access to the FR3 results table on narrow screens. Focus the table and use Left, Right, Home or End without moving the replay cursor. It repeats the contrast rule with every option selected. It runs axe-core on the built pages using the WCAG 2.0 and 2.1 A and AA rule tags.

Run the commands below after building the site and generating the leaderboards and contact sweeps above. The test loads axe-core from a temporary local directory. The public pages have no dependency on the audit package.

```sh
npm install --prefix "$pw" --ignore-scripts axe-core@4.14.1
for engine in chromium webkit; do
  NODE_PATH="$pw/node_modules" PLAYWRIGHT_BROWSERS_PATH="$pw/browsers" LAB_BROWSER="$engine" \
    node web/check-accessibility.cjs http://127.0.0.1:8995/ "$pw/access-$engine"
  NODE_PATH="$pw/node_modules" PLAYWRIGHT_BROWSERS_PATH="$pw/browsers" LAB_BROWSER="$engine" \
    node web/check-research.cjs http://127.0.0.1:8995/ "$pw/research-$engine"
done
```

The [research page check](../web/check-research.cjs) covers 72 views per browser across G1, Go2 and FR3. It also checks shared links, step controls, alternative content without WebGL and the local ZIP checker with original and modified bytes. Use the public site URL in place of the local address for this script to test the deployment. The site-wide accessibility script only accepts a local server. [Published check results](../research/publication/e63fb7c/README.md).

The resulting `accessibility.json` includes the versions, tested routes, issue counts and sample selectors. To test a different width, append one or more widths to the command. Automated checks cover only the sampled states. Reading order, chart interpretation and touch ergonomics still need human review with assistive technology and on physical devices.
