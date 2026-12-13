import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { manifest, player, train, events } from "./data.mjs";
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
let wins = 0,
  total = 0,
  changed = 0;
for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
  const outcomes = [];
  for (const hit of [true, false])
    for (const tactic of [0, 1]) {
      const a = race(m, seed);
      const stages = [];
      while (!a.result && a.state.frame < 7800) {
        if (a.pending) {
          const { stage, actions } = a.pending;
          stages.push(stage);
          assert.equal(a.input("invalid", 0), null);
          assert.equal(a.input(actions[tactic], hit ? 0.5 : 0.02).success, hit);
          assert.equal(a.input(actions[0], 0.5), null);
        }
        a.tick();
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
      if (hit && a.result.place === 1) wins++;
      total++;
      outcomes.push(a.result.place);
    }
  if (outcomes[0] !== outcomes[2]) changed++;
}
assert.ok(changed && wins < total / 2);
console.log({ total, changed, wins });

// Smoke-test the selected profile in addition to the fixed benchmark.
const current = race(configured, 1);
while (!current.result && current.state.frame < 7800) {
  if (current.pending) current.input(current.pending.actions[0], 0.5);
  current.tick();
}
assert.ok(current.result && current.result.order.length === 6);
