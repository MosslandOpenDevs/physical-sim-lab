# Research report 01 · Same motion, different outcomes

[Read online](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/) · [한국어](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=ko) · [日本語](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=ja) · [Files and SHA-256](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12)

The [study revision](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/cded23cb43980ef4cd042c6f6eb9b8ddbfa2a54f) fixes the data and simulation code. The [report tag](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/reports-2026-12) fixes the reader and publication source. Live 3D links follow the current lab. The edition contains simulation results. Hardware performance and tolerances remain unverified.

| Pages | Question | Source |
| --- | --- | --- |
| 1–2 | How do I reopen a frame? | [Experiment catalog](../../docs/display.md) |
| 3–6 | Where does the plug stop? What if a wrist reading freezes? | [FR3 contact](../../docs/insertion.md), [exploration](../../docs/fr3-probe.md), [transfer](../../docs/fr3-transfer.md), [inference budget](../../docs/fr3-step.md), [wrist](../../docs/fr3-wrist.md) |
| 7–8 | Who falls, and who stabilizes first? | [G1 push timing](../../docs/g1-balance.md), [Go2 release poses](../../docs/go2-recovery.md) |
| 9–12 | When does the support verdict change? | [G1 footholds](../../docs/g1-foothold.md), [G1 control timing](../../docs/g1-clocks.md) |
| 13 | Can I recompute the results? | [Six exercises](practice/README.md), [input digests](practice/sources.json) |

## Read without a network connection

Download `physical-sim-lab-results.html` and open it in a browser with JavaScript enabled. The text, images and controls are embedded. To run Python exercises, extract `physical-sim-lab-checks-cded23c.zip`. Open `index.html`, then run `python3 verify.py` from the extracted folder. Both HTML files switch languages and themes. Download links, live 3D and external references require a connection.

To check the release, put the six assets and `SHA256SUMS` in one directory. Run `shasum -a 256 -c SHA256SUMS` there, or `sha256sum -c SHA256SUMS` on Linux.

## Rebuild the reader and the kit

Run these commands at the repository root at tag `reports-2026-12`, using Node.js 24 or 25 and Python 3.9 or later. Keep the release folder outside the hosted site. The Pages build copies only the reader and its WebP stills.

```sh
npm --prefix web ci
node --test web/reports.test.js
python3 scripts/build_cable_site.py _site
python3 reports/2026-12/snapshot.py _site
out="$(mktemp -d)"
node reports/2026-12/build.mjs _site "$out"
python3 reports/2026-12/package.py "$out" --kit-only
python3 -m http.server 8995 --bind 127.0.0.1 --directory _site
```

Open [the report index](http://127.0.0.1:8995/reports/) or [page 11 with load 45 omitted](http://127.0.0.1:8995/reports/2026-12/?omit=45#p11). Stop the server with Ctrl+C before the next step, or use another terminal with the same `out` path.

- `snapshot.py` checks ten input hashes, recomputes 780 pairs, 21 scoring times with 49 load selections, two outage curves and the displayed archive sizes. It fails on drift. Use `--write` only when preparing a new edition.
- `build.mjs` combines the translated chapters, plots, stored QR matrices and original browser captures. It reads shared artwork from [docs/display](../../docs/display/) and the [catalog](../../web/public/explore/reels/). To regenerate the QR matrices, install `qrcode==8.2` separately and run `python3 reports/2026-12/make_qr.py`.
- `package.py` selects the data named in `practice/sources.json`, renders the saved notebook outputs, packages the report and compares the extracted kit with `expected.json` in a fresh directory. The verifier uses only the Python standard library. The kit re-aggregates recorded data. To run the underlying simulations, use the study-specific instructions above.

## Produce the PDF and release assets

The print step uses Playwright and local font files. The following installs them in a temporary folder. Set `CHROME_BIN` to an installed Chrome executable to use that browser instead of the bundled Chromium. The published edition used Chrome 159.0.8154.59 on macOS, Playwright 1.66.0, Inter and Noto Sans KR/JP. PDF metadata, layout and compression may vary with the browser, platform and build time. The published checksums apply to the original downloads.

```sh
pw="$(mktemp -d)"
npm install --prefix "$pw" --ignore-scripts playwright@1.66.0 \
  @fontsource/inter@5.3.2 @fontsource/noto-sans-kr@5.3.2 @fontsource/noto-sans-jp@5.3.2
"$pw/node_modules/.bin/playwright" install chromium
export NODE_PATH="$pw/node_modules"
node reports/2026-12/print.cjs "$out"
python3 reports/2026-12/package.py "$out"
(cd "$out" && shasum -a 256 -c SHA256SUMS)
```

With the server running, exercise the three translations, the four push frames, the 3D jump, the map, the timing controls and a shared URL with storage and clipboard access denied.

```sh
LAB_REPORT_HTML="$out/physical-sim-lab-results.html" \
  node web/check-reports.cjs http://127.0.0.1:8995/ "$pw/captures"
```

The optional last argument saves one PNG per language. The linked README captures are WebP encodings of these screenshots at quality 92. See [display checks](../../docs/display.md) for the WebKit and accessibility tests.

## Cite the report

Mossland Physical Simulation Lab (2026). *Same motion, different outcomes*. Research report 01. [Online edition](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/) · [BibTeX](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-results.bib)

When citing an experiment, include the study revision, page and selected conditions. The bibliographies and source links in the report identify the research that informed each experiment.
