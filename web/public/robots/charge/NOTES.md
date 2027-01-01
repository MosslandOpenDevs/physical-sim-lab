# Dock 07 · meter replay

Open index.html directly in a browser. The query parameters are case (complete, partial, mismatch, offline), lang (en, ko, ja) and theme (light, dark). Default view shows the last available record. Replay advances 120 simulated seconds per second. Use the range input, arrow keys or chart to pause at a time. Last jumps to the end and enables JSON export. The catalog link returns to the experiments. The meter links to the charging scenario in Parallel Cities.

These deterministic examples model constant power, with no taper or auxiliary load. Cumulative charger energy is 600 × seconds / 3600 Wh. Starting energy is 180 Wh out of 1,000 Wh. Of delivered energy, 90% is stored and 10% is lost. The heat symbol represents cumulative losses, not a temperature measurement. The displayed estimate uses 0.004 simulated MOC per metered Wh. No settlement or hardware operation takes place.

The chart uses a fixed 30 minute scale. Dots mark six-minute simulated readings. Lines interpolate between them. The upper strip shows elapsed contact time, with an amber dashed continuation for unknown status after signal loss. A diamond marks a known claim at closure. The slider covers only available time. UI values may be rounded. Export uses exact [seconds, cumulative Wh] pairs and contains no interpolated readings.

| Case | Last second | Meter Wh | Battery Wh | Claimed Wh | Closed |
| --- | ---: | ---: | ---: | ---: | --- |
| complete | 1800 | 300 | 450 | 300 | true |
| partial | 720 | 120 | 288 | 120 | true |
| mismatch | 720 | 120 | 288 | 300 | true |
| offline | 720 | 120 | 288 | null | false |

The offline export is the last available snapshot. Neither final delivery nor physical disconnection is inferred. The JSON format is mossland/charge-meter@1. Run node --test web/charge.test.js and node web/check-charge.cjs from the repository root with the existing browser test environment.

AI-assisted · human-reviewed · [AI content labelling policy](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
