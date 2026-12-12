import {
  create,
  step,
  ranking,
  valid,
  DT,
  clamp,
  L,
  wrap,
  LAP,
} from "./sim.mjs";
import { renderer } from "./render.js";
const $ = (id) => document.getElementById(id),
  params = new URLSearchParams(location.search);
const qa = params.has("qa");
import { software } from "./software.js";
let engine;
const stage = $("stage");
if (
  stage.getContext("webgl2", {
    antialias: true,
    powerPreference: "high-performance",
  })
) {
  engine = renderer(stage, params);
} else {
  engine = software(stage);
  document.querySelector(".sub").textContent = "6艇・手動操縦　/　簡易描画";
}
const gl = engine.gl?.getContext(),
  ext = gl?.getExtension("EXT_disjoint_timer_query_webgl2");
const timers = [],
  gpu = [];
let phase = "lobby",
  seed = 31,
  laps = 1,
  r = create(laps, seed),
  quality = 0,
  stats = false,
  audio = true,
  est = 0,
  acc = 0,
  last = 0,
  slow = 0,
  fast = 0;
const levels = ["自動", "軽量", "標準", "高画質"],
  cams = ["chase", "pov", "wide"],
  labels = ["追走", "選手目線", "俯瞰"];
const opts = { night: params.has("night"), tier: 1, cam: "chase", menu: true };
let keys = new Set(),
  held = new Map(),
  axis = 0,
  lastPress = 0,
  latencies = [];
if (qa) {
  quality = params.has("low") ? 1 : params.has("high") ? 3 : 2;
  opts.tier = quality - 1;
  window.tim = [];
  window.gpuStats = { gpu, latencies };
  window.qa = {
    get race() {
      return r;
    },
    get phase() {
      return phase;
    },
    opts,
  };
}
let ac, vol, osc, wind;
function startAudio() {
  if (!audio || ac) return;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    vol = ac.createGain();
    vol.gain.value = 0;
    vol.connect(ac.destination);
    const low = ac.createBiquadFilter();
    low.frequency.value = 330;
    low.connect(vol);
    osc = [1, 1.016, 2.01].map(() => {
      let o = ac.createOscillator();
      o.type = "sawtooth";
      o.connect(low);
      o.start();
      return o;
    });
    let buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate),
      a = buf.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    let src = ac.createBufferSource();
    wind = ac.createGain();
    src.buffer = buf;
    src.loop = true;
    src.connect(wind);
    wind.connect(vol);
    src.start();
  } catch {
    audio = false;
  }
}
function motor() {
  if (!vol) return;
  let p = r.p,
    t = ac.currentTime;
  vol.gain.setTargetAtTime(
    audio && phase === "run" && !p.crash ? 0.054 : 0,
    t,
    0.07,
  );
  osc.forEach((o, j) =>
    o.frequency.setTargetAtTime(
      (34 + p.v * 3 + p.gas * 13 + Math.sin(r.t * 22) * 1.45) *
        [1, 1.016, 2.01][j],
      t,
      0.043,
    ),
  );
  wind.gain.setTargetAtTime(
    p.v * 0.012 + Math.abs(p.r) * 0.18 + p.hit,
    t,
    0.045,
  );
}
function release() {
  held.clear();
  keys.clear();
  axis = 0;
  $("thumb").style.left = "50%";
  for (let id of ["go", "slow"]) $(id).classList.remove("on");
}
function screen(next) {
  phase = next;
  frames = windowMs = 0;
  release();
  last = performance.now();
  acc = 0;
  opts.menu = ["lobby", "help"].includes(next);
  $("lobby").hidden = next !== "lobby";
  $("hud").hidden = !["run", "ready"].includes(next);
  $("overlay").hidden = ["lobby", "run", "ready"].includes(next);
  $("resume").hidden = next === "end";
  $("home").hidden = next === "help";
  $("retry").hidden = next === "help";
  $("resume").textContent = next === "help" ? "閉じる" : "再開";
  $("config").hidden = next === "end";
  motor();
  refresh();
}
function refresh() {
  $("light").textContent = opts.night ? "ナイター" : "昼間";
  $("laps").textContent = laps + " 周";
  $("quality").textContent = levels[quality];
  $("mode").textContent = levels[quality];
  $("stats").textContent = stats ? "計測 ON" : "計測 OFF";
  $("audio").textContent = audio ? "音 ON" : "音 OFF";
  $("cam").textContent = labels[cams.indexOf(opts.cam)];
  $("meter").hidden = !stats || phase !== "run";
}
function toggle() {
  quality = (quality + 1) % 4;
  opts.tier = quality ? quality - 1 : 1;
  fast = slow = 0;
  refresh();
}
$("mode").onclick = $("quality").onclick = toggle;
$("stats").onclick = () => {
  stats = !stats;
  refresh();
};
$("audio").onclick = () => {
  audio = !audio;
  startAudio();
  refresh();
};
$("light").onclick = () => {
  opts.night = !opts.night;
  refresh();
};
$("laps").onclick = () => {
  laps = 4 - laps;
  refresh();
};
$("help").onclick = () => {
  $("title").textContent = "4号艇を操縦しよう";
  $("message").textContent =
    "右の「全開」を押すと助走開始。0秒から1秒未満にスタートラインを通過。左のパッドを左右に滑らせて操舵します。\n赤白のマークを左に見て、外側から左旋回。大きく膨らむときは全開を離して減速。1周では水色の点線が目安。艇首が出口を向く少し前に舵を戻します。\nキーボード　W / S 加減速　A / D 操舵　C 視点";
  screen("help");
};
function begin() {
  startAudio();
  ac?.resume();
  r = create(laps, ++seed);
  screen("ready");
}
$("start").onclick = $("retry").onclick = begin;
$("home").onclick = () => {
  r = create(laps);
  screen("lobby");
};
let previous;
function pause() {
  if (!["ready", "run"].includes(phase)) return;
  previous = phase;
  $("title").textContent = "一時停止";
  $("message").textContent =
    "4号艇　・　" +
    laps +
    "周　・　" +
    (opts.night ? "ナイター" : "昼間") +
    "　／　" +
    labels[cams.indexOf(opts.cam)];
  screen("pause");
}
$("pause").onclick = pause;
$("resume").onclick = () => {
  screen(phase === "help" ? "lobby" : previous);
  ac?.resume();
};
$("cam").onclick = () => {
  opts.cam = cams[(cams.indexOf(opts.cam) + 1) % 3];
  refresh();
};
function launch() {
  if (phase === "ready") {
    phase = "run";
    last = performance.now();
    refresh();
    ac?.resume();
  }
}
function steer(e) {
  let rect = $("helm").getBoundingClientRect();
  axis = clamp(
    (e.clientX - rect.left - rect.width / 2) / (rect.width * 0.35),
    -1,
    1,
  );
  if (Math.abs(axis) < 0.055) axis = 0;
}
for (let id of ["helm", "go", "slow"]) {
  let el = $(id);
  el.onpointerdown = (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    held.set(e.pointerId, id);
    lastPress = performance.now();
    if (id === "helm") steer(e);
    else el.classList.add("on");
    if (id === "go") launch();
  };
  el.onpointermove = (e) => {
    if (id === "helm" && held.has(e.pointerId)) steer(e);
  };
  el.onpointerup =
    el.onlostpointercapture =
    el.onpointercancel =
      (e) => {
        if (!held.delete(e.pointerId)) return;
        if (id === "helm") axis = 0;
        else if (![...held.values()].includes(id)) el.classList.remove("on");
      };
}
window.onkeydown = (e) => {
  if (e.repeat) return;
  if (e.code === "Escape") {
    if (phase === "pause") $("resume").click();
    else pause();
    return;
  }
  if (phase === "lobby" && e.code === "Enter") {
    begin();
    return;
  }
  if (!["ready", "run"].includes(phase)) return;
  if (e.code === "KeyC") $("cam").click();
  keys.add(e.code);
  if (["ArrowUp", "KeyW"].includes(e.code)) launch();
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = pause;
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
$("stage").onwebglcontextlost = (e) => {
  e.preventDefault();
  pause();
  $("title").textContent = "描画を中断しました";
  $("message").textContent = "復帰後に再開してください。";
};
function controls() {
  let touches = [...held.values()];
  let steer =
    axis ||
    Number(keys.has("KeyD") || keys.has("ArrowRight")) -
      Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  let brake =
    touches.includes("slow") || keys.has("KeyS") || keys.has("ArrowDown");
  let full = touches.includes("go") || keys.has("KeyW") || keys.has("ArrowUp");
  $("thumb").style.left = 50 + steer * 34 + "%";
  return { steer, gas: brake ? 0 : full ? 1 : 0.3 };
}
function finish() {
  const p = r.p;
  let place =
    ranking(r)
      .filter((b) => valid(b))
      .indexOf(p) + 1;
  $("title").textContent = p.crash
    ? "転覆 ・ リタイア"
    : !valid(p)
      ? "記録対象外"
      : place + " 位　" + p.finish.toFixed(2) + " 秒";
  $("message").textContent = p.crash
    ? "接触時の衝撃でバランスを失いました。"
    : "スタート　" +
      (p.st < 0 ? "F　" : p.st >= 1 ? "L　" : "") +
      p.st.toFixed(3) +
      " 秒\n" +
      ranking(r)
        .map(
          (b) =>
            b.id +
            " 号艇　" +
            (b.crash
              ? "転覆"
              : !valid(b)
                ? b.st < 0
                  ? "F"
                  : "L"
                : b.finish
                  ? b.finish.toFixed(2) + " 秒"
                  : "走行中") +
            (b === p ? "　自艇" : ""),
        )
        .join("\n");
  screen("end");
}
let map = $("map").getContext("2d");
function hud() {
  const b = r.p,
    g = b.gate % 4;
  $("rank").textContent = b.st === null ? "–" : ranking(r).indexOf(b) + 1;
  $("lap").textContent =
    1 + Math.max(0, Math.floor((b.gate - 1) / 4)) + "/" + laps;
  $("km").textContent = Math.round(b.v * 3.6);
  $("bar").style.width = b.gas * 100 + "%";
  $("time").textContent = (r.t < 0 ? "−" : "") + Math.abs(r.t).toFixed(2);
  let status = "";
  if (phase === "ready")
    status =
      laps === 1
        ? "右の「全開」を長押しで助走開始"
        : "全開をタップ → 残り5秒で長押し";
  else if (laps === 3 && r.t < -5) status = "一度離す　残り5秒で全開";
  else if (laps === 3 && r.t < -4.35) status = "全開！";
  else if (b.crash) status = "転　覆";
  else if (b.gate === 0)
    status =
      (r.t < 0
        ? "START  " + r.t.toFixed(2)
        : r.t < 1
          ? "スタート！"
          : "出遅れ") +
      "　" +
      Math.max(0, Math.round(-b.x)) +
      " m";
  else if (r.t - b.st < 2.1)
    status =
      (valid(b) ? "ST　" : b.st < 0 ? "フライング　" : "出遅れ　") +
      b.st.toFixed(2);
  else if (g === 1 || g === 3) {
    let d = L - (g === 1 ? b.x : -b.x),
      inside = (g === 1 ? b.z : -b.z) < 0;
    status = inside
      ? "マーク未通過 ・ 外側へ"
      : d < 13
        ? "◀　左旋回"
        : d < 54
          ? "旋回まで " + Math.round(d - 13) + " m"
          : "";
  } else if (b.x * (g === 2 ? 1 : -1) > L - 17) {
    let err = wrap((g === 2 ? -Math.PI : 0) - b.yaw);
    status =
      Math.abs(err) < 0.24
        ? "舵を戻して全開"
        : err < 0
          ? "◀　あと " + Math.round(-err * 57.3) + "°"
          : "右へ補正　▶";
  }
  if (b.gate && !b.crash && Math.abs(b.x) < L - 24) {
    const target = g === 1 || g === 0 ? 0 : Math.PI;
    const heading = wrap(target - b.yaw);
    if (Math.abs(heading) > 0.84)
      status = heading > 0 ? "進行方向　▶" : "◀　進行方向";
    else if (Math.abs(b.z) < 6) status = "中央のブイに注意";
  }
  if (Math.abs(b.z) > 49 && !b.crash) status = "護岸注意 ・ 減速";
  $("guide").textContent = status;
  map.clearRect(0, 0, 340, 100);
  map.strokeStyle = "#bbe2ff91";
  map.lineWidth = 3;
  map.beginPath();
  map.roundRect(34, 29, 272, 42, 21);
  map.stroke();
  map.fillStyle = "white";
  map.fillRect(169, 53, 2, 40);
  for (let i of [-1, 1]) {
    map.fillStyle = "#ff4246";
    map.fillRect(166 + i * 115, 46, 8, 8);
  }
  for (let a of [...r.boats].sort((a, b) => (a === r.p) - (b === r.p))) {
    if (a.finish) continue;
    map.beginPath();
    map.arc(170 + a.x * 0.77, 50 + a.z * 0.77, a === b ? 8 : 5, 0, 7);
    map.fillStyle = [
      "white",
      "#070911",
      "#ff3644",
      "#087bff",
      "#ffdc05",
      "#17dd64",
    ][a.id - 1];
    map.fill();
    map.strokeStyle = "#fff";
    map.lineWidth = a === b ? 3 : 1;
    map.stroke();
  }
}
function profile() {
  if (!(stats || qa) || !ext) return;
  const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
  while (
    timers.length &&
    (disjoint || gl.getQueryParameter(timers[0], gl.QUERY_RESULT_AVAILABLE))
  ) {
    let q = timers.shift();
    if (!disjoint) {
      gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      if (gpu.length > 180) gpu.shift();
    }
    gl.deleteQuery(q);
  }
  if (timers.length >= 6) return;
  let q = gl.createQuery();
  gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
  return q;
}
let frames = 0,
  windowMs = 0,
  clock = 0;
function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden || ["pause", "end", "help"].includes(phase)) return;
  let t0 = performance.now(),
    ms = now - last;
  if (phase === "lobby" && ms < 48) return;
  if (phase === "ready" && ms < 32) return;
  if (phase === "run" && opts.tier === 0 && ms < 30) return;
  last = now;
  let dt = clamp(ms * 0.001, 0, 0.2);
  clock += dt;
  if (!opts.menu) {
    let input = controls();
    if (phase === "run") {
      acc += dt;
      while (acc >= DT) {
        step(r, input);
        acc -= DT;
        if (r.p.finish || r.p.crash > 2.6) {
          finish();
          return;
        }
      }
      motor();
    }
    hud();
  }
  let q = profile(),
    m = engine.draw(r, opts, dt, clock);
  if (q) {
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    timers.push(q);
  }
  $("loading").hidden = true;
  const pin = $("pin"),
    v = m.marker,
    g = r.p.gate % 4;
  pin.hidden =
    !(g === 1 || g === 3) ||
    v.z > 1 ||
    v.z < 0 ||
    Math.abs(v.x) > 0.96 ||
    Math.abs(v.y) > 0.8;
  if (!pin.hidden) {
    pin.style.left = (v.x + 1) * 50 + "%";
    pin.style.top = (1 - v.y) * 50 + "%";
    pin.textContent = g === 1 ? "1 M" : "2 M";
  }
  if (phase !== "run") return;
  let cpu = performance.now() - t0;
  if (qa) {
    if (lastPress) {
      latencies.push(performance.now() - lastPress);
      lastPress = 0;
    }
    if (window.tim.length < 1200)
      window.tim.push([now, cpu, m.calls, m.triangles, m.width, m.height]);
  }
  frames++;
  windowMs += ms;
  if (windowMs >= 1000) {
    est = (frames * 1000) / windowMs;
    $("meter").textContent =
      est.toFixed(1) +
      " fps  " +
      m.width +
      "×" +
      m.height +
      "  " +
      m.calls +
      " calls  GPU " +
      (gpu.length ? gpu.at(-1).toFixed(1) + "ms" : "—");
    if (!quality) {
      slow = est < (opts.tier === 2 ? 46 : 39) ? slow + 1 : 0;
      fast = est > 57 ? fast + 1 : 0;
      if (slow >= 2 && opts.tier > 0) {
        opts.tier--;
        slow = fast = 0;
      }
      if (fast >= 7 && opts.tier === 1) {
        opts.tier++;
        slow = fast = 0;
      }
    }
    frames = windowMs = 0;
  }
}
refresh();
requestAnimationFrame(tick);
