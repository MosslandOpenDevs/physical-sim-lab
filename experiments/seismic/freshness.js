"use strict";

const feedFreshness = (() => {
  const maxAgeMs = 5 * 60_000;
  const maxClockSkewMs = 60_000;

  function classify(generatedMs, nowMs) {
    if (![generatedMs, nowMs].every(t => Number.isSafeInteger(t) && t > 0)) {
      return "invalid";
    }
    const ageMs = nowMs - generatedMs;
    if (ageMs < -maxClockSkewMs) return "future";
    if (ageMs > maxAgeMs) return "stale";
    return "fresh";
  }

  // Compare feed generation times independently of individual event revisions.
  function generationLag(previousMs, incomingMs, nowMs) {
    const previous = classify(previousMs, nowMs);
    if (previous === "invalid" || previous === "future" ||
        classify(incomingMs, nowMs) === "invalid") return 0;
    return Math.max(0, previousMs - incomingMs);
  }

  function watch(generatedMs, onChange, clock = globalThis, {trackMinutes = false} = {}) {
    let previous, previousMinutes, timer, stopped = false;
    function refresh() {
      if (stopped) return;
      clock.clearTimeout(timer);
      const now = clock.Date.now();
      const state = classify(generatedMs, now);
      const minutes = trackMinutes && state !== "invalid" && now >= generatedMs
        ? Math.floor((now - generatedMs) / 60_000) : null;
      if (state !== "invalid") {
        const boundary = state === "future" ? generatedMs - maxClockSkewMs :
          state === "fresh" ? generatedMs + maxAgeMs + 1 : Infinity;
        const tick = !trackMinutes ? Infinity : now < generatedMs
          ? generatedMs - now : 60_000 - ((now - generatedMs) % 60_000);
        timer = clock.setTimeout(refresh, Math.min(boundary - now, tick, 60_000));
      }
      if (state !== previous || minutes !== previousMinutes) {
        previous = state;
        previousMinutes = minutes;
        if (trackMinutes) onChange(state, minutes);
        else onChange(state);
      }
    }
    refresh();
    return {
      refresh,
      stop() {
        stopped = true;
        clock.clearTimeout(timer);
      },
    };
  }

  return {classify, generationLag, watch};
})();

if (typeof module !== "undefined") module.exports = feedFreshness;
