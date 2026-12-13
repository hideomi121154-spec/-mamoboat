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
