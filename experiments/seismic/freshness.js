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

  // Call once per accepted feed, before applying any display filters.
  function trackPresence() {
    let lastSeen = null, latest = null, missed = 0, gap = false;
    return function observe(generatedMs, present, nowMs, interrupted = false) {
      const state = classify(generatedMs, nowMs);
      if (state === "invalid" || state === "future" || generatedMs < latest) return null;
      // Use the existing freshness window, without estimating missing feed counts.
      gap ||= interrupted || (latest !== null && generatedMs - latest > maxAgeMs);
      const incomplete = gap;
      if (present) {
        gap = false;
        lastSeen = generatedMs;
        missed = 0;
      } else if (generatedMs > latest && lastSeen !== null) {
        missed++;
      }
      latest = generatedMs;
      return lastSeen === null ? null : {lastSeen, missed, gapMs: latest - lastSeen, incomplete};
    };
  }

  function compareReturn(before, after) {
    if (!before?.id || before.id !== after?.id) return null;
    if ([before, after].some(row => row.warning || !Number.isFinite(row.mag) ||
        !Number.isSafeInteger(row.updated) || row.updated <= 0) ||
        after.updated < before.updated ||
        (after.updated === before.updated && after.mag !== before.mag)) {
      return {status: "unverified"};
    }
    const status = after.mag === before.mag ? "unchanged" :
      after.mag > before.mag ? "increased" : "decreased";
    return {status, before: before.mag, after: after.mag};
  }

  // Envelope of competing values for one revision, not a confidence interval.
  function revisionEnvelope(row, source, peakAt) {
    if (!Number.isSafeInteger(row.updated) || row.updated <= 0 ||
        source.updated !== row.updated) return null;
    const values = [row.mag, source.min, source.max];
    if (!values.every(Number.isFinite) || source.min > source.max) return null;
    const low = Math.min(...values), high = Math.max(...values);
    if (low === high) return null;
    const peaks = [...new Set(values)].map(mag => peakAt(mag));
    if (!peaks.every(Number.isFinite)) return null;
    const minPeak = Math.min(...peaks), maxPeak = Math.max(...peaks);
    return {low, high, minPeak, maxPeak, spread: maxPeak - minPeak};
  }

  // Receipt times record when the operator could observe a change.
  function transitionLog() {
    const entries = [];
    return function record(at, state) {
      const last = entries.at(-1);
      if (Number.isSafeInteger(at) && at > 0 && (!last || at >= last.at) &&
          ["present", "absent", "unknown"].includes(state) && state !== last?.state) {
        entries.push({at, from: last?.state ?? null, state});
        if (entries.length > 5) entries.shift();
      }
      return entries.map(entry => ({...entry}));
    };
  }

  function latestIssue(entries) {
    for (let index = entries.length - 1; index >= 0; index--) {
      const {state, at} = entries[index];
      if (state !== "unknown" && state !== "absent") continue;
      const current = entries.at(-1).state;
      const next = entries[index + 1];
      return {index, state, current, at, nextAt: next?.at ?? null};
    }
    return null;
  }

  // Measure between observations. A switch from absent to unknown is not a return.
  function compareReturns(entries) {
    let start = null, previousMs = null, latestMs = null;
    for (const {at, from, state} of entries) {
      if (state !== "present") {
        if (from === "present") start = at;
      } else if (start !== null) {
        previousMs = latestMs;
        latestMs = at - start;
        start = null;
      }
    }
    const pending = entries.length > 0 && entries.at(-1).state !== "present";
    return {pending, latestMs, previousMs};
  }

  function recoveryGeneration(previousMs, incomingMs, nowMs) {
    const age = classify(incomingMs, nowMs);
    if (age !== "fresh") return age;
    if (classify(previousMs, nowMs) === "future" || previousMs == null) return "ready";
    if (classify(previousMs, nowMs) === "invalid") return "invalid";
    if (incomingMs === previousMs) return "unchanged";
    return incomingMs < previousMs ? "older" : "ready";
  }

  // Compare the last two distinct fresh generations after event deduplication.
  function warningTrend() {
    let previous, current;
    const history = [];
    function observe(at, rows, now) {
      if (classify(at, now) !== "fresh" || (current && at < current.at)) return null;
      if (current?.at !== at) previous = current;
      const flags = new Map(rows.map(row => [row.id, Boolean(row.warning)]));
      current = {at, flags};
      if (history.at(-1)?.at === at) history.pop();
      history.push(current);
      if (history.length > 5) history.shift();
      if (!previous) return null;
      const result = {since: previous.at, added: [], ongoing: [], cleared: [], missing: []};
      for (const [id, flagged] of flags) {
        if (flagged) result[previous.flags.get(id) ? "ongoing" : "added"].push(id);
      }
      for (const [id, flagged] of previous.flags) {
        if (flagged && !flags.get(id)) result[flags.has(id) ? "cleared" : "missing"].push(id);
      }
      return result;
    }
    observe.priority = () => {
      const result = [];
      for (const [id, flagged] of current?.flags ?? []) {
        if (!flagged) continue;
        const hits = history.filter(entry => entry.flags.get(id));
        result.push({id, count: hits.length, first: hits[0].at, last: current.at});
      }
      return result.sort((a, b) => b.count - a.count || a.first - b.first ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    };
    observe.checkpoint = () => {
      const saved = observe.priority().slice(0, 3);
      if (!saved.length) return null;
      const since = current.at;
      return () => {
        if (current.at <= since) return {since, rows: null};
        const ranks = new Map(observe.priority().map(({id}, i) => [id, i + 1]));
        const rows = saved.map(({id}, i) => ({
          id, before: i + 1, after: ranks.get(id) ?? null,
          status: ranks.has(id) ? "active" : current.flags.has(id) ? "cleared" : "missing",
        }));
        return {since, rows};
      };
    };
    return observe;
  }

  return {warningTrend, recoveryGeneration, compareReturns, latestIssue, transitionLog, classify, generationLag, watch, trackPresence, compareReturn, revisionEnvelope};
})();

if (typeof module !== "undefined") module.exports = feedFreshness;
