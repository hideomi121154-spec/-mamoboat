import { el, button } from "./common.js";
import { race } from "./adapter.mjs";
import { L, markGap } from "./engine/sim.mjs";
export const palette = [
  "#ffffff",
  "#141927",
  "#ff515e",
  "#2288ff",
  "#ffe028",
  "#16e69c",
];
// Same simulator as a live race. Advance only through the first turn.
export function example(player, choice, seed = 3) {
  const run = race(player, seed);
  while (run.state.t < 13 && !run.result) {
    const q = run.pending;
    if (q) {
      if (q.stage === "turn") run.state.alternate = q.actions[1 - choice];
      run.input(q.actions[q.stage === "start" ? 0 : choice], 0.5);
    }
    run.tick();
  }
  return run.state;
}

// Replay samples are 50 ms apart. Measure only positions the viewer can seek to.
export function closestFrame(log, index) {
  let gap = Infinity,
    frame = 0;
  for (let j = 0; j < log.length; j++) {
    const [x, z, yaw] = log[j][index];
    const d = markGap({ x, z, yaw });
    if (d < gap) {
      gap = d;
      frame = j;
    }
  }
  return { frame, gap };
}

export function review(r, back, compare) {
  const root = el("section"),
    canvas = el("canvas"),
    ctx = canvas.getContext("2d");
  root.id = "review";
  const header = el("header"),
    roster = el("div", null, "roster"),
    controls = el("div", null, "controls");
  const slider = el("input"),
    clock = el("b");
  const log = r.history,
    last = log.length - 1;
  const nearest = r.boats.map((_, i) => closestFrame(log, i));
  let focus = 3,
    playing = true,
    pos = 0,
    prev = 0;
  header.append(el("strong", compare ? "1マーク比較" : "1マーク再生"));
  if (compare) header.append(button("4号艇を" + r.alternate + "に", compare));
  header.append(button(compare ? "ホーム" : "結果へ", back));
  const play = button("停止", () => {
    if (pos >= last) pos = 0;
    playing = !playing;
  });
  Object.assign(slider, {
    type: "range",
    min: 0,
    max: last,
    step: 1,
    value: 0,
  });
  slider.setAttribute("aria-label", "1マークの再生位置");
  slider.oninput = () => {
    playing = false;
    pos = +slider.value;
  };
  const seek = button(
    "",
    () => {
      playing = false;
      pos = nearest[focus].frame;
    },
    "closest",
  );
  controls.append(play, slider, clock, seek);
  const list = r.boats.map((b, i) => {
    const item = button("", () => {
      focus = i;
    });
    const tag = el("b", i + 1);
    tag.style.background = palette[i];
    if (i === 0 || i === 4) tag.style.color = "#03162b";
    item.append(tag, el("span", b.tactic || "―"));
    item.setAttribute("aria-label", i + 1 + "号艇 " + (b.tactic || ""));
    roster.append(item);
    return item;
  });
  canvas.setAttribute("aria-label", "上空から見た1マークの航跡");
  const desc = el("div", null, "caption");
  const side = el("div", null, "side");
  const note = el("div", null, "note");
  side.append(desc, roster, note);
  root.append(header, canvas, side, controls);
  let old = -1,
    active = -1;
  function frame(now) {
    if (!root.isConnected || root.hidden) return;
    requestAnimationFrame(frame);
    if (playing) {
      pos = Math.min(last, pos + Math.min(80, now - (prev || now)) / 65);
      if (pos >= last) playing = false;
    }
    prev = now;
    const j = Math.round(pos),
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    const dp = Math.min(devicePixelRatio, 2);
    const size = Math.round(w * dp),
      height = Math.round(h * dp);
    const label = playing ? "停止" : pos >= last ? "再生" : "続き";
    if (play.textContent !== label) play.textContent = label;
    if (
      old === j &&
      active === focus &&
      canvas.width === size &&
      canvas.height === height
    )
      return;
    old = j;
    if (active !== focus) {
      const value = nearest[focus].gap.toFixed(1);
      seek.textContent = "最接近 " + value + " m";
      seek.setAttribute(
        "aria-label",
        focus + 1 + "号艇の最接近時に停止　約" + value + "メートル",
      );
    }
    active = focus;
    if (canvas.width !== size || canvas.height !== height) {
      canvas.width = size;
      canvas.height = height;
    }
    slider.value = j;
    clock.textContent = (r.recordStart + j * 0.05).toFixed(2) + " s";
    list.forEach((item, i) =>
      item.setAttribute("aria-pressed", String(i === focus)),
    );
    const b = r.boats[focus];
    if (b === r.p && b.sweep != null)
      note.textContent =
        b.sweep >= 1
          ? "内側に余裕ができたため、少し内へ寄せてまくる。"
          : "内の艇と並び、外側に進路を取ってまくる。";
    else if (compare && focus === 4 && b.tactic === "まくり差し")
      note.textContent = "4号艇を先に行かせ、3号艇の前から内へ。";
    else if (
      compare &&
      focus === 4 &&
      b.tactic === "まくり" &&
      r.p.tactic !== "まくり"
    )
      note.textContent = "4号艇が内へ切り込むため、5号艇は外を回る。";
    else
      note.textContent =
        {
          逃げ: "内から先に回り、出口で加速する。",
          まくり: "外から速度を保ち、内の艇をかわす。",
          差し: "先行艇を行かせ、マークとの間を狙う。",
          まくり差し: "外から仕掛け、艇と艇の間を狙う。",
        }[b.tactic] || "";
    desc.textContent =
      focus +
      1 +
      "号艇" +
      (b === r.p ? "（自艇）" : "") +
      "の狙い" +
      (b.held ? "　進路を調整" : "");
    const c = ctx,
      k = Math.min(w / 94, h / 68);
    const X = (x) => w / 2 + (x - 135) * k,
      Y = (z) => h / 2 + (z + 6) * k;
    c.setTransform(dp, 0, 0, dp, 0, 0);
    c.clearRect(0, 0, w, h);
    c.lineWidth = 1;
    c.strokeStyle = "#a5dfff19";
    c.beginPath();
    for (let i = -30; i < 50; i += 10) {
      c.moveTo(0, Y(i));
      c.lineTo(w, Y(i));
    }
    for (let i = 0; i < w / 2 + 60 * k; i += 10 * k) {
      for (const dir of [1, -1]) {
        c.moveTo(X(L) + dir * i, 0);
        c.lineTo(X(L) + dir * i, h);
      }
    }
    c.stroke();
    const circle = (x, y, r, fill) => {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = fill;
      c.fill();
    };
    c.fillStyle = "#e8f6ff";
    c.fillRect(0, Y(0) - 1.5, X(L), 3);
    c.fillStyle = "#ef4b50";
    for (let x = X(L) - 4; x > 0; x -= 22)
      c.fillRect(x - 10, Y(0) - 1.5, 10, 3);
    circle(X(L), Y(0), 5, "white");
    circle(X(L), Y(0), 3, "#ff3838");
    c.fillStyle = "#bcdeef";
    c.font = "italic bold 12px Arial";
    c.fillText("1M", X(L) - 28, Y(0) - 8);
    for (const i of [0, 1, 2, 3, 4, 5]
      .filter((i) => i !== focus)
      .concat(focus)) {
      const [x, z, yaw] = log[j][i],
        color = palette[i];
      c.beginPath();
      for (let t = 0; t <= j; t++) {
        const [px, pz] = log[t][i];
        c.lineTo(X(px), Y(pz));
      }
      c.globalAlpha = i === focus ? 1 : 0.52;
      c.lineWidth = i === focus ? 3 : 1.45;
      c.strokeStyle = i === 1 ? "#9da6c3" : color;
      c.stroke();
      c.globalAlpha = 1;
      c.save();
      c.translate(X(x), Y(z));
      c.rotate(yaw);
      c.beginPath();
      c.moveTo(2.1 * k, 0);
      c.lineTo(0.1 * k, -0.86 * k);
      c.lineTo(-1.6 * k, -0.86 * k);
      c.lineTo(-1.6 * k, 0.86 * k);
      c.lineTo(0.1 * k, 0.86 * k);
      c.closePath();
      c.lineWidth = 1;
      c.strokeStyle = i === 1 ? "#fff" : "#041533";
      c.stroke();
      c.fillStyle = color;
      c.fill();
      c.restore();
    }
    const [x, z] = log[j][focus],
      cx = X(x),
      cy = Y(z),
      // Keep the number beyond the selected boat, clear of the buoy and pack.
      right = Math.abs(cx - X(L)) < 40 && Math.abs(cy - Y(0)) < 44,
      tx = right ? Math.min(w - 13, cx + 32) : cx,
      ty = right ? cy + (cy < Y(0) ? -15 : 15) : cy + (cy < 34 ? 23 : -23);
    c.fillStyle = "white";
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(tx, ty);
    c.lineWidth = 1.4;
    c.strokeStyle = "white";
    c.stroke();
    circle(tx, ty, 11, "#fff");
    circle(tx, ty, 9, palette[focus]);
    c.textAlign = "center";
    c.fillStyle = [0, 4].includes(focus) ? "#03152c" : "white";
    c.font = "bold 13px Arial";
    c.fillText(focus + 1, tx, ty + 4.5);
    c.textAlign = "left";
  }
  requestAnimationFrame(frame);
  return root;
}
