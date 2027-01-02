import {
  mainSkills,
  tactics,
  skills,
  scenes,
  slots,
  manifest,
  player,
} from "./data.mjs";
import {
  $,
  el,
  button,
  picture,
  shot,
  showShot,
  theme,
  defaults,
  store,
  storageError,
} from "./common.js";
export async function resize(file) {
  if (!file || file.size > 24 * 1024 * 1024)
    throw Error("24MB以内の画像を選んでください");
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const scale = Math.min(
      1,
      1024 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const src = c.toDataURL("image/webp", 0.84);
    if (!src.startsWith("data:image/")) throw Error("画像を変換できません");
    return {
      src,
      size:
        c.width +
        " × " +
        c.height +
        "　" +
        Math.round((src.length * 0.75) / 1024) +
        " KB",
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
function download(url, name) {
  const a = el("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
}
function json(name, value) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value)], { type: "application/json" }),
  );
  download(url, name + ".json");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export function editor(source, onSave, onExit) {
  let m = structuredClone(source),
    tab = 0,
    key = "portrait",
    idx = 0,
    dirty = false,
    busy = false,
    closed = false;
  const fields = $("fields"),
    preview = $("preview"),
    say = (s) => ($("saved").textContent = s);
  const event = () => m.events[idx];
  function draw() {
    theme(m);
    preview.replaceChildren(
      ...(tab === 1
        ? [shot(m, event())]
        : [picture(m, tab === 0 ? key : "portrait")]),
    );
  }
  function changed() {
    dirty = true;
    say("未保存");
    draw();
  }
  function control(label, node) {
    const l = el("label", label);
    l.append(node);
    return l;
  }
  function field(label, value, fn, type = "text") {
    const a = el("input");
    a.type = type;
    a.value = value;
    a.oninput = () => {
      fn(type === "number" ? a.valueAsNumber : a.value);
      changed();
    };
    return control(label, a);
  }
  function select(label, map, value, fn) {
    const a = el("select");
    for (const [id, title] of Object.entries(map)) a.add(new Option(title, id));
    a.value = value;
    a.onchange = () => {
      fn(a.value);
      render();
    };
    return control(label, a);
  }
  function row(...nodes) {
    const r = el("div", null, "row");
    r.append(...nodes);
    return r;
  }
  function task(fn) {
    return async (...args) => {
      if (busy || closed) return;
      busy = true;
      fields.inert = true;
      $("save").disabled = true;
      $("tabs").inert = true;
      try {
        await fn(...args);
      } catch (err) {
        say("失敗　" + err.message);
      } finally {
        busy = false;
        fields.inert = false;
        $("save").disabled = false;
        $("tabs").inert = false;
      }
    };
  }
  function upload(text, accept, handler, drop = false) {
    const label = el("label", text, "file"),
      input = el("input");
    input.type = "file";
    input.accept = accept;
    label.append(input);
    const go = task(handler);
    input.onchange = () => {
      if (input.files[0]) go(input.files[0]);
      input.value = "";
    };
    if (drop) {
      label.id = "drop";
      label.ondragover = (e) => e.preventDefault();
      label.ondrop = (e) => {
        e.preventDefault();
        go(e.dataTransfer.files[0]);
      };
    }
    return label;
  }
  function render() {
    const names = { ...slots };
    for (const k of Object.keys(m.expressions))
      if (!Object.hasOwn(names, k)) names[k] = k;
    $("tabs").replaceChildren(
      ...["画像", "演出", "選手", "入出力"].map((n, i) =>
        button(
          n,
          () => {
            tab = i;
            fields.parentNode.scrollTop = 0;
            render();
          },
          i === tab ? "chosen" : "",
        ),
      ),
    );
    fields.replaceChildren();
    draw();
    const add = (...items) => fields.append(...items);
    if (tab === 0) {
      const group = ["portrait", "helmet", "raceSuit", "mechanic"].includes(key)
        ? m.images
        : m.expressions;
      add(
        select("差し替える素材", names, key, (v) => (key = v)),
        upload(
          "写真を選択・ドロップ",
          "image/*",
          async (file) => {
            say("軽量化中…");
            const { src, size } = await resize(file);
            group[key] = src;
            m.framing[key] = 1;
            changed();
            render();
            say("未保存　" + size);
          },
          true,
        ),
        el("p", "縦横比と透明度を保って長辺を最大1024pxにします。"),
        field(
          "カットインの上部拡大率（1〜4）",
          m.framing[key] || 1,
          (v) => (m.framing[key] = v),
          "number",
        ),
        row(
          button("画像を書き出す", () => {
            const url = group[key];
            if (!url?.startsWith("data:")) return say("画像未登録");
            download(url, key + "." + url.split(";")[0].split("/")[1]);
          }),
          button("登録解除", () => {
            group[key] = "";
            changed();
          }),
        ),
        row(
          ...["accent", "button"].map((k, i) =>
            field(
              i ? "決定ボタン" : "アクセント",
              m.theme[k],
              (v) => (m.theme[k] = v),
              "color",
            ),
          ),
        ),
      );
    } else if (tab === 1) {
      const e = event();
      add(
        select(
          "イベント",
          m.events.map(
            (v, i) =>
              i + 1 + "　" + scenes[v.trigger] + "　" + v.line.slice(0, 13),
          ),
          idx,
          (v) => (idx = +v),
        ),
        row(
          select("発火場面", scenes, e.trigger, (v) => {
            e.trigger = v;
            e.stat ??= "start";
            e.gain ??= 3;
            changed();
          }),
          select("表情・衣装", names, e.face, (v) => {
            e.face = v;
            changed();
          }),
        ),
        field("セリフ（100文字以内）", e.line, (v) => {
          e.line = v;
          fields.querySelector("select").selectedOptions[0].textContent =
            idx + 1 + "　" + scenes[e.trigger] + "　" + e.line.slice(0, 13);
        }),
        field(
          "表示時間（500〜5000 ms）",
          e.duration,
          (v) => (e.duration = v),
          "number",
        ),
      );
      if (e.trigger === "training")
        add(
          row(
            select("成長する能力", skills, e.stat, (v) => {
              e.stat = v;
              changed();
            }),
            field("上昇値（1〜20）", e.gain, (v) => (e.gain = v), "number"),
          ),
        );
      add(
        row(
          button("複製して追加", () => {
            if (m.events.length >= 60) return say("最大60件");
            idx = m.events.push({ ...e }) - 1;
            changed();
            render();
          }),
          button("削除", () => {
            if (m.events.length === 1) return say("最低1件必要です");
            m.events.splice(idx, 1);
            idx = 0;
            changed();
            render();
          }),
        ),
        el("p", "同じレース場面に複数登録すると、毎回1件を抽選します。"),
      );
    } else if (tab === 2) {
      add(
        field("表示名", m.profile.name, (v) => (m.profile.name = v)),
        field("キャラID", m.characterId, (v) => {
          m.characterId = v;
          m.profile.appearance.characterId = v;
        }),
        field("選手ID", m.profile.id, (v) => (m.profile.id = v)),
        row(
          ...Object.entries(mainSkills).map(([k, n]) =>
            field(n, m.stats[k], (v) => (m.stats[k] = v), "number"),
          ),
        ),
        ...[0, 3].map((i) =>
          row(
            ...Object.entries(tactics)
              .slice(i, i + 3)
              .map(([k, n]) =>
                field(n, m.stats[k], (v) => (m.stats[k] = v), "number"),
              ),
          ),
        ),
        field(
          "特殊能力（読点で区切る）",
          m.traits.join("、"),
          (v) =>
            (m.traits = v
              .split(/[、,]/)
              .map((s) => s.trim())
              .filter(Boolean)),
        ),
        el(
          "p",
          "能力値は0〜100。鋭いスタート・勝負強さは発進、精密旋回・冷静な判断は旋回の成功幅を広げます。整備の極意は機力に加算。判断力と冷静さは混戦、攻撃性は外攻め、差し技術は切り込み、波乗り技術は引き波に影響。全速まくり・電光石火の差し・インの絶対王者・荒水面巧者・一瞬の隙・展開読みも使用可能。",
        ),
      );
    } else {
      add(
        el(
          "p",
          "この端末・ブラウザだけに保存します。削除や機種変更に備えて素材一式を保管してください。ゲームに同梱するには書き出したJSONをGitに登録します。",
        ),
        button(
          "素材一式を書き出す（画像入りJSON）",
          task(() => json("manifest", manifest(m))),
        ),
        button(
          "選手だけを書き出す",
          task(() => json("player", player(m))),
        ),
        upload(
          "素材・選手・育成セーブを読み込む",
          ".json,application/json",
          async (f) => {
            if (f.size > 30 * 1024 * 1024)
              throw Error("30MB以内のJSONを指定してください");
            let obj = JSON.parse(await f.text());
            if (obj.events) m = manifest(obj);
            else {
              if (!obj.profile && obj.schemaVersion === 1 && !obj.stats)
                obj = { profile: obj, stats: m.stats, traits: m.traits };
              const imported = player(obj);
              m = manifest({
                ...m,
                ...imported,
                characterId:
                  imported.profile.appearance.characterId || m.characterId,
              });
            }
            idx = 0;
            key = "portrait";
            changed();
            render();
            say("読込済み・未保存　" + m.profile.name);
          },
        ),
        button("初期素材を読み直す", () => {
          m = defaults();
          idx = 0;
          key = "portrait";
          changed();
          render();
        }),
      );
    }
  }
  $("previewBtn").onclick = task(() => {
    manifest(m);
    const e = tab === 0 ? { ...event(), face: key } : event();
    showShot(m, e);
    setTimeout(() => ($("cut").hidden = true), e.duration);
  });
  $("save").onclick = task(async () => {
    const next = manifest(m);
    if (JSON.stringify(next).length > 29000000)
      throw Error("素材の容量超過です。画像を減らしてください");
    try {
      await store(next);
    } catch (err) {
      throw Error(storageError(err));
    }
    onSave(next);
    dirty = false;
    say("この端末に保存しました");
  });
  $("exit").onclick = () => {
    if (!busy) onExit();
  };
  say("開発用・端末内のみ");
  render();
  return () => {
    if (busy || (dirty && !confirm("未保存の変更を破棄しますか？")))
      return false;
    closed = true;
    return true;
  };
}
