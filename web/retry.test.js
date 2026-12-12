import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createExperiment } from "./public/cable-physics.js";

test("contact recovery seats a misaligned plug but cannot add cable slack", async () => {
  const xml = await readFile(new URL("../scenes/rack-cable-cases/interactive.xml", import.meta.url), "utf8");
  const timing = { setupSeconds: 0.8, insertionSeconds: 7.2, timestep: 0.001 };
  const straight = await createExperiment(xml, timing);
  const retry = await createExperiment(xml, { ...timing, retry: true });
  try {
    for (const [offset, slack, expectedStraight, expectedRetry, attempts] of [
      [30, 0, false, true, 1],
      [0, 0, true, true, 0],
      [0, -130, false, false, 0],
      [30, -130, false, false, 1],
    ]) {
      straight.reset({ offset, slack });
      retry.reset({ offset, slack });
      straight.advanceTo(8);
      retry.advanceTo(1.5);
      if (offset === 30) assert.equal(retry.result().phase, "Retracting");
      retry.advanceTo(8);
      assert.equal(straight.result().seated, expectedStraight);
      assert.equal(straight.result().retries, 0);
      assert.equal(retry.result().seated, expectedRetry);
      assert.equal(retry.result().retries, attempts);
    }
  } finally {
    straight.dispose();
    retry.dispose();
  }
});
