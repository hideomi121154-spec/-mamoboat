const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "master-room.html"), "utf8");
const js = fs.readFileSync(path.join(root, "master-room.js"), "utf8");
const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const userIndex = fs.readFileSync(path.join(root, "dev", "index.html"), "utf8");

assert.match(html, /MAMO BOAT MASTER ROOM/);
assert.match(html, /noindex,nofollow,noarchive/);
assert.match(html, /OWNER ONLY/);
assert.match(js, /master-room-stats/);
assert.match(js, /sessionStorage\.setItem\(KEY_SESSION/);
assert.match(js, /x-master-key/);
assert.doesNotMatch(js, /localStorage\.setItem/);
assert.doesNotMatch(js, /SUPABASE_SERVICE_ROLE_KEY|service_role/i);
assert.doesNotMatch(js, /07c8f3dd09608b0a60750bd8cbaaf9dafcf056000dad9faf905cd981c78dde50/);
assert.doesNotMatch(index, /master-room\.html/);
assert.match(html, /MAMO編集部（管理用）/);
assert.match(html, /USER HIDDEN \/ OWNER ONLY/);
assert.match(js, /function renderEditorialLab\(data\)/);
assert.match(userIndex, /id="editorialRaceResultAnalysis"/);
assert.match(userIndex, /id="nav-analysis"/);
assert.doesNotMatch(userIndex, /新聞の発行設定/);
assert.doesNotMatch(userIndex, /mamoValueEditorialSlot/);

assert.match(js, /kpiCard\("プレイヤーID"/);
assert.doesNotMatch(js, /未分類 \$\{fmt\(o\.unclassifiedDevices\)/);
assert.match(html, /プレイヤー別サマリー/);
assert.doesNotMatch(html, /未分類端末/);

assert.match(js, /data\.basicStats/);
assert.match(js, /b\.active30d/);
for (const prefix of ["", "dev/"]) {
  const app = fs.readFileSync(path.join(root, prefix + "app.js"), "utf8");
  const page = fs.readFileSync(path.join(root, prefix + "index.html"), "utf8");
  assert.match(app, /basicStatsChoice\(\) !== "yes"/);
  assert.match(app, /basic_player_events/);
  assert.match(app, /participant_id:event\.participant_id, event_name:event\.event_name/);
  assert.match(app, /if \(!S\.pilot\.consent\)/);
  assert.match(page, /id="basicStatsOnboard" type="checkbox"/);
  assert.match(page, /id="basicStatsSetting"/);
}
console.log("MASTER ROOM security and basic statistics smoke test OK");
