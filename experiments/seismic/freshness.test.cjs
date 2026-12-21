const {test} = require("node:test");
const assert = require("node:assert/strict");
const {classify, generationLag, watch} = require("./freshness.js");

const stamp = 1_800_000_000_000;
test("a feed can regress even within the freshness window", () => {
  assert.equal(generationLag(stamp, stamp - 1, stamp), 1);
  assert.equal(generationLag(stamp, stamp, stamp), 0);
  assert.equal(generationLag(stamp, stamp + 1, stamp), 0);
  assert.equal(generationLag(stamp, stamp - 500, stamp + 400_000), 500);
});

test("invalid times and implausible previous generations cannot block recovery", () => {
  assert.equal(generationLag(null, stamp, stamp), 0);
  assert.equal(generationLag(stamp, 0, stamp), 0);
  assert.equal(generationLag(stamp, stamp - 1, NaN), 0);
  assert.equal(generationLag(stamp + 60_001, stamp, stamp), 0);
});

test("age and skew boundaries are inclusive", () => {
  assert.equal(classify(stamp, stamp - 60_001), "future");
  assert.equal(classify(stamp, stamp - 60_000), "fresh");
  assert.equal(classify(stamp, stamp + 300_000), "fresh");
  assert.equal(classify(stamp, stamp + 300_001), "stale");
  for (const t of [NaN, null, 0, -1, Infinity, "123"]) {
    assert.equal(classify(t, stamp), "invalid");
    assert.equal(classify(stamp, t), "invalid");
  }
});

test("recheck on resume uses wall time and cancelled callbacks stay silent", () => {
  let now = stamp - 60_001, pending;
  const states = [];
  const clock = {
    Date: {now: () => now},
    setTimeout(fn, delay) {
      assert(!pending);
      assert(delay > 0 && delay <= 60_000);
      return pending = {fn, delay};
    },
    clearTimeout(timer) {
      if (timer === pending) pending = undefined;
    },
  };
  const handle = watch(stamp, state => states.push(state), clock);
  assert.equal(pending.delay, 1);
  now++;
  pending.fn();
  now = stamp + 300_000;
  handle.refresh();
  assert.equal(pending.delay, 1);
  now += 120_000;
  handle.refresh();
  handle.refresh();
  assert.deepEqual(states, ["future", "fresh", "stale"]);
  const late = pending.fn;
  handle.stop();
  now = stamp;
  late();
  handle.refresh();
  assert.equal(pending, undefined);
  assert.equal(states.length, 3);
});

test("invalid data schedules no timers", () => {
  const states = [];
  watch(null, state => states.push(state), {
    Date, clearTimeout() {}, setTimeout: assert.fail,
  });
  assert.deepEqual(states, ["invalid"]);
});

test("minute updates follow generation time and skip missed ticks on resume", () => {
  let now = stamp - 1, pending;
  const seen = [];
  const clock = {
    Date: {now: () => now},
    setTimeout(fn, delay) { return pending = {fn, delay}; },
    clearTimeout() { pending = undefined; },
  };
  const handle = watch(stamp, (...args) => seen.push(args), clock, {trackMinutes: true});
  assert.equal(pending.delay, 1);
  now = stamp;
  pending.fn();
  now += 59_999;
  handle.refresh();
  assert.equal(pending.delay, 1);
  now++;
  pending.fn();
  now = stamp + 300_000;
  handle.refresh();
  assert.equal(pending.delay, 1);
  now++;
  pending.fn();
  assert.equal(pending.delay, 59_999);
  now = stamp + 420_001;
  handle.refresh();
  handle.refresh();
  assert.deepEqual(seen, [
    ["fresh", null], ["fresh", 0], ["fresh", 1],
    ["fresh", 5], ["stale", 5], ["stale", 7],
  ]);
  handle.stop();
  assert.equal(pending, undefined);
});

test("absence counts distinct observed generations and resets on return", () => {
  const observe = require("./freshness.js").trackPresence();
  const now = stamp + 400_000;
  assert.equal(observe(stamp - 1, false, now), null);
  observe(stamp, true, now);
  const first = {lastSeen: stamp, missed: 1, gapMs: 60_000, incomplete: false};
  assert.deepEqual(observe(stamp + 60_000, false, now), first);
  assert.deepEqual(observe(stamp + 60_000, false, now), first);
  assert.equal(observe(stamp, true, now), null);
  assert.equal(observe(now + 60_001, false, now), null);
  assert.equal(observe(null, true, now), null);
  assert.deepEqual(observe(now, false, now), {lastSeen: stamp, missed: 2, gapMs: 400_000, incomplete: true});
  assert.deepEqual(observe(now, true, now), {lastSeen: now, missed: 0, gapMs: 0, incomplete: true});
});

test("return comparison uses the pinned value before the gap", () => {
  const {compareReturn} = require("./freshness.js");
  const before = {id: "event", mag: 4, updated: stamp};
  for (const [mag, status] of [[4, "unchanged"], [4.1, "increased"], [3.9, "decreased"]]) {
    const after = {...before, mag, updated: stamp + 1};
    assert.deepEqual(compareReturn(before, after), {status, before: 4, after: mag});
  }
  assert.equal(compareReturn(before, {...before, id: "other"}), null);
  for (const patch of [{updated: 0}, {updated: stamp - 1}, {mag: 5}, {mag: NaN}, {warning: true}]) {
    assert.deepEqual(compareReturn(before, {...before, ...patch}), {status: "unverified"});
  }
  assert.deepEqual(compareReturn({...before, warning: true}, before), {status: "unverified"});
});

test("peak spread includes the retained magnitude only for matching revisions", () => {
  const {revisionEnvelope} = require("./freshness.js");
  const row = {mag: 4, updated: stamp};
  const source = {min: 5, max: 6, updated: stamp};
  const peak = mag => mag * 2;
  assert.deepEqual(revisionEnvelope(row, source, peak),
    {low: 4, high: 6, minPeak: 8, maxPeak: 12, spread: 4});
  for (const patch of [{updated: stamp - 1}, {min: 4, max: 4}, {max: NaN}, {min: 7}]) {
    assert.equal(revisionEnvelope(row, {...source, ...patch}, peak), null);
  }
  assert.equal(revisionEnvelope({...row, updated: 0}, {...source, updated: 0}, peak), null);
  assert.equal(revisionEnvelope(row, source, () => Infinity), null);
});

test("sparse observations and failed reads mark gaps without inventing absences", () => {
  const observe = require("./freshness.js").trackPresence();
  const read = (offset, present, failed) => observe(stamp + offset, present, stamp + offset, failed);
  read(0, true);
  assert.equal(read(300_000, false).incomplete, false);
  assert.equal(read(600_001, false).missed, 2);
  assert.equal(read(600_001, false).incomplete, true);
  assert.equal(read(600_002, true).incomplete, true);
  assert.equal(read(600_003, true).incomplete, false);
  const resumed = read(600_004, true, true);
  assert.equal(resumed.missed, 0);
  assert.equal(resumed.incomplete, true);
  assert.equal(read(600_005, true).incomplete, false);
});

test("transition log keeps ordered changes and bounds history per pin", () => {
  const record = require("./freshness.js").transitionLog();
  record(stamp, "present");
  record(stamp + 1, "present");
  record(stamp + 2, "absent");
  record(stamp, "present");
  const rows = record(stamp + 3, "unknown");
  assert.deepEqual(rows, [
    {at: stamp, from: null, state: "present"},
    {at: stamp + 2, from: "present", state: "absent"},
    {at: stamp + 3, from: "absent", state: "unknown"},
  ]);
  rows[2].state = "present";
  record(stamp + 3, "present");
  record(stamp + 4, "absent");
  const latest = record(stamp + 5, "present");
  assert.equal(latest.length, 5);
  assert.equal(latest[0].from, "present");
  assert.equal(latest[2].from, "unknown");
});

test("latest issue follows observation order even when transitions share a timestamp", () => {
  const {transitionLog, latestIssue} = require("./freshness.js");
  const log = transitionLog();
  assert.equal(latestIssue([]), null);
  assert.equal(latestIssue(log(stamp, "present")), null);
  log(stamp, "unknown");
  assert.deepEqual(latestIssue(log(stamp, "absent")), {
    index: 2, state: "absent", current: "absent", at: stamp, nextAt: null,
  });
  const recovered = latestIssue(log(stamp + 1000, "present"));
  assert.equal(recovered.current, "present");
  assert.equal(recovered.nextAt, stamp + 1000);
  log(stamp + 2000, "unknown");
  assert.equal(latestIssue(log(stamp + 3000, "present")).index, 3);
});

test("compare complete returns without counting changes between unresolved states", () => {
  const {transitionLog, compareReturns} = require("./freshness.js");
  const log = transitionLog();
  log(stamp, "present");
  log(stamp + 100, "absent");
  const pending = log(stamp + 200, "unknown");
  assert.deepEqual(compareReturns(pending), {pending: true, latestMs: null, previousMs: null});
  log(stamp + 400, "present");
  log(stamp + 500, "absent");
  const history = log(stamp + 600, "present");
  assert.deepEqual(compareReturns(history), {pending: false, latestMs: 100, previousMs: 300});
  assert.equal(compareReturns(history.slice(1)).previousMs, null);
  assert.equal(compareReturns(log(stamp + 700, "unknown")).pending, true);
});

test("recovery requires a fresh generation beyond the last usable feed", () => {
  const {recoveryGeneration} = require("./freshness.js");
  const check = (base, next) => recoveryGeneration(stamp + base, stamp + next, stamp);
  assert.equal(check(0, 0), "unchanged");
  assert.equal(check(0, -1), "older");
  assert.equal(check(-400000, -300001), "stale");
  assert.equal(check(-400000, -300000), "ready");
  assert.equal(check(0, 60001), "future");
  assert.equal(check(60001, 0), "ready");
  assert.equal(check(-1, 0), "ready");
  assert.equal(check(0, NaN), "invalid");
});

test("warning comparison separates absent events from resolved warnings", () => {
  const observe = require("./freshness.js").warningTrend();
  const flag = id => ({id, warning: true});
  assert.equal(observe(stamp, ["a","b","c"].map(flag), stamp), null);
  assert.equal(observe(stamp + 90000, [], stamp), null);
  const rows = [flag("a"), {id:"b"}, flag("d")];
  const expected = {since:stamp, added:["d"], ongoing:["a"], cleared:["b"], missing:["c"]};
  assert.deepEqual(observe(stamp + 1, rows, stamp), expected);
  assert.equal(observe(stamp, [], stamp), null);
  assert.deepEqual(observe(stamp + 1, rows, stamp), expected);
  assert.deepEqual(observe(stamp + 2, rows, stamp).ongoing, ["a","d"]);
});

test("prioritize recurring active warnings across five distinct observed generations", () => {
  const observe = require("./freshness.js").warningTrend();
  const read = (n, ids) => observe(stamp + n, ids.map(id => ({id, warning:true})), stamp);
  assert.deepEqual(observe.priority(), []);
  read(0, ["b"]);
  read(1, ["a","c"]);
  read(2, ["b","c"]);
  read(3, ["a","c"]);
  read(4, ["b"]);
  read(4, ["c"]);
  read(5, ["b","a","d"]);
  read(3, ["b"]);
  assert.deepEqual(observe.priority(), [
    {id:"a", count:3, first:stamp+1, last:stamp+5},
    {id:"b", count:2, first:stamp+2, last:stamp+5},
    {id:"d", count:1, first:stamp+5, last:stamp+5},
  ]);
});

test("checkpoint distinguishes lower ranks, cleared warnings and missing events", () => {
  const trend = require("./freshness.js").warningTrend();
  const flag = id => ({id, warning:true});
  assert.equal(trend.checkpoint(), null);
  trend(stamp, ["a","b","c","d"].map(flag), stamp);
  const compare = trend.checkpoint();
  trend(stamp, ["a","b","c","d"].map(flag), stamp);
  assert.equal(compare().rows, null);
  trend(stamp+1, ["d","e","f"].map(flag), stamp);
  trend(stamp+2, [...["a","d","e","f"].map(flag), {id:"b"}], stamp);
  assert.deepEqual(compare().rows, [
    {id:"a", before:1, after:2, status:"active"},
    {id:"b", before:2, after:null, status:"cleared"},
    {id:"c", before:3, after:null, status:"missing"},
  ]);
  trend(stamp+3, ["d","e","f"].map(flag), stamp);
  trend(stamp+4, ["a","d","e","f"].map(flag), stamp);
  assert.equal(compare().rows[0].after, 4);
});
