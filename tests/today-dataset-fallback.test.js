const assert = require("assert");
const fs = require("fs");
const path = require("path");

for (const relative of ["app.js", "dev/app.js"]) {
  const source = fs.readFileSync(path.join(__dirname, "..", relative), "utf8");
  assert.match(source, /const current = date === C\.jstDate\(\)/);
  assert.match(source, /\["data\/today\.json", \`data\/\$\{date\}\.json\`\]/);
  assert.match(source, /dataset\.date !== date/);
  assert.match(source, /日付不一致/);
  assert.match(source, /日付ファイルへフォールバック/);
}

const rootIndex = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const devIndex = fs.readFileSync(path.join(__dirname, "..", "dev", "index.html"), "utf8");
const devSw = fs.readFileSync(path.join(__dirname, "..", "dev", "sw.js"), "utf8");

const appVersion = devIndex.match(/app\.js\?v=(\d{8}-\d+)/)?.[1];
assert.ok(appVersion, "dev app must be versioned");
assert.ok(rootIndex.includes("app.js?v=" + appVersion));
assert.ok(devSw.includes("app.js?v=" + appVersion));
assert.match(devSw, /const CACHE = "mamoboat-v\d+[^"]*-dev"/);
for (const relative of ["app.js", "dev/app.js"]) {
  const source = fs.readFileSync(path.join(__dirname, "..", relative), "utf8");
  assert.match(source, /container\.dataset\.scheduleState = state/);
  assert.match(source, /開催状況は未確認です/);
  assert.match(source, /container\.dataset\.offCount = fresh/);
}
const priority = fs.readFileSync(path.join(__dirname, "..", "dev", "venue-live-priority.js"), "utf8");
assert.match(priority, /list\.dataset\.scheduleState !== "ready"/);
assert.match(priority, /updateCoreLabels\(rail, null, null, null\)/);
assert.match(priority, /Number\(list\.dataset\.offCount\)/);

console.log("today dataset stale-cache fallback regression OK");

// Basic statistics must never interrupt startup or silently opt users in.
for (const relative of ["app.js", "dev/app.js"]) {
  const source = fs.readFileSync(path.join(__dirname, "..", relative), "utf8");
  assert.doesNotMatch(source, /window\.confirm\("基本利用統計/);
  assert.match(source, /function initializeBasicStats\(\)/);
  assert.match(source, /basicStatsChoice\(\) !== "yes" \|\| !collectorReady\(\)/);
}
for (const html of [rootIndex, devIndex]) {
  assert.doesNotMatch(html, /id="basicStatsOnboard"/);
  assert.match(html, /id="basicStatsSetting"/);
}
