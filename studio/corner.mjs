import { clamp, smooth, L, R, ARC, route } from "./engine/sim.mjs";
export function options(b, r) {
  const inner = r.boats
    .filter((o) => o.z < b.z && !o.crash && o.x > b.x - 5)
    .sort((a, c) => c.z - a.z);
  // If the closest rival on the inside is pulling ahead, wait for their stern.
  const third = inner[0],
    room = third && third.x - b.x + (third.v - b.v) * 1.15;
  return [
    "まくり",
    third && room <= 1.35 + b.skill.read && third.waitForGap
      ? "まくり差し"
      : "差し",
  ];
}
// Shift the reference arc toward the back straight. This lets the entry
// graze the buoy while the radius stays large enough to plane around it.
// Rotate the far turn 180 degrees into the same local coordinate system.
export function turnAim(b, race, lane, lead) {
  if (b.gate < 1 || b.gate > 4) return;
  const dir = b.gate <= 2 ? 1 : -1;
  const x = dir * b.x - L,
    z = dir * b.z;
  if (x < -110) return;
  if (dir === -1 && b.slot === 1) lane = Math.max(-5.6, lane);
  const out = b.gate % 2 === 0;
  const plan = dir === 1 ? b.plan : null;
  const dive = plan && (plan.action === "差し" || plan.action === "まくり差し");
  let shift = 9.95;
  let boost = 0;
  let advance = 4;
  let cut = 0;
  if (dir === -1 && (b.slot ?? b.id) > 1) {
    const blend = out ? smooth(-84, -6, x) : smooth(-90, -20, x);
    if (b.space == null && x >= -82) {
      const nearest = Math.min(
        ...race.boats
          .filter((o) => !o.finish && !o.crash && o !== b && dir * o.z < z)
          .map((o) => Math.abs(o.s - b.s)),
        40,
      );
      b.space = smooth(9, 25, nearest);
    }
    const close =
      blend * (b.space || 0) * Math.min(6.4, ((b.slot ?? b.id) - 1) * 1.85);
    lane -= close;
    boost -= close * 0.28;
  }
  // The third boat eases off when the second boat holds the initiative.
  // Read the boats' velocities before the player chooses a line.
  if (dir === 1 && b.id === 3 && !out) {
    if (b.waitForGap == null && x >= -62) {
      const next = race.boats[1];
      b.waitForGap = next.x - b.x + (next.v - b.v) * 1.5 > 0.3;
    }
    if (b.waitForGap && x < -20) boost = -8.2;
  }
  if (dir === 1 && b.decision) {
    const a = b.decision;
    const blend = out ? smooth(-42, 0, x) : smooth(-54, -14, x);
    lane -= blend * a.offset;
    boost += (b.probe ? 1 : blend) * a.push;
    advance += blend * a.early;
  }
  if (dive) {
    const behind = plan.action === "差し";
    const enter = behind ? smooth(-44, -13, x) : smooth(-32, -6, x);
    const depth = plan.success
      ? behind
        ? 6.65 + b.skill.pass
        : 5.3 + b.skill.pass
      : plan.position > 0.5
        ? 1.4
        : 2.3;
    const stay = out ? smooth(-45, 3, x) : 1;
    cut = depth * enter * stay * (b.open ?? 1);
    if (!out && b.open < 0.9) lane += (1 - b.open) * enter;
    if (!out) boost = behind ? (x < -29 ? -5.1 : -0.8) : x < -39 ? 1.2 : -4.9;
    else boost = plan.success ? 2 : 0.45;
    advance += enter * stay * (plan.success ? 1.3 : 0);
  }
  if (plan?.action === "まくり") {
    if (plan.success && x >= -34) {
      // Commit once at entry. Reserve 3 m laterally until our projected
      // lead at 0.7 s clears a hull length, then taper off through the exit.
      if (b.sweep == null) {
        let room = 3;
        for (const other of race.boats) {
          if (other === b || other.crash || other.finish || other.z >= b.z)
            continue;
          const leadAtEntry = b.x - other.x + 0.7 * (b.v - other.v);
          const free = b.z - other.z - 3 + 3 * smooth(3, 7, leadAtEntry);
          room = Math.min(room, free);
        }
        b.sweep = clamp(room, 0, 3);
      }
      cut += b.sweep * smooth(-34, -9, x) * smooth(-11, 8, z);
    }
    boost = plan.success ? 1.12 + b.skill.attack : 0.3;
    if (!plan.success) {
      advance -= (plan.position > 0.5 ? 4.8 : 2) * smooth(-36, -14, x);
      cut = -0.46 * smooth(-26, 0, x);
    }
  }
  if (dive && plan.success && b.open >= 0.75) {
    // Tighten the aim after the bow passes the mark, then pick up speed.
    const mid = out ? smooth(-35, -2, x) : smooth(-7, 4, x);
    advance += mid * 2;
    lead *= 1 + mid * 0.45;
    if (out) shift -= mid * 4;
  }
  if (dir === 1 && out && dive && plan.success && b.open >= 0.75 && x < 8) {
    const exit = 1 - smooth(-13, 8, x);
    if (!b.slot) lane -= exit * (8.8 - cut);
    else cut = 0;
    shift -= exit * 6;
  }
  const on = out ? smooth(-90, 19, x) : smooth(-100, -7, x + lead);
  const xa = x + advance;
  let phi = clamp(Math.atan2(xa, z + shift), 0, Math.PI);
  let s = xa < 0 ? (out ? ARC - xa : xa) : phi * R;
  if (dive && plan.success && b.open >= 0.75) {
    if (z > -6 && x > -17) boost = -6;
    else if (z <= -6) boost = 1.5 + b.skill.inside;
  }
  if (dive && !out && b.open < 0.9)
    boost -= (1 - b.open) * (2.8 - b.skill.calm);
  let goal = route(L + s + lead, lane - cut);
  return { x: dir * (goal.x - advance), z: dir * (goal.z - on * shift), boost };
}

// Carry the exit order across the back stretch. Slot affects aim and
// throttle only, never progress, position, or the finish order.
export function settle(r) {
  if (r.resorted || r.p.gate !== 2 || r.p.x > 116) return;
  r.resorted = true;
  const flotilla = r.boats.filter((b) => !b.crash).sort((a, b) => b.z - a.z);
  flotilla.forEach((b, i) => {
    b.slot = i + 1;
    b.line += 2.65 * (b.slot - b.id);
    if (b !== r.p) b.apex += (b.slot - b.id) * 0.43;
    b.brake += (b.id - b.slot) * 2.5;
  });
}
