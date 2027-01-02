import { smooth } from "./engine/sim.mjs";
import { motor, sound, silence } from "./audio.js";
import { race, DT, windowSize } from "./adapter.mjs";
import { review, example, palette } from "./review.js";
import {
  manifest,
  mainSkills,
  skills,
  scenes,
  events,
  train,
} from "./data.mjs";
import {
  $,
  el,
  button,
  theme,
  picture,
  showShot,
  defaults,
  store,
  storageError,
} from "./common.js";
import { editor } from "./editor.js";
import { renderer } from "./engine/render.js";
import { software } from "./engine/software.js";
const career = window.frameElement?.career;
let m = defaults(),
  closeEditor = null,
  game,
  engine,
  phase = "home",
  remaining = 0,
  action = "",
  cursor = 0,
  last = 0,
  acc = 0,
  seed = Number(new URLSearchParams(location.search).get("heat")) === 3 ? 3 : 1,
  timer,
  tier = 1,
  cam = "chase",
  slow = 0,
  frames = 0,
  elapsed = 0;
const diag = new URLSearchParams(location.search).has("qa");
if (diag)
  window.qa = {
    get game() {
      return game;
    },
    get phase() {
      return phase;
    },
    get data() {
      return m;
    },
    get cursor() {
      return cursor;
    },
    frames: [],
  };
function toast(msg) {
  clearTimeout(timer);
  $("notice").textContent = msg;
  timer = setTimeout(() => ($("notice").textContent = ""), 2200);
}
function home() {
  silence();
  $("review")?.remove();
  phase = "home";
  game = null;
  theme(m);
  for (const id of ["studio", "hud", "overlay", "cut", "water"])
    $(id).hidden = true;
  $("home").hidden = false;
  $("ren").replaceWith(Object.assign(picture(m, "portrait"), { id: "ren" }));
  $("name").textContent = m.profile.name;
  $("trait").textContent = m.traits.join("・");
  $("stats").replaceChildren(
    ...Object.entries(mainSkills).map(([k, label]) => {
      const block = el("span", label, "stat"),
        bar = el("div"),
        fill = el("i");
      fill.style.width = m.stats[k] + "%";
      bar.append(fill);
      block.append(el("b", m.stats[k]), bar);
      return block;
    }),
  );
  $("practice").disabled = !career && !events(m, "training").length;
}
function route() {
  if (location.hash === "#studio") {
    if (phase === "saving") {
      location.hash = "";
      return;
    }
    if (closeEditor) return;
    home();
    $("home").hidden = true;
    $("studio").hidden = false;
    closeEditor = editor(
      m,
      (v) => (m = v),
      () => (location.hash = ""),
    );
  } else if (phase === "saving") return;
  else if (!closeEditor || closeEditor()) {
    closeEditor = null;
    home();
  } else location.hash = "studio";
}
function modal(tag, title, desc, buttons) {
  silence();
  $("overlay").hidden = false;
  $("box").dataset.phase = phase;
  $("box").scrollTop = 0;
  $("buttons").classList.toggle("practice", phase === "training");
  $("overline").textContent = tag;
  $("heading").textContent = title;
  $("body").replaceChildren(desc);
  $("buttons").replaceChildren(...buttons);
}
$("practice").onclick = () => {
  phase = "training";
  modal("TRAINING", "練習を選択", "現在の能力と上昇値　／　上限 100", [
    ...events(m, "training").map((e) => {
      const option = button(
        "",
        async () => {
          if (phase !== "training") return;
          phase = "saving";
          $("overlay").hidden = true;
          showShot(m, e);
          const next = structuredClone(m),
            gain = train(next, e);
          let status = skills[e.stat] + " ＋" + gain;
          try {
            await store(next);
          } catch (err) {
            status = "未保存　" + storageError(err);
          }
          m = next;
          if (phase === "saving") {
            phase = "trained";
            remaining = e.duration;
            toast(status);
          }
        },
        "workout",
      );
      option.append(
        el("span", skills[e.stat]),
        el("b", m.stats[e.stat]),
        el("small", "+" + Math.min(e.gain, 100 - m.stats[e.stat])),
      );
      return option;
    }),
    button("戻る", home),
  ]);
};
let enabled = false;
$("audio").onclick = () => {
  enabled = sound(!enabled);
  $("audio").textContent = enabled ? "音 ON" : "音 OFF";
};
function begin() {
  $("home").hidden = $("overlay").hidden = true;
  $("water").hidden = $("hud").hidden = false;
  if (enabled) sound(true);
  $("target").textContent = "";
  game = race(m, seed);
  phase = "run";
  acc = 0;
  tier = 1;
  slow = 0;
  frames = elapsed = 0;
  if (!engine) {
    const canvas = $("water");
    if (
      canvas.getContext("webgl2", {
        antialias: true,
        powerPreference: "high-performance",
      })
    ) {
      try {
        engine = renderer(canvas, new URLSearchParams());
      } catch {
        canvas.replaceWith(Object.assign(el("canvas"), { id: "water" }));
      }
    }
    if (!engine) engine = software($("water"));
  }
  last = performance.now();
}
$("play").onclick = begin;
const onboardKey = "mamo-studio-onboard";
function setCamera(view) {
  cam = view;
  $("onboard").setAttribute("aria-pressed", String(cam === "pov"));
  $("cam").textContent = { chase: "追走", wide: "俯瞰", pov: "選手" }[cam];
  $("cam").setAttribute("aria-label", $("cam").textContent + "視点を切り替える");
}
function switchView(view) {
  setCamera(view);
  try {
    localStorage.setItem(onboardKey, String(view === "pov"));
  } catch {
    // Still allow switching in browsers that block persistence.
  }
}
try {
  if (localStorage.getItem(onboardKey) === "true") cam = "pov";
} catch {}
setCamera(cam);
$("onboard").onclick = () => switchView(cam === "pov" ? "chase" : "pov");
$("cam").onclick = () =>
  switchView({ chase: "pov", pov: "wide", wide: "chase" }[cam]);
$("pause").onclick = () => {
  phase = "paused";
  modal("MINATO GP", "一時停止", engine.gl ? "3D描画" : "簡易描画", [
    button(
      "再開",
      () => {
        phase = "run";
        $("overlay").hidden = true;
      },
      "primary",
    ),
    ...(career
      ? [button("出走を取り消す", () => career.leave())]
      : [button("やり直す", begin), button("ホーム", home)]),
  ]);
};
function choose() {
  $("cut").hidden = true;
  phase = "choose";
  const { stage, actions } = game.pending;
  modal(
    stage === "start" ? "START" : "TURN 01",
    scenes[stage] + "の作戦",
    stage === "start"
      ? "作戦を選び、中央の帯でタップ！"
      : actions[1] === "差し"
        ? "外を握るか、先行艇を行かせて内を差すか。"
        : "外を握るか、艇の間を狙って切り込むか。",
    actions.map((name, i) => {
      const safe = windowSize(game.pending, name) > game.pending.radius;
      const pick = button(name, () => timing(name), i === 0 ? "primary" : "");
      pick.append(el("small", safe ? "安定" : "勝負"));
      return pick;
    }),
  );
}
function timing(name) {
  if (phase !== "choose") return;
  phase = "timing";
  action = name;
  remaining = 0;
  cursor = 0;
  const track = el("div");
  track.id = "meter";
  const zone = el("div"),
    needle = el("i");
  needle.id = "needle";
  needle.style.left = "0%";
  zone.id = "zone";
  zone.style.width = windowSize(game.pending, name) * 200 + "%";
  track.append(zone, needle);
  const dial = el("div", null, "dial");
  const scale = el("div", null, "scale");
  scale.append(el("span", "早い"), el("b", "成功ゾーン"), el("span", "遅い"));
  dial.append(track, scale);
  const tap = button("ここでタップ", press, "primary");
  tap.id = "tap";
  tap.onpointerdown = (e) => {
    e.preventDefault();
    press();
  };
  modal(scenes[game.pending.stage], action, dial, [tap]);
}
function press() {
  if (phase !== "timing") return;
  const result = game.input(action, cursor);
  if (!result) return;
  const dial = $("meter").parentElement;
  phase = "verdict";
  remaining = 900;
  const feedback = result.success
    ? result.stage === "turn"
      ? result.action === "まくり"
        ? "スピードを保って外から攻める！"
        : "艇首を内に向けて、出口で加速！"
      : "加速に乗った！"
    : result.stage === "turn"
      ? result.position > 0.5
        ? "握りすぎた！ 外に膨らむ。"
        : "仕掛けが早い！ 減速して立て直す。"
      : "立て直そう。";
  // Keep the track at its original height while the player reads the result.
  modal(
    result.action,
    result.success ? "タイミング成功！" : "タイミングミス",
    dial,
    [el("div", feedback, "feedback")],
  );
  $("box").dataset.hit = String(result.success);
}
addEventListener("keydown", (e) => {
  if (phase === "timing" && e.code === "Space") {
    e.preventDefault();
    press();
  }
});
function showReview(state, choice) {
  phase = "review";
  $("home").hidden = $("overlay").hidden = true;
  $("review")?.remove();
  const demo = choice !== undefined;
  document.body.append(
    review(state, demo ? home : end, demo ? () => compare(1 - choice) : null),
  );
}
function compare(choice) {
  showReview(example(m, choice), choice);
}
$("lab").onclick = () => compare(0);
function end() {
  $("review")?.remove();
  phase = "end";
  $("hud").hidden = true;
  const { order, place } = game.result;
  if (career) {
    const boat = game.state.p;
    const status = place
      ? null
      : boat.crash
        ? "転"
        : boat.st < 0
          ? "F"
          : boat.st >= 1
            ? "L"
            : "不完";
    career.finish(place, status, boat.st);
  }
  const times = el("div", null, "finish-list");
  order.forEach((b, i) => {
    const own = b === game.state.p;
    const row = el("div", null, own ? "own" : "");
    const id = el("b", b.id, "bib");
    id.style.background = palette[b.id - 1];
    if (b.id === 1 || b.id === 5) id.style.color = "#04152c";
    const time = b.crash
      ? "転覆"
      : b.st < 0
        ? "F"
        : b.st >= 1
          ? "L"
          : b.finish
            ? b.finish.toFixed(2) + " 秒"
            : "未完走";
    row.append(
      el("strong", b.finish && b.st >= 0 && b.st < 1 ? i + 1 + "着" : "―"),
      id,
      el("span", own ? "自艇" : "号艇"),
      el("b", time),
    );
    times.append(row);
  });
  modal(
    Number.isFinite(game.state.nearest)
      ? "1マーク最接近　約" + game.state.nearest.toFixed(1) + " m"
      : "RACE RESULT",
    m.profile.name + "　" + (place ? place + "着" : "記録なし"),
    times,
    [
      ...(career
        ? [button("育成に戻る", () => career.leave(), "primary")]
        : [
            button(
              "もう一度",
              () => {
                seed = (seed % 8) + 1;
                begin();
              },
              "primary",
            ),
          ]),
      button("1マーク再生", () => showReview(game.state)),
      ...(career ? [] : [button("ホーム", home)]),
    ],
  );
}
function tick(now) {
  requestAnimationFrame(tick);
  const interval = now - last;
  if (phase === "run" && interval < (tier ? 14 : 30)) return;
  const delta = Math.max(0, Math.min(200, interval));
  last = now;
  if (document.hidden) return;
  if (phase === "timing") {
    remaining += delta;
    cursor = 1 - Math.abs(1 - ((remaining / 980) % 2));
    $("needle").style.left = cursor * 100 + "%";
  } else if (["cut", "trained", "verdict"].includes(phase)) {
    remaining -= delta;
    if (remaining <= 0) {
      if (phase === "cut") choose();
      else if (phase === "trained") home();
      else {
        phase = "run";
        $("overlay").hidden = true;
      }
    }
  } else if (phase === "run") {
    acc += delta / 1000;
    while (acc >= DT) {
      game.tick();
      acc -= DT;
      if (game.pending || game.result) {
        acc = 0;
        break;
      }
    }
    const r = game.state,
      b = r.p;
    motor(r);
    $("place").textContent = game.place;
    const speed = String(Math.round(b.v * 3.6));
    if ($("speed").textContent !== speed) {
      $("speed").textContent = speed;
      $("speed").parentElement.style.setProperty(
        "--speed",
        Math.min(+speed, 100) + "%",
      );
    }
    $("running").textContent =
      (engine.gl ? "" : "簡易 · ") +
      (b.finish
        ? "他艇待ち"
        : r.t < 0
          ? "助走 " + (-r.t).toFixed(1)
          : "1周　" + r.t.toFixed(1) + " s");
    const note =
      b.gate <= 2 && b.x > 100 && b.tactic
        ? "4号艇　" + b.tactic + (b.held ? "　進路調整" : "")
        : "";
    if ($("target").textContent !== note) $("target").textContent = note;
    const lift =
      cam === "chase" && !b.crash && b.gate <= 2 ? smooth(101, 138, b.x) : 0;
    const info = engine.draw(
      r,
      { night: false, tier, cam, menu: false, lift },
      delta / 1000,
      r.t + 6,
    );
    if (diag) qa.frames.push([interval, info.calls, info.width, info.height]);
    frames++;
    elapsed += delta;
    if (elapsed > 1200) {
      slow = (frames * 1000) / elapsed < 36 ? slow + 1 : 0;
      if (slow >= 2) tier = 0;
      frames = elapsed = 0;
    }
    if (game.result) end();
    else if (game.pending) {
      silence();
      phase = "cut";
      const list = events(m, game.pending.stage),
        e = list[Math.floor(Math.random() * list.length)];
      showShot(m, e);
      remaining = e.duration;
    }
  }
}
document.addEventListener("visibilitychange", () => {
  last = performance.now();
  if (document.hidden) silence();
});
async function boot() {
  try {
    const data = await store();
    if (data) m = manifest(data);
  } catch (err) {
    toast(storageError(err));
  }
  if (career) {
    m.profile = career.profile;
    m.stats = { ...defaults().stats, ...career.stats };
    m.traits = career.traits;
    seed = 1 + ((career.month - 1) % 8);
    home();
    document.querySelector(".intro .eyebrow").textContent =
      career.month + "月  /  MINATO GP";
    const back = $("edit");
    back.textContent = "育成に戻る";
    back.onclick = (e) => {
      e.preventDefault();
      career.leave();
    };
    const classic = $("practice");
    classic.disabled = false;
    classic.textContent = "従来版（3周）";
    classic.onclick = () => career.leave(true);
    career.ready();
  } else {
    window.onhashchange = route;
    route();
  }
  requestAnimationFrame(tick);
}
boot();
