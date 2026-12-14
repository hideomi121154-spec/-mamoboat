import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";
import { race } from "./adapter.mjs";
const src = readFileSync(
  new URL("../success/index.html", import.meta.url),
  "utf8",
);
let holder,
  count = 0,
  tickets = 0;
const s = {
  month: 1,
  start: 35,
  turn: 35,
  motor: 45,
  hp: 100,
  money: 0,
  fans: 0,
  wins: 0,
  traits: [],
  raceHistory: [],
  profile: { name: "蓮" },
};
// Run the real monthly settlement and modal callbacks with a minimal dialog stand-in.
const ctx = {
  setTimeout,
  clearTimeout,
  s,
  busy: false,
  talkActive: false,
  $: (id) => (id === "panel" ? {} : null),
  document: {
    createElement: () => ({
      style: {},
      showModal() {
        this.open = true;
      },
      append(f) {
        holder = f;
      },
      close() {
        this.open = false;
      },
      remove() {},
    }),
    body: { append() {} },
  },
  render: () => count++,
  grantFacilityRaceTicket: () => tickets++,
  openCareerReport() {},
};
runInNewContext(
  src.slice(
    src.indexOf("function careerHistory"),
    src.indexOf("function careerSummary"),
  ) +
    src.slice(
      src.indexOf("function settleMonthlyRace"),
      src.indexOf("function openRaceScreen"),
    ),
  ctx,
);
ctx.settleMonthlyRace(1, null, 0.09, true);
assert.equal(s.month, 1);
assert.equal(s.money, 0);
ctx.openStudioRace();
holder.career.leave();
holder.career.finish(1, null, 0);
assert.equal(count, 0);
for (let n = 1; n <= 12; n++) {
  ctx.openStudioRace();
  let h = holder.career;
  h.ready();
  assert.equal(h.month, n);
  assert.equal(h.stats.start, s.start);
  const r = race(h, 1 + ((n - 1) % 8));
  while (!r.result && r.state.t < 60) {
    if (r.pending) r.input(r.pending.actions[n % 2], 0.5);
    r.tick();
  }
  assert.ok(r.result.place);
  h.finish(r.result.place, null, r.state.p.st);
  h.finish(1, null, 0);
  assert.equal(s.month, n + 1);
  assert.equal(s.raceHistory.length, n);
  assert.equal(s.raceHistory.at(-1).rank, r.result.place);
  h.leave();
  s.start += 2;
}
assert.equal(count, 12);
assert.equal(tickets, 12);
assert.equal(s.hp, 0);
assert.equal(
  s.money,
  s.raceHistory.reduce((a, b) => a + b.prize, 0),
);
console.log("Success: 12 monthly races settled once each");
