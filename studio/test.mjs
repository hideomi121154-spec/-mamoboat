import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { manifest, player, train, events } from "./data.mjs";
import { markGap } from "./engine/sim.mjs";
import { race } from "./adapter.mjs";
const configured = manifest(
  JSON.parse(readFileSync(new URL("manifest.json", import.meta.url))),
);
// Keep the regression benchmark stable when creators change the active pack.
const m = {
  ...configured,
  stats: { start: 55, turn: 62, motor: 52 },
  traits: ["精密旋回"],
  events: [{ trigger: "training", stat: "start", gain: 4 }],
};
import { restorePalette } from "./common.js";
for (const [accent, button] of [
  ["#5cf9f0", "#e0ff42"],
  ["#51e9ff", "#ffcf43"],
]) {
  const old = { ...m, characterId: "ren", theme: { accent, button } };
  const next = restorePalette(old, configured.theme);
  assert.deepEqual(next, { ...old, theme: configured.theme });
  for (const keep of [
    { ...old, paletteVersion: 1 },
    { ...old, theme: { accent, button: "#cc2233" } },
    { ...old, characterId: "other" },
  ]) {
    assert.equal(restorePalette(keep, configured.theme), keep);
  }
}
const original = {
  profile: MamoPlayer.normalize({ name: "テスト", appearance: { eye: 1 } }),
  start: 35,
  turn: 35,
  motor: 45,
  traits: ["勝負師"],
  month: 1,
};
const p = player(original);
assert.deepEqual(player(JSON.parse(JSON.stringify(p))), p);
for (const bad of [
  { start: 101 },
  { turn: -1 },
  { motor: 4.1 },
  { traits: [4] },
  { schemaVersion: 2 },
])
  assert.throws(() => player({ ...original, ...bad }));
assert.throws(() =>
  manifest({ ...m, images: { portrait: "https://example.com/a" } }),
);
assert.throws(() => manifest({ ...m, events: [{ trigger: "bad" }] }));
const copy = structuredClone(m);
copy.stats.start = 99;
assert.equal(train(copy, events(copy, "training")[0]), 1);
const gaps = [],
  inner = [],
  maneuvers = new Set();
let contacts = 0,
  impacts = 0;
let wins = 0,
  total = 0,
  changed = 0;
for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
  const outcomes = [];
  for (const hit of [true, false])
    for (const tactic of [0, 1]) {
      const a = race(m, seed);
      const stages = [];
      let closest = Infinity;
      while (!a.result && a.state.frame < 7800) {
        if (a.pending) {
          const { stage, actions } = a.pending;
          stages.push(stage);
          assert.equal(a.input("invalid", 0), null);
          assert.equal(a.input(actions[tactic], hit ? 0.5 : 0.02).success, hit);
          assert.equal(a.input(actions[0], 0.5), null);
        }
        a.tick();
        const one = a.state.boats[0];
        if (one.x > 110) closest = Math.min(closest, markGap(one));
      }
      assert.deepEqual(stages, ["start", "turn"]);
      assert.ok(
        a.result.order.every((o) => o.finish && o.st >= 0 && o.st < 1),
        JSON.stringify([
          seed,
          hit,
          tactic,
          a.result.order.map((x) => [x.id, x.finish, x.st]),
        ]),
      );
      gaps.push(closest);
      const choice = a.result.inputs[1].action;
      maneuvers.add(choice);
      if (hit && tactic === 1) inner.push(a.state.nearest);
      contacts += Number(a.state.hits > 0);
      impacts += a.state.hits;
      assert.ok(a.state.nearest > 0 && closest > 0);
      if (hit && a.result.place === 1) wins++;
      total++;
      outcomes.push(a.result.place);
    }
  if (outcomes[0] !== outcomes[2]) changed++;
}
assert.ok(changed && wins < total / 2);
assert.ok(Math.max(...gaps) < 1.6 && Math.min(...inner) < 1.2);
assert.deepEqual(maneuvers, new Set(["まくり", "差し", "まくり差し"]));
console.log({
  total,
  changed,
  wins,
  contacts,
  impacts,
  insideMean: gaps.reduce((a, b) => a + b, 0) / gaps.length,
  inner,
});
// Same seed and launch, vary only the turn tactic or the timing.
function turnCase(action, position) {
  const a = race(m, 1);
  while (!a.result) {
    const q = a.pending;
    if (q)
      a.input(
        q.actions[q.stage === "start" ? 0 : action],
        q.stage === "start" ? 0.5 : position,
      );
    a.tick();
  }
  return a.state.nearest;
}
const outside = turnCase(0, 0.5),
  inside = turnCase(1, 0.5),
  late = turnCase(1, 0.96);
assert.ok(inside < 1.5 && outside > inside + 4 && late > inside + 2);
console.log({ outside, inside, late });

// Smoke-test the selected profile in addition to the fixed benchmark.
const current = race(configured, 1);
while (!current.result && current.state.frame < 7800) {
  if (current.pending) current.input(current.pending.actions[0], 0.5);
  current.tick();
}
assert.ok(current.result && current.result.order.length === 6);

// Counterfactual: identical grid, launch and timing. Only boat 4's tactic changes.
const { example, closestFrame } = await import("./review.js");
const hold = example(m, 0),
  close = example(m, 1);
assert.equal(hold.boats[4].tactic, "まくり差し");
assert.equal(close.boats[4].tactic, "まくり");
assert.equal(close.p.tactic, "まくり差し");
assert.equal(hold.hits, 0);
assert.equal(close.hits, 0);
assert.equal(hold.history.length, 161);
// Under the same start, boat 3 can fall behind (seed 3) or stay alongside (seed 1).
const crowded = example(m, 0, 1);
assert.ok(hold.p.sweep > 1 && crowded.p.sweep < 0.5);
assert.ok(hold.nearest < 7 && crowded.nearest > 7.5);
const point = closestFrame(hold.history, 3);
assert.equal(point.gap, distance(hold, 3));
assert.ok(Math.abs(point.gap - hold.nearest) < 0.05);
assert.ok(point.frame > 0 && point.frame < hold.history.length - 1);
assert.deepEqual(hold.history, example(m, 0).history);
assert.ok(
  hold.history.every(
    (row) => row.length === 6 && row.every((p) => p.every(Number.isFinite)),
  ),
);
const atEight = hold.history[60];
assert.ok(atEight[2][0] < atEight[4][0] && atEight[4][0] < atEight[3][0]);
assert.ok(hold.history[70][4][1] < hold.history[70][2][1]);
function distance(r, index) {
  return Math.min(
    ...r.history.map((row) => {
      const [x, z, yaw] = row[index];
      return markGap({ x, z, yaw });
    }),
  );
}
const cutGap = distance(hold, 4),
  wideGap = distance(close, 4);
assert.ok(cutGap < 3 && wideGap > cutGap + 6);
console.log({ cutGap, wideGap });
assert.equal(p.stats.attack, 50);
assert.throws(() => player({ ...original, calm: -1 }));
const elite = race({
  ...m,
  stats: { ...m.stats, pass: 90, waves: 90 },
  traits: ["一瞬の隙", "荒水面巧者"],
}).state.p;
assert.ok(
  elite.washFactor < hold.p.washFactor &&
    elite.skill.pass > hold.p.skill.pass &&
    elite.skill.gap > 0,
);
