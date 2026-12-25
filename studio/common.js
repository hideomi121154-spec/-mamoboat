import { manifest } from "./data.mjs";
export const $ = (id) => document.getElementById(id);
export function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
export function button(label, fn, cls) {
  const b = el("button", label, cls);
  b.onclick = fn;
  return b;
}
export function theme(m) {
  let root = document.documentElement.style;
  for (const k of ["accent", "button"]) root.setProperty("--" + k, m.theme[k]);
  const [r, g, b] = m.theme.button
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
  root.setProperty(
    "--ink",
    r * 0.299 + g * 0.587 + b * 0.114 > 142 ? "#041931" : "#fff",
  );
}
const fallback =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" fill="#18437c"/><path fill="#1ebaff" d="M0 240Q120 85 240 240"/><rect x="42" y="30" width="156" height="164" rx="70" fill="white"/><path fill="#091d39" d="M48 91Q120 73 192 91L178 140H62Z"/><path fill="#62ffee" d="M63 96H150L80 115Z"/></svg>',
  );
export function picture(m, key, zoom = false) {
  const im = el("img");
  const src = m.images[key] || m.expressions[key];
  im.alt = m.profile.name;
  im.onerror = () => {
    im.onerror = null;
    im.removeAttribute("style");
    im.className = "";
    im.src = fallback;
  };
  im.src = typeof src === "string" && src ? src : fallback;
  if (zoom && m.framing[key] > 1 && src) {
    im.className = "zoom";
    im.style.transform = "scale(" + m.framing[key] + ")";
  }
  return im;
}
export function shot(m, e) {
  const panel = el("div", null, "shot" + (e.line.length > 22 ? " long" : ""));
  const face = el("div", null, "face"),
    body = el("article");
  face.append(picture(m, e.face, true));
  body.append(el("b", m.profile.name), el("strong", e.line));
  panel.append(face, body);
  return panel;
}
export function showShot(m, e) {
  $("cut").replaceChildren(shot(m, e));
  $("cut").hidden = false;
}
export const defaults = () => manifest(structuredClone(DEFAULT_PACK));
// Upgrade only the old bundled themes on read. Manual imports keep their colors.
export function restorePalette(pack, theme) {
  if (!pack || pack.paletteVersion || pack.characterId !== "ren") return pack;
  const pair = [pack.theme?.accent, pack.theme?.button].join("/").toLowerCase();
  if (!["#5cf9f0/#e0ff42", "#51e9ff/#ffcf43"].includes(pair)) return pack;
  return { ...pack, theme: { ...theme } };
}
export function store(value) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("mamo-studio-v01", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("packs");
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error("他のタブを閉じてください"));
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction("packs", value ? "readwrite" : "readonly"),
          items = tx.objectStore("packs");
        const op = value
          ? items.put({ ...value, paletteVersion: 1 }, "current")
          : items.get("current");
        tx.oncomplete = () =>
          resolve(
            value ? op.result : restorePalette(op.result, DEFAULT_PACK.theme),
          );
        tx.onabort = () => reject(tx.error || Error("保存に失敗しました"));
      } catch (e) {
        reject(e);
      } finally {
        db.close();
      }
    };
  });
}
export function storageError(err) {
  return err.name === "QuotaExceededError"
    ? "容量不足。画像を減らして再保存してください。"
    : "端末の保存領域を利用できません。JSONで保管してください。";
}
