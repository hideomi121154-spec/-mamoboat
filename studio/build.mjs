import { build } from "esbuild";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { manifest } from "./data.mjs";
await mkdir("dist", { recursive: true });
const config = manifest(JSON.parse(await readFile("manifest.json", "utf8")));
for (const group of [config.images, config.expressions]) {
  for (const [key, file] of Object.entries(group)) {
    if (!file || file.startsWith("data:")) continue;
    const mime = file.split(".").pop().replace(/^jpg$/, "jpeg");
    let data = await readFile(file).catch(() =>
      readFile("../success/" + file).catch(() => null),
    );
    group[key] = data
      ? "data:image/" + mime + ";base64," + data.toString("base64")
      : "";
  }
}
await build({
  entryPoints: ["app.js"],
  bundle: true,
  minify: true,
  outfile: "dist/game.js",
  define: { DEFAULT_PACK: JSON.stringify(config) },
});
for (const f of ["index.html", "style.css", "day.jpg", "night.jpg"])
  await copyFile(f, "dist/" + f);
await copyFile(
  new URL(
    "./LICENSE",
    import.meta.resolve("three").replace("build/three.module.js", ""),
  ),
  "dist/THREE-LICENSE.txt",
);

// Serve the career and Studio together so the race frame shares its parent's origin.
const career = await readFile("../success/index.html", "utf8");
await mkdir("dist/success", { recursive: true });
await writeFile(
  "dist/success/index.html",
  career.replace(
    "../studio/dist/index.html?career=1",
    "../index.html?career=1",
  ),
);
for (const file of new Set([
  "player-model.js",
  "race-view.js",
  ...career.match(
    /(?:[a-fA-F0-9-]{36}|motor-scenes|ren-[a-z0-9-]+)\.(?:png|webp)/g,
  ),
])) {
  await copyFile("../success/" + file, "dist/success/" + file);
}
