import assert from "node:assert/strict";
import { create, step, pilot, wrap, valid, ranking } from "../sim.mjs";
const results = [];
for (let seed = 1; seed <= 16; seed++) {
  const r = create(3, seed);
  while (r.t < 143 && !r.boats.every((b) => b.finish))
    step(r, r.t < -5.2 ? { gas: 0.3, steer: 0 } : pilot(r.p, r));
  for (const b of r.boats) {
    assert.ok(
      valid(b) && b.gate === 13 && b.finish && Number.isFinite(b.roll),
      JSON.stringify([seed, b.id, b.st, b.gate, b.crash]),
    );
  }
  results.push(ranking(r)[0].id);
}
console.log("3-lap six-boat finishes, winners", results);
// A complete lap with only W and two held left presses, no path controller.
let done = 0;
for (let seed = 32; seed < 42; seed++)
  for (let offset of [-12, -9, -6, -3, 0, 3, 6, 9]) {
    const r = create(1, seed),
      p = r.p;
    let sign = 0;
    while (r.t < 50 && !p.finish && !p.crash) {
      const dir = p.gate === 1 ? 1 : -1;
      if (!sign && (p.gate === 1 || p.gate === 3) && dir * p.x > 150 + offset)
        sign = dir;
      if (sign && Math.abs(wrap((sign === 1 ? Math.PI : 0) - p.yaw)) < 0.15)
        sign = 0;
      step(r, { steer: sign ? -1 : 0, gas: 1 });
    }
    if (p.finish) done++;
    if (offset === -9) assert.ok(p.finish && p.gate === 5 && valid(p));
  }
console.log("Two left presses, variable turn timing", done, "/ 80");
const input = { gas: 1, steer: 0 };
for (let [x, expected] of [
  [-33, "F"],
  [-149, "L"],
]) {
  const r = create();
  r.p.x = x;
  r.p.z = 42;
  while (r.t < 6 && r.p.st === null) step(r, input);
  assert.ok(r.p.st !== null && !valid(r.p));
  assert.equal(r.p.st < 0 ? "F" : "L", expected);
}
const r = create(),
  p = r.p;
p.x = 137;
p.z = 0.01;
p.yaw = -Math.PI / 2;
p.gate = 1;
step(r, input);
assert.equal(p.gate, 1);
p.x = 154;
p.z = 0.01;
step(r, input);
assert.equal(p.gate, 2);
p.x = 205;
p.yaw = 0;
p.u = 20;
step(r, input);
assert.ok(p.crash);
for (let i = 0; i < 210; i++) step(r, input);
assert.ok(Math.abs(p.roll) > 2.9 && p.v < 1);
let head = create();
Object.assign(head.p, { x: 50, z: 30, u: 20 });
Object.assign(head.boats[0], { x: 53, z: 30, u: 20, yaw: Math.PI });
step(head, input);
assert.ok(head.hits && head.p.crash);
let wake = create();
Object.assign(wake.p, { x: 20, z: 44 });
Object.assign(wake.boats[2].trail[3], { x: 20, z: 44, speed: 22 });
step(wake, input);
assert.ok(wake.p.wash > 0.8);
console.log("F/L, missed buoy & retry, wall, collision, capsize, wash passed");

// A single hull in clean water. Measure heading vs. velocity, not camera angle.
const solo = create(),
  hull = solo.p;
for (const b of solo.boats) if (b !== hull) b.finish = 1;
Object.assign(hull, { x: 0, z: 23, u: 22, v: 22, gas: 1 });
let peak = 0,
  drift = 0;
for (let i = 0; i < 600; i++) {
  step(solo, { steer: i < 454 ? -1 : 0, gas: 1 });
  drift = (wrap(hull.course - hull.yaw) * 180) / Math.PI;
  peak = Math.max(peak, drift);
  if (i === 450) assert.ok(hull.load > 0.95 && hull.v < 18 && hull.v > 15);
}
assert.ok(peak > 12 && peak < 14 && Math.abs(drift) < 1 && hull.load < 0.02);
console.log("Peak slip and residual after release (deg)", peak, drift);
