# Parcel relay · local replay

Open index.html directly, for example index.html?lang=ko&case=late&theme=dark. Language defaults to the browser (en, ko, ja). No server, accounts or SDK are needed. Choose a scenario, replay at 2× speed, or select a handoff to stop at its scheduled confirmation. The R2 → R3 shortcut alternates between the expected and actual reporting times in the late and duplicate examples. Use the time slider or click the step chart to inspect a snapshot. Reduced motion keeps the scene at handoff boundaries during playback.

One synthetic parcel PX-17 travels R1 → R2 → R3 → D4. D4 is a delivery bay. The animation depicts planned travel, not proof of receipt. The first three IDs are the simulated payees. Fees are 120, 180 and 150 integer milli-MOC. Divide by 1,000 for display. No funds move.

The classic script model.js exposes Relay.input(caseId) and Relay.replay(events, seconds). Observation and log times are seconds from dispatch. Only events logged by the cursor are visible. Each leg requires a matching parcel, sender, recipient and increasing observed times, with a verified preceding leg. Repeated copies of the same observation do not add another fee. Inconsistent copies hold the leg. This is a recomputed view of one fixed route, not an authenticated ledger or a payment authorization.

| case | 14 s | 21 s | 25 s | Final leg amounts (milli-MOC) |
| --- | ---: | ---: | ---: | --- |
| normal | 300 | 450 | 450 | 120, 180, 150 |
| missing | 120 | 120 | 120 | 120, 0, 0 |
| wrong | 120 | 120 | 120 | 120, 0, 0 |
| duplicate | 300 | 450 | 450 | 120, 180, 150 |
| late | 120 | 120 | 450 | 120, 180, 150 |

Export pauses at the cursor. The mossland/relay-demo@1 JSON includes time, visible events, per-leg evidence, eligibility time, amounts and total. Replay the exported events at that time to reproduce it. In the late case the second receipt observed at 14 s is logged at 24 s. Both outstanding fees qualify together. In duplicate the same receipt is logged again at 16 s.

From the repository root run node --test web/relay.test.js and node web/check-relay.cjs with the existing Playwright environment.

AI-assisted · human-reviewed · [AI content labelling policy](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
