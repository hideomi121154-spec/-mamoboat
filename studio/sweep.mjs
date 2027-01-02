// Optional full grid. Run separately from the fast regression suite.
import assert from "node:assert/strict";
import { race } from "./adapter.mjs";
import { markGap, valid } from "./engine/sim.mjs";
const player = {
  stats: { start: 55, turn: 62, motor: 52 },
  traits: ["精密旋回"],
};
let total = 0,
  contacts = 0,
  held = 0,
  cut = 0,
  min = Infinity,
  wins = 0;
for (let seed = 1; seed <= 8; seed++)
  for (let start of [0, 1])
    for (let timing of [0.5, 0.04])
      for (let tactic of [0, 1])
        for (let pos of [0.5, 0.02, 0.95]) {
          const a = race(player, seed),
            r = a.state;
          while (!a.result && r.frame < 7800) {
            const q = a.pending;
            if (q)
              a.input(
                q.actions[q.stage === "start" ? start : tactic],
                q.stage === "start" ? timing : pos,
              );
            a.tick();
            if (r.t > 6 && r.t < 10)
              for (const b of r.boats) min = Math.min(min, markGap(b));
          }
          assert.ok(
            a.result && r.boats.every((b) => b.finish && valid(b) && !b.crash),
            JSON.stringify({ seed, start, timing, tactic, pos }),
          );
          assert.equal(r.history.length, 161);
          total++;
          held += Number(!!r.p.held);
          contacts += Number(!!r.hits);
          cut += Number(r.boats[4].committed === "まくり差し");
          wins += Number(a.result.place === 1);
        }
assert.ok(held > 0 && cut > 0 && min > 0);
console.log({ total, contacts, held, cut, min, wins });
