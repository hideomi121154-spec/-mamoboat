import { build } from "esbuild";
import { copyFile, mkdir, readFile } from "node:fs/promises";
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
