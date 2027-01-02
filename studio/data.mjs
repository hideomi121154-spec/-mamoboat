import "../success/player-model.js";
export const mainSkills = { start: "スタート", turn: "旋回", motor: "機力" };
export const tactics = {
  judgment: "判断力",
  pass: "差し技術",
  attack: "攻撃性",
  waves: "波乗り技術",
  calm: "冷静さ",
};
export const skills = { ...mainSkills, ...tactics };
export const scenes = {
  start: "スタート",
  turn: "第1ターン",
  training: "育成",
};
export const slots = {
  portrait: "立ち絵",
  helmet: "ヘルメット",
  raceSuit: "レース服",
  mechanic: "整備",
  smile: "笑顔",
  tired: "疲れ",
};
const check = (ok, msg) => {
  if (!ok) throw Error(msg);
};
const str = (v, n) =>
  typeof v === "string" && v.trim() && Array.from(v).length <= n;
export function player(source) {
  check(
    source &&
      (!Object.hasOwn(source, "schemaVersion") || source.schemaVersion === 1),
    "選手データのバージョン非対応",
  );
  const p = source.profile || source;
  check(
    (p.schemaVersion === 1 ||
      (source.profile && p.schemaVersion === undefined)) &&
      str(p.name, 24) &&
      str(p.id, 128),
    "選手名・ID・形式を確認してください",
  );
  const profile = globalThis.MamoPlayer.normalize(p);
  const raw = source.stats || source,
    stats = {};
  for (const k of Object.keys(skills)) {
    if (Object.hasOwn(tactics, k) && !Object.hasOwn(raw, k)) {
      stats[k] = 50;
      continue;
    }
    check(
      Number.isInteger(raw[k]) && raw[k] >= 0 && raw[k] <= 100,
      skills[k] + "は0〜100の整数です",
    );
    stats[k] = raw[k];
  }
  check(
    Array.isArray(source.traits) &&
      source.traits.length <= 50 &&
      source.traits.every((t) => str(t, 40)),
    "特殊能力の形式が不正です",
  );
  return {
    schemaVersion: 1,
    profile,
    stats,
    traits: [...new Set(source.traits)],
    verified: false,
  };
}
export function manifest(m) {
  check(
    m?.schemaVersion === 1 && str(m.characterId, 60),
    "素材データの形式が異なります",
  );
  const v = player(m);
  for (let k of ["accent", "button"])
    check(/^#[0-9a-f]{6}$/i.test(m.theme?.[k]), "テーマ色が不正です");
  const images = { ...m.images },
    expressions = { ...m.expressions },
    framing = { ...m.framing };
  for (const zoom of Object.values(framing))
    check(
      Number.isFinite(zoom) && zoom >= 1 && zoom <= 4,
      "顔の倍率が不正です",
    );
  for (const [key, url] of [
    ...Object.entries(expressions),
    ...Object.entries(images),
  ]) {
    check(
      /^[a-z][a-z0-9_-]{0,40}$/i.test(key) &&
        !["constructor", "prototype", "__proto__"].includes(key),
      "不正な画像IDです",
    );
    check(
      typeof url === "string" &&
        (!url ||
          /^[a-z0-9_-]+\.(png|webp|jpg|jpeg)$/i.test(url) ||
          /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(url)),
      "画像は同梱ファイルまたは画像データを指定してください",
    );
  }
  check(
    typeof m.theme.accent === "string" && typeof m.theme.button === "string",
    "テーマの形式が不正です",
  );
  check(
    Array.isArray(m.events) && m.events.length > 0 && m.events.length <= 60,
    "イベントは1〜60件です",
  );
  for (const e of m.events) {
    check(
      typeof e.trigger === "string" &&
        Object.hasOwn(scenes, e.trigger) &&
        str(e.line, 100) &&
        str(e.face, 48) &&
        Number.isInteger(e.duration) &&
        e.duration >= 500 &&
        e.duration <= 5000,
      "イベントのセリフ・表示時間（500〜5000ms）を確認してください",
    );
    if (e.trigger === "training")
      check(
        typeof e.stat === "string" &&
          Object.hasOwn(skills, e.stat) &&
          Number.isInteger(e.gain) &&
          e.gain >= 1 &&
          e.gain <= 20,
        "育成効果は1〜20です",
      );
  }
  return {
    ...v,
    characterId: m.characterId,
    framing,
    images,
    expressions,
    events: m.events,
    theme: m.theme,
  };
}
export function events(m, trigger) {
  const choices = m.events.filter((e) => e.trigger === trigger);
  return choices.length || trigger === "training"
    ? choices
    : [{ trigger, face: "helmet", line: "集中だ！", duration: 1000 }];
}
export function train(m, e) {
  if (e.trigger !== "training") throw Error("育成イベントではありません");
  const before = m.stats[e.stat];
  m.stats[e.stat] = Math.min(100, before + e.gain);
  return m.stats[e.stat] - before;
}
