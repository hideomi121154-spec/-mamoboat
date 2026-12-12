import { build } from "esbuild";
import { mkdir, copyFile } from "node:fs/promises";
await mkdir("dist", { recursive: true });
await build({
  entryPoints: ["main.js"],
  outfile: "dist/game.js",
  bundle: true,
  minify: true,
});
for (let file of ["index.html", "game.css", "day.jpg", "night.jpg"])
  await copyFile(file, "dist/" + file);
await copyFile(
  new URL(
    "./LICENSE",
    import.meta.resolve("three").replace("build/three.module.js", ""),
  ),
  "dist/THREE-LICENSE.txt",
);
