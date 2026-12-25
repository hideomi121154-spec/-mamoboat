// SI units. +X down the home straight, -Z inside. Race Lab v1.9c7 SAT and hull impulse solver.
export const DT = 1 / 120,
  L = 150,
  R = 19,
  ARC = Math.PI * R,
  LAP = 4 * L + 2 * ARC;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)),
  mod = (x, n) => ((x % n) + n) % n,
  lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => {
  let t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function route(s, lane = 0) {
  let q = mod(s + L, LAP),
    x,
    z,
    h;
  if (q < 2 * L) {
    x = q - L;
    z = R;
    h = 0;
  } else if (q < 2 * L + ARC) {
    let a = (q - 2 * L) / R;
    x = L + R * Math.sin(a);
    z = R * Math.cos(a);
    h = -a;
  } else if (q < 4 * L + ARC) {
    x = L - (q - 2 * L - ARC);
    z = -R;
    h = -Math.PI;
  } else {
    let a = (q - 4 * L - ARC) / R;
    x = -L - R * Math.sin(a);
    z = -R * Math.cos(a);
    h = -Math.PI - a;
  }
  return { x: x - Math.sin(h) * lane, z: z + Math.cos(h) * lane, h };
}
export function project(x, z, near) {
  const a = clamp(Math.atan2(x - L, z), 0, Math.PI),
    b = clamp(Math.atan2(-x - L, -z), 0, Math.PI);
  let best = null;
  for (let raw of [
    clamp(x, -L, L),
    L + a * R,
    L + ARC + clamp(L - x, 0, 2 * L),
    3 * L + ARC + b * R,
  ]) {
    let s = raw + Math.round((near - raw) / LAP) * LAP,
      q = route(s),
      dx = x - q.x,
      dz = z - q.z,
      e = dx * dx + dz * dz;
    if (!best || e < best.e)
      best = { s, e, lane: -dx * Math.sin(q.h) + dz * Math.cos(q.h), h: q.h };
  }
  return best;
}
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const C = Object.freeze({
  m: 110,
  I: 135,
  halfL: 1.57,
  halfW: 0.668,
  restitution: 0.08,
});
// Plan-view clearance to the buoy base using the collision hull, in metres.
export function markGap(b, mark = L) {
  const c = Math.cos(b.yaw),
    s = Math.sin(b.yaw),
    dx = mark - b.x;
  const along = Math.max(0, Math.abs(dx * c - b.z * s) - C.halfL);
  const across = Math.max(0, Math.abs(dx * s + b.z * c) - C.halfW);
  return Math.max(0, Math.hypot(along, across) - 0.98);
}
function velocity(b) {
  return {
    x: b.u * Math.cos(b.yaw) - b.v * Math.sin(b.yaw),
    z: b.u * Math.sin(b.yaw) + b.v * Math.cos(b.yaw),
  };
}
function setVelocity(b, x, z) {
  b.u = x * Math.cos(b.yaw) + z * Math.sin(b.yaw);
  b.v = -x * Math.sin(b.yaw) + z * Math.cos(b.yaw);
}
function dot(a, b) {
  return a.x * b.x + a.z * b.z;
}
function cross(a, b) {
  return a.x * b.z - a.z * b.x;
}
function axes(b) {
  return [
    { x: Math.cos(b.yaw), z: Math.sin(b.yaw) },
    { x: -Math.sin(b.yaw), z: Math.cos(b.yaw) },
  ];
}
function radius(b, n) {
  let [f, l] = axes(b);
  return C.halfL * Math.abs(dot(f, n)) + C.halfW * Math.abs(dot(l, n));
}
function contact(a, b) {
  let d = { x: b.x - a.x, z: b.z - a.z },
    best = null;
  if (d.x * d.x + d.z * d.z > 23) return null;
  for (let ax of [...axes(a), ...axes(b)]) {
    let dist = dot(d, ax),
      dep = radius(a, ax) + radius(b, ax) - Math.abs(dist);
    if (dep <= 0) return null;
    if (!best || dep < best.depth)
      best = { depth: dep, n: dist < 0 ? { x: -ax.x, z: -ax.z } : ax };
  }
  return best;
}
function energy(a) {
  return 0.5 * C.m * (a.u * a.u + a.v * a.v) + 0.5 * C.I * a.r * a.r;
}
function solve(a, b, hit) {
  let n = hit.n,
    raR = radius(a, n),
    rbR = radius(b, n),
    p = {
      x: (a.x + n.x * raR + b.x - n.x * rbR) / 2,
      z: (a.z + n.z * raR + b.z - n.z * rbR) / 2,
    },
    ra = { x: p.x - a.x, z: p.z - a.z },
    rb = { x: p.x - b.x, z: p.z - b.z },
    va = velocity(a),
    vb = velocity(b),
    vrel = {
      x: vb.x - b.r * rb.z - va.x + a.r * ra.z,
      z: vb.z + b.r * rb.x - va.z - a.r * ra.x,
    },
    vn = dot(vrel, n),
    before = energy(a) + energy(b),
    j = 0;
  if (vn < 0) {
    let ca = cross(ra, n),
      cb = cross(rb, n);
    j = (-(1 + C.restitution) * vn) / (2 / C.m + (ca * ca + cb * cb) / C.I);
    setVelocity(a, va.x - (j * n.x) / C.m, va.z - (j * n.z) / C.m);
    setVelocity(b, vb.x + (j * n.x) / C.m, vb.z + (j * n.z) / C.m);
    a.r -= (j * ca) / C.I;
    b.r += (j * cb) / C.I;
  }
  let shift = Math.min(0.15, Math.max(0, hit.depth - 0.004) * 0.46);
  a.x -= n.x * shift;
  a.z -= n.z * shift;
  b.x += n.x * shift;
  b.z += n.z * shift;
  return { j, shift: 2 * shift, energyGain: energy(a) + energy(b) - before };
}
// [line offset, cruise, apex, launch speed, start target, braking distance]
const styles = [
  [-5, 21.6, 13.4, 9, 0.15, 43],
  [-2, 22.1, 14, 10, 0.19, 39],
  [1, 21.8, 15, 11, 0.12, 36],
  [4, 22.2, 15.8, 13, 0.17, 34],
  [7, 22.5, 16.8, 15, 0.14, 32],
  [10, 22.8, 17, 17, 0.21, 28],
];
const drag = 0.0116;
function surge(u, gas, helm, top, wash) {
  return (
    drag * (gas * top * top - u * Math.abs(u)) -
    0.008 * Math.abs(helm) * u * Math.abs(u) -
    wash * 2
  );
}
export function create(laps = 1, seed = 1) {
  const random = rng(seed);
  const boats = styles.map(([line, cruise, apex, u, st, brake], i) => {
    const top = cruise + (i === 3 ? 0 : random() * 0.36 - 0.18);
    let v = u,
      dist = 0,
      gas = 0.45;
    const target = i === 3 ? 0.17 : st + (random() - 0.5) * 0.12;
    for (let t = 0; t < 6 + target; t += DT) {
      gas += 0.085 * (1 - gas);
      v += DT * surge(v, gas, 0, top, 0);
      dist += v * DT;
    }
    // The full race starts closer to the clock. Holding full throttle from the first instant risks F.
    if (laps === 3 && i === 3) dist -= 5.5;
    const b = {
      id: i + 1,
      line,
      apex,
      top,
      brake,
      x: -dist,
      z: R + line,
      s: -dist,
      yaw: 0,
      course: 0,
      r: 0,
      load: 0,
      u,
      v: u,
      lat: 0,
      steer: 0,
      gas: 0.45,
      pitch: 0.03,
      roll: 0,
      y: 0,
      st: null,
      gate: 0,
      finish: null,
      crash: 0,
      hit: 0,
      trail: [],
      wash: 0,
      wave: 0,
    };
    for (let j = 0; j < 48; j++)
      b.trail.push({
        x: b.x - 1.4 - j * u * 0.075,
        z: b.z,
        yaw: 0,
        speed: u,
        turn: 0,
      });
    return b;
  });
  return { boats, p: boats[3], t: -6, laps, frame: 0, hits: 0 };
}
export function pilot(b, race) {
  let s = mod(b.s, LAP / 2),
    d = s - L;
  let cut = smooth(-64, -14, d) * (1 - smooth(ARC - 7, ARC + 55, d));
  // Wait for space to open on the inside, then narrow the exit line.
  const insideClear = !race.boats.some(
    (o) =>
      o !== b &&
      !o.finish &&
      Math.abs(o.s - b.s) < 10 &&
      o.lane < b.lane &&
      b.lane - o.lane < 4.8,
  );
  const style = [0, 1.1, 1.9, 0.9, 2.4, 3.2][b.id - 1];
  const late = smooth(4, ARC * 0.84, d) * (1 - smooth(ARC + 12, ARC + 78, d));
  const target = b.gate > 0 && insideClear ? style * late : 0;
  b.dive = (b.dive || 0) + 0.035 * (target - (b.dive || 0));
  let lane = b.line - b.id * 0.55 * cut - b.dive;
  let speed = lerp(
    b.top,
    b.apex,
    smooth(-b.brake, 1, d) * (1 - smooth(ARC - 22, ARC + 10, d)),
  );
  for (let o of race.boats) {
    if (o === b || o.finish) continue;
    let x = o.x - b.x,
      z = o.z - b.z,
      forward = x * Math.cos(b.course) + z * Math.sin(b.course),
      side = z * Math.cos(b.course) - x * Math.sin(b.course);
    if (forward > 0 && forward < 14 && Math.abs(side) < 2.6) {
      lane += (side > 0 ? -1 : 1) * (3 - Math.abs(side)) * (1 - forward / 15);
      if (forward < 8 && Math.abs(side) < 1.65)
        speed = Math.min(speed, Math.max(9, o.v - 1));
    }
  }
  let lead = clamp(b.v * 0.68, 7, 15);
  let aim = race.turnAim?.(b, race, lane, lead);
  if (aim) speed += aim.boost;
  else aim = route(b.s + lead, lane);
  let err = wrap(
    Math.atan2(aim.z - b.z, aim.x - b.x) -
      b.yaw -
      0.57 * wrap(b.course - b.yaw),
  );
  return {
    steer: clamp(err * 2.95 - 0.14 * b.r, -1, 1),
    gas: clamp((speed / b.top) ** 2 + 0.23 * (speed - b.u) + 0.34 * cut, 0, 1),
  };
}
function sample(b, race) {
  let w = 0,
    phase = 0;
  for (let other of race.boats)
    if (b !== other) {
      for (let j = 2; j < 48; j++) {
        let p = other.trail[j],
          x = b.x - p.x,
          z = b.z - p.z;
        if (Math.abs(x) > 12 || Math.abs(z) > 12) continue;
        let side = Math.abs(z * Math.cos(p.yaw) - x * Math.sin(p.yaw)),
          f = x * Math.cos(p.yaw) + z * Math.sin(p.yaw);
        if (Math.abs(f) > 2.3) continue;
        let age = j * 0.075,
          dist = Math.min(side * 0.62, Math.abs(side - 0.52 - age * 2.45));
        let power =
          (1 - j / 48) *
          clamp(1 - dist * 0.83, 0, 1) *
          clamp(p.speed / 20, 0, 1) *
          (1 - (f * f) / 6);
        if (power > w) {
          w = power;
          phase = side * 4 + age * 3;
        }
      }
    }
  w *= b.washFactor ?? 1;
  b.wash = w;
  b.wave = w * Math.sin(phase);
}
function move(b, input) {
  let { steer, gas } = input;
  b.steer += 0.11 * (steer - b.steer);
  b.gas += 0.085 * (gas - b.gas);
  const speed = Math.max(0, b.u),
    plane = smooth(2, 15, speed);
  // The rider braces into the turn. Side force initially builds slowly on the
  // planing surface, then rises as the outside runner loads up. No course assist.
  const effort = smooth(0.08, 0.78, Math.abs(b.steer)) * smooth(3, 12, speed);
  b.load += (effort - b.load) * DT * (effort > b.load ? 2.9 : 4.1);
  const skid = Math.abs(b.steer) * plane * (1 - 0.82 * b.load);
  const grip = 1 - 0.6 * skid + 0.13 * b.load - 0.18 * b.wash;
  // Steering torque falls at high planing speed. Water resists lateral motion even off power.
  let rate =
    b.steer *
    (1.34 - 0.535 * plane * b.gas) *
    smooth(0, 5, speed) *
    (1 - 0.26 * b.wash);
  b.r += (rate - b.r) * DT * (Math.abs(rate) > Math.abs(b.r) ? 7.6 : 9.15);
  let slip =
    -b.r * b.u - grip * (2.4 + 0.31 * Math.abs(b.lat)) * b.lat + b.wave * 3;
  let accel = surge(b.u, b.gas, b.steer, b.top, b.wash) + b.r * b.lat * 0.36;
  b.u += accel * DT;
  b.lat += slip * DT;
  b.yaw = wrap(b.yaw + b.r * DT);
  b.v = Math.hypot(b.u, b.lat);
  b.course = b.yaw + Math.atan2(b.lat, b.u);
  b.x += b.v * Math.cos(b.course) * DT;
  b.z += b.v * Math.sin(b.course) * DT;
  b.y +=
    0.13 *
    (b.wave * 0.13 +
      0.021 * plane * Math.sin(b.x * 0.71 + b.z * 1.2) +
      b.hit * 0.065 -
      b.y);
  b.pitch +=
    0.064 *
    (0.048 * plane + 0.008 * accel - 0.026 * b.load + 0.053 * b.wave - b.pitch);
  b.roll += 0.057 * (b.r * speed * 0.0062 + b.wave * 0.19 - b.roll);
  b.hit = Math.max(0, b.hit - DT * 2);
}
function flip(b, dir) {
  if (!b.crash) {
    b.crash = DT;
    b.sign = dir || 1;
    b.dx = Math.cos(b.course) * b.v;
    b.dz = Math.sin(b.course) * b.v;
  }
}
function collide(race, a, b) {
  let h = contact(a, b);
  if (!h) return;
  let A = { ...a, v: a.lat },
    B = { ...b, v: b.lat },
    impact = solve(A, B, h).j / C.m;
  if (impact > 1) race.hits++;
  for (let [o, v, dir] of [
    [a, A, 1],
    [b, B, -1],
  ]) {
    o.x = v.x;
    o.z = v.z;
    o.u = v.u;
    o.lat = v.v;
    o.r = clamp(o.r + (v.r - o.r) * clamp(impact * 0.07, 0.12, 1), -2, 2);
    o.hit = Math.max(o.hit, Math.min(1, impact / 3));
    if (impact > 6.4 - 1.4 * Math.abs(o.roll)) flip(o, dir);
  }
}
function bounds(b) {
  for (let [key, lim] of [
    ["x", 205],
    ["z", 58],
  ]) {
    if (Math.abs(b[key]) > lim) {
      let sign = Math.sign(b[key]),
        axis = key === "x" ? Math.cos(b.course) : Math.sin(b.course);
      b[key] = sign * lim;
      if (axis * b.v * sign > 10) flip(b, sign);
      else if (axis * sign > 0) {
        b.yaw = wrap(key === "x" ? Math.PI - b.yaw : -b.yaw);
        b.u *= 0.48;
        b.lat = 0;
        b.hit = 1;
      }
    }
  }
  for (let x of [-L, L]) {
    let dx = b.x - x,
      d = Math.hypot(dx, b.z);
    if (d < 1.5) {
      if (b.v > 14) flip(b, 1);
      else {
        b.x = x + (1.51 * dx) / (d || 1);
        b.z = (1.51 * b.z) / (d || 1);
        b.u *= 0.92;
      }
    }
  }
}
// Ordered physical crossings, independent of nearest route projection and lane width.
function score(r, b) {
  let { px, pz, x, z } = b;
  if (!b.gate && px < 0 && x >= 0 && z > 0) {
    b.st = r.t + (DT * -px) / (x - px);
    b.gate = 1;
  } else if (b.gate % 4 === 1 && pz > 0 && z <= 0 && x > L) b.gate++;
  else if (b.gate % 4 === 2 && px > 0 && x <= 0 && z < 0) b.gate++;
  else if (b.gate % 4 === 3 && pz < 0 && z >= 0 && x < -L) b.gate++;
  else if (b.gate && b.gate % 4 === 0 && px < 0 && x >= 0 && z > 0) {
    b.gate++;
    if (b.gate > 4 * r.laps) b.finish = r.t + (DT * -px) / (x - px);
  }
  let p = project(x, z, b.s);
  b.s = p.s;
  b.lane = p.lane;
}
export function step(r, input) {
  for (let b of r.boats) {
    b.px = b.x;
    b.pz = b.z;
    if (b.finish) continue;
    if (b.crash) {
      b.crash += DT;
      b.dx *= 0.979;
      b.dz *= 0.979;
      b.v *= 0.979;
      b.x = clamp(b.x + b.dx * DT, -205, 205);
      b.z = clamp(b.z + b.dz * DT, -58, 58);
      let t = b.crash;
      b.roll =
        b.sign *
        (Math.PI * smooth(0, 0.94, t) +
          0.34 * Math.sin(11 * t) * Math.exp(-t * 1.7));
      b.pitch = 0.62 * Math.sin(5 * t) * Math.exp(-t * 1.7);
      b.y =
        0.38 * smooth(0, 0.8, t) +
        0.92 * Math.max(0, Math.sin(4.6 * Math.min(0.68, t))) +
        0.042 * Math.sin(6 * t);
      continue;
    }
    if (r.frame % 4 === 0) sample(b, r);
    if (b !== r.p && r.frame % 3 === 0) b.ai = pilot(b, r);
    move(b, b === r.p ? input : b.ai);
    bounds(b);
  }
  for (let i = 0; i < 6; i++) {
    let a = r.boats[i];
    if (a.crash || a.finish) continue;
    for (let j = i + 1; j < 6; j++) {
      let b = r.boats[j];
      if (!b.crash && !b.finish) collide(r, a, b);
    }
  }
  for (let b of r.boats) {
    if (!b.finish && !b.crash) score(r, b);
    if (r.frame % 9 === 0) {
      let p = b.trail.pop();
      p.x = b.x - 1.4 * Math.cos(b.yaw);
      p.z = b.z - 1.4 * Math.sin(b.yaw);
      p.yaw = b.yaw;
      p.speed = b.v;
      p.turn = b.crash ? 0 : b.r;
      p.drift = wrap(b.course - b.yaw);
      b.trail.unshift(p);
    }
  }
  r.t += DT;
  r.frame++;
}
export const valid = (b) => b.st !== null && b.st >= 0 && b.st < 1;
export function ranking(r) {
  return r.boats
    .slice()
    .sort(
      (a, b) =>
        Number(!!a.crash) - Number(!!b.crash) ||
        (a.finish || Infinity) - (b.finish || Infinity) ||
        b.gate - a.gate ||
        b.s - a.s,
    );
}
