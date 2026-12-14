# Language and appearance

Open the [experiment catalog](https://mosslandopendevs.github.io/physical-sim-lab/explore/). Choose **English**, **한국어** or **日本語** in the header. The sun switches to light mode and the moon switches to dark mode. The first visit uses English and dark mode. The browser remembers each preference on this site when local storage is available.

| Korean · Light | Japanese · Dark |
| --- | --- |
| [![Korean catalog in light mode](display/catalog-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&theme=light) | [![Japanese microscope in dark mode at 3.284 seconds](display/microscope-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ja&theme=dark&frame=1642) |

## Share a particular view

Add `lang=en`, `lang=ko` or `lang=ja` and optionally `theme=dark` or `theme=light` to a page URL. Explicit settings replace the stored preferences. A link without these parameters uses the visitor's own choices. The microscope retains explicit display parameters in **Copy view link**. A [Japanese seed comparison](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&replicas=1&lang=ja&theme=light) and the [same study in Korean](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&replicas=1&lang=ko&theme=dark) use identical data.

The controls cover all 31 hosted pages. A change updates labels, charts and accessible descriptions in place. The camera position, heatmap categories, input values and time axis stay fixed. The G1 balance and feedback studios also adapt their floor and guide colors to the selected theme. Search accepts experiment names and descriptions in all three languages. CSV column names, JSON keys, controller identifiers, SI symbols and code stay consistent across languages. The eight links marked ↗ in the experiment grid open an external viewer with its own interface.

## Maintain the translations

The English source is the key in [messages.js](../web/public/ui/messages.js). Each entry holds Korean followed by Japanese. Keep a complete thought together when possible. Use [locale.js](../web/public/ui/locale.js) for sentences with changing values and units. It retains the source of each translated node and watches dynamic status updates. Keep machine-readable values independent of displayed text. Assign an explicit value to new options and use stable data attributes for filters. Place code, identifiers and uninterpreted user data in elements with `translate="no"` when appropriate.

## Verify in a browser

Build the site with [the reproduction steps](insertion.md#reproduce) and install Playwright as shown there. Use the same temporary directory and server. Populate the scoreboards and contact sweeps as the Pages workflow does before running the browser check.

```sh
node web/run-landing-board.js _site/robots/landing/leaderboard.json
node web/run-g1-board.js _site/robots/g1/leaderboard.json
node web/run-fr3-board.js _site/robots/insertion/leaderboard.json
node web/run-slip-board.js _site/robots/slip/leaderboard.json
node web/run-contact-sweeps.js _site
NODE_PATH="$pw/node_modules" node web/check-display.cjs http://127.0.0.1:8995/ "$pw/display"
NODE_PATH="$pw/node_modules" node web/check-foothold.cjs http://127.0.0.1:8995/ "$pw/foothold"
NODE_PATH="$pw/node_modules" node web/check-wrist.cjs http://127.0.0.1:8995/ "$pw/wrist"
NODE_PATH="$pw/node_modules" node web/check-step.cjs http://127.0.0.1:8995/ "$pw/step"
NODE_PATH="$pw/node_modules" node web/check-balance.cjs http://127.0.0.1:8995/ "$pw/balance"
NODE_PATH="$pw/node_modules" node web/check-library.cjs http://127.0.0.1:8995/ "$pw/library"
NODE_PATH="$pw/node_modules" node web/check-probe.cjs http://127.0.0.1:8995/ "$pw/probe"
NODE_PATH="$pw/node_modules" node web/check-transfer.cjs http://127.0.0.1:8995/ "$pw/transfer"
```

The check uses desktop Chrome and a 390 CSS pixel touch viewport. It opens 35 routes across 31 pages, changes languages and colors, checks heading scripts and page width, and verifies that select values survive a round trip. It also exercises localized search, Go2 form errors and evaluation, data filters, FR3 playback position and shared settings, the damper cutaway and the vestibule door. It saves three screenshots when given an output folder. These are desktop browser tests with emulated touch input. They do not establish performance on a physical phone.

The study-specific checks also cover a 768 px tablet viewport. The archive test verifies checksums locally, rejects a modified file without sending it to a server, restores a filtered page and follows a record into its 3D replay. The FR3 contact studies verify the controller inputs, plots, trace exports and degraded operation when a model or graphics context is unavailable. The G1 check compares the live walks with the sweep, checks the linked foot load and path displays, moves through the saved feedback recordings and verifies the exported samples.

### Check touch behavior in WebKit

The same scripts accept `LAB_BROWSER=webkit`. Install the browser in the temporary Playwright directory, then run the paired-offset and study checks against the same local site.

```bash
PLAYWRIGHT_BROWSERS_PATH="$pw/browsers" "$pw/node_modules/.bin/playwright" install webkit
for suite in display lab pairs timeline library probe transfer recovery balance step wrist foothold; do
  LAB_BROWSER=webkit PLAYWRIGHT_BROWSERS_PATH="$pw/browsers" NODE_PATH="$pw/node_modules" \
    node "web/check-$suite.cjs" http://127.0.0.1:8995/ "$pw/webkit-$suite" || break
done
```

The paired-offset check taps the magnitude profile in a 390 px touch viewport. It verifies that both offsets change on release, then checks the exported CSV and the reloaded view. This catches range controls that update the preview without committing a new comparison. Browser emulation does not measure frame rate or GPU behavior on a physical phone.

The [G1 support check](../web/check-foothold.cjs) changes terrain, angle and sensor offset in three languages. It checks camera controls, paired timing, prediction downloads, the weighting diagram and all 384 drops at one site. It also tests unavailable WebGL, worker, model, reference and network data. See [the experiment guide](g1-foothold.md) for the full browser sweeps and loop capture commands.
