import { clamp, smooth } from "./engine/sim.mjs";

// Pilot tendencies, not race results. Fall back to neutral values for old packs.
const rivals = [
  [65, 55, 50, 60, 75, "インの絶対王者"],
  [71, 80, 44, 65, 70, "電光石火の差し"],
  [60, 48, 72, 50, 58, "展開読み"],
  null,
  [82, 78, 82, 70, 68, "一瞬の隙"],
  [48, 50, 88, 72, 48, "全速まくり"],
];
function ability(stats, traits) {
  const [judgment, pass, attack, waves, calm] = stats.map(
    (x) => ((x ?? 50) - 50) / 50,
  );
  const bonus = (name) => Number(traits.includes(name));
  return {
    read: judgment * 0.35 + 0.33 * bonus("展開読み"),
    pass: clamp(pass * 0.46 + 0.24 * bonus("電光石火の差し"), -0.46, 0.54),
    attack: attack * 0.75 + 0.45 * bonus("全速まくり"),
    waves: 1 - waves * 0.23 - 0.17 * bonus("荒水面巧者"),
    calm: calm * 0.65,
    gap: bonus("一瞬の隙") * 0.45,
    inside: bonus("インの絶対王者") * 0.62,
  };
}
export function setup(r, player) {
  r.history = [];
  for (const b of r.boats) {
    const s = player.stats,
      p = rivals[b.id - 1];
    b.skill =
      b === r.p
        ? ability(
            [s.judgment, s.pass, s.attack, s.waves, s.calm],
            player.traits,
          )
        : ability(p.slice(0, 5), p.slice(5));
    b.washFactor = b.skill.waves;
    b.decision = { offset: 0, push: 0, early: 0 };
    b.open = 1;
  }
}
// Project both bows along their actual courses. A slower boat can leave a
// pocket even when two bows are currently level. Use a common pre-step snapshot.
function ahead(b, o, t) {
  return o.x - b.x + t * (o.v * Math.cos(o.course) - b.v * Math.cos(b.course));
}
function steer(b, name, offset, push, early = 0) {
  b.tactic = name;
  const d = b.decision;
  d.offset += (offset - d.offset) * 0.22;
  d.push += (push - d.push) * 0.25;
  d.early += (early - d.early) * 0.22;
}
export function decide(r) {
  for (const b of r.boats) {
    if (b.crash || b.gate !== 1 || b.x < 94 || b.x > 148) continue;
    const { read, attack, pass, gap, inside, calm } = b.skill;
    const t = clamp((148 - b.x) / 20, 0.18, 1.15 + read);
    const other = r.boats.filter(
      (o) => !o.crash && o !== b && o.z < b.z && o.x > b.x - 25 && o.gate === 1,
    );
    const nearest = other.sort((a, c) => c.z - a.z)[0];
    const margin = nearest ? ahead(b, nearest, t) : Infinity;
    if (b === r.p) {
      if (!b.plan) continue;
      b.tactic = b.plan.action;
      if (b.tactic === "まくり") {
        steer(b, b.tactic, 0, 0, attack * 0.8);
      } else if (b.plan.success && b.x > 115 && b.x < 139) {
        const blocked = other.some(
          (o) =>
            b.z - o.z < 5 && Math.abs(ahead(b, o, t)) < 3.75 - gap - calm * 0.4,
        );
        b.open += ((blocked ? 0.18 : 1) - b.open) * 0.24;
        if (b.open < 0.75) b.held = true;
      }
      continue;
    }
    if (b.id === 1) steer(b, "逃げ", 0, inside * 0.35);
    if (b.id === 2) {
      if (b.follow == null) b.follow = margin > 1.2 - read;
      if (b.follow) steer(b, "差し", smooth(2, 5, margin) * 2.2, -4.9, pass);
      else steer(b, "まくり", -0.25, 0.38);
    }
    if (b.id === 3) {
      if (b.waitForGap) steer(b, "差し", smooth(4, 10, margin) * 0.8, -0.5);
      else steer(b, "まくり", -0.16, attack);
    }
    if (b.id === 5) {
      // Approach on the outside. Only cut between a leading pack and a
      // trailing rival if the corridor remains clear over successive samples.
      if (b.probe == null && r.p.x > 95)
        b.probe = ahead(b, r.boats[2], 1.5) < -0.45 || margin > 1.25 - read;
      // If the adjacent boat also slows for the gap, hold the outside.
      if (
        b.probe &&
        b.x > 105 &&
        b.x < 127 &&
        (ahead(b, r.p, 1.2) < 0.2 || r.p.v < 20.45)
      )
        b.probe = false;
      if (b.probe && b.x < 128) steer(b, "差し", 0, -5.85);
      else if (b.probe) {
        const front = other.filter((o) => ahead(b, o, t) > 0);
        const rear = other.length - front.length;
        const clear =
          front.length &&
          other.every((o) => Math.abs(ahead(b, o, t)) > 3.8 - gap);
        if (!b.committed && b.x < 139) {
          b.clear = clear ? (b.clear || 0) + 1 : 0;
          if (b.clear >= 2) b.committed = rear ? "まくり差し" : "差し";
        }
        if (b.committed) {
          b.plan ??= { action: b.committed, success: true, position: 0.5 };
          if (b.x < 141) b.open += ((clear ? 1 : 0.28) - b.open) * 0.24;
          steer(b, b.committed, 2.35, 0);
        } else steer(b, "差し", 0.85, -2.4);
      } else steer(b, "まくり", 0, attack);
    }
    if (b.id === 6) {
      if (b.follow == null) b.follow = margin > 6.8 + attack;
      if (b.follow) steer(b, "差し", smooth(4, 11, margin) * 3.6, -2.5);
      else steer(b, "まくり", -0.15, attack);
    }
  }
}
export function record(r) {
  if (!r.history.length) r.recordStart = r.t;
  r.history.push(r.boats.map((b) => [b.x, b.z, b.yaw]));
}
