import { setup, decide, record } from "./tactics.mjs";
import { turnAim, options, settle } from "./corner.mjs";
export function windowSize(pending, action) {
  return (
    pending.radius *
    (action === pending.actions[pending.stage === "start" ? 0 : 1] ? 1 : 1.35)
  );
}
import {
  create,
  step,
  DT,
  clamp,
  pilot,
  valid,
  ranking,
  markGap,
} from "./engine/sim.mjs";
export { DT };
export function race(player, seed = 1) {
  const r = create(1, seed),
    b = r.p,
    inputs = [],
    used = new Set();
  r.turnAim = turnAim;
  setup(r, player);
  let pending = null,
    result = null;
  const { start, turn, motor } = player.stats;
  const has = (name) => player.traits.includes(name);
  const normalTop =
    b.top + (motor - 50) * 0.007 + (has("整備の極意") ? 0.09 : 0);
  function intervene(stage) {
    const startPhase = stage === "start";
    const actions = startPhase
      ? ["全速スタート", "助走を合わせる"]
      : options(b, r);
    const skill = startPhase ? start : turn;
    const bonus =
      has(startPhase ? "鋭いスタート" : "精密旋回") ||
      has(startPhase ? "勝負強さ" : "冷静な判断");
    used.add(stage);
    pending = {
      stage,
      actions,
      radius: 0.085 + skill * 0.0009 + (bonus ? 0.035 : 0),
    };
  }
  function input(action, position) {
    if (
      !pending ||
      !pending.actions.includes(action) ||
      !Number.isFinite(position) ||
      position < 0 ||
      position > 1
    )
      return null;
    const { stage, actions } = pending;
    const aggressive = action === (stage === "start" ? actions[0] : actions[1]);
    const error = Math.abs(position - 0.5);
    const success = error <= windowSize(pending, action);
    const effect = success
      ? aggressive
        ? 1
        : 0.63
      : -(aggressive ? 0.93 : 0.48);
    const event = { stage, action, position, success, effect };
    if (stage === "turn") b.plan = event;
    inputs.push(event);
    pending = null;
    return event;
  }
  function tick() {
    if (pending || result) return;
    if (!used.has("start") && r.t >= -5.15) return intervene("start");
    if (!used.has("turn") && b.gate === 1 && b.x > 95) return intervene("turn");
    const launch = inputs[0]?.effect ?? 0,
      corner = inputs[1]?.effect ?? 0;
    // Keep launch speed within the valid start window. No changes to judges or physics.
    const inCorner = b.gate === 1 || (b.gate === 2 && b.x > 85);
    b.top = r.t < 0.8 ? 22.2 : normalTop;

    b.apex = 15.8 + (turn - 50) * 0.006 + (inCorner ? corner * 0.73 : 0);

    if (r.frame % 6 === 0 && r.t >= 4 && !r.resorted) decide(r);
    settle(r);
    if (b.slot) b.apex += (b.slot - b.id) * 0.43;
    const ai = pilot(b, r);
    if (r.t < -3.7 && r.t >= -5.15)
      ai.gas = clamp(0.933 + 0.064 * launch + 0.00035 * (start - 50), 0.81, 1);
    if (b.gate === 1 && b.x > 100 && b.x < 143 && corner < 0)
      ai.gas =
        inputs[1].position > 0.5 && b.x > 125
          ? 1
          : ai.gas * (1 + 0.37 * corner);
    step(r, ai);
    if (r.frame % 6 === 0 && r.frame >= 11 / DT && r.frame <= 19 / DT)
      record(r);
    if (b.x > 115 && !b.crash)
      r.nearest = Math.min(r.nearest ?? Infinity, markGap(b));
    if (r.boats.every((o) => o.finish || o.crash) || r.t > 55) {
      const order = ranking(r).sort(
        (a, b) =>
          Number(valid(b) && !!b.finish) - Number(valid(a) && !!a.finish),
      );
      result = {
        order,
        place: valid(b) && b.finish ? order.indexOf(b) + 1 : null,
        inputs,
      };
    }
  }
  return {
    state: r,
    tick,
    input,
    get pending() {
      return pending;
    },
    get result() {
      return result;
    },
    get place() {
      return ranking(r).indexOf(b) + 1;
    },
  };
}
