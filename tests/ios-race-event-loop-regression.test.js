const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const layout = read("dev/bet-review-flow.js");
const legacyMultiAdd = read("dev/air-bet-multi-add.js");
const app = read("dev/app.js");
const styles = read("dev/styles.css");
const index = read("dev/index.html");
const compatibility = read("dev/decision-event-api-compat.js");
const growth = read("dev/growth-entry.js");
const venuePriority = read("dev/venue-live-priority.js");
const serviceWorker = read("dev/sw.js");
const shop = read("dev/mamo-shop.js");

// Presentation enhancements may react to the base renderer, but must never
// replace AIR BET actions. Repeated render events previously caused Safari
// click starvation when multiple late-loaded scripts wrapped reviewBet.
const classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
const builder = {
  children: [],
  classList,
  dataset: {},
  closest() { return { querySelector() { return null; }, insertBefore() {} }; },
  querySelector() { return null; },
};
const listeners = new Map();
const documentListeners = new Map();
const originalReviewBet = () => "canonical-review";
const document = {
  readyState: "complete",
  getElementById(id) { return id === "builder" ? builder : null; },
  querySelectorAll() { return []; },
  addEventListener(name, callback) { documentListeners.set(name, callback); },
};
const window = {
  reviewBet: originalReviewBet,
  addEventListener(name, callback) { listeners.set(name, callback); },
};

vm.runInNewContext(layout, { window, document, console });
const renderListener = listeners.get("mamo:air-bet-rendered");
assert.equal(typeof renderListener, "function");
for (let index = 0; index < 25; index += 1) renderListener();
assert.equal(window.reviewBet, originalReviewBet, "layout events must not wrap the canonical review action");
assert.equal(typeof documentListeners.get("click"), "function", "review allocation uses delegated clicks without wrapping reviewBet");

assert.doesNotMatch(layout, /window\.reviewBet\s*=/);
assert.doesNotMatch(layout, /window\.placeBet\s*=/);
assert.match(layout, /reviewStep = "allocation"/);
assert.match(layout, /dataset\.mamoReviewContinue/);
assert.match(layout, /dataset\.mamoReviewBack/);
assert.match(layout, /replaceChildren\(\.\.\.rows\)/);
assert.doesNotMatch(legacyMultiAdd, /window\.reviewBet\s*=/);
assert.doesNotMatch(legacyMultiAdd, /window\.placeBet\s*=/);
assert.match(legacyMultiAdd, /retired AIR BET compatibility shim v11/);
assert.match(legacyMultiAdd, /Object\.freeze\(\{ retired: true \}\)/);
assert.doesNotMatch(legacyMultiAdd, /addEventListener|preventDefault|stopPropagation|stopImmediatePropagation/);
for (const helper of [layout, legacyMultiAdd]) {
  assert.doesNotMatch(helper, /MutationObserver|setTimeout|setInterval|requestAnimationFrame|visualViewport|scrollIntoView|scrollTo|scrollBy/);
}
assert.match(app, /const AIR_BET_RENDERED_EVENT = "mamo:air-bet-rendered"/);
assert.match(app, /refreshBuilder\(\);\s*renderCart\(\);\s*notifyAirBetRendered\(\);/);

// Updating the selection footer must never create a growing ticket list.
const renderCartBody = app.match(/function renderCart\(\) \{([\s\S]*?)\n  \}\n\n  window\.MAMO_AIR_BET_DRAFT/)?.[1] || "";
assert(renderCartBody, "renderCart implementation must be extractable");
assert.doesNotMatch(renderCartBody, /innerHTML/);
assert.match(renderCartBody, /syncTrayUI\(\)/);
assert.doesNotMatch(renderCartBody, /createElement|insertBefore|append|replaceChildren/);
const refreshBuilderBody = app.match(/function refreshBuilder\(\) \{([\s\S]*?)\n  \}\n\n  function normalizeStake/)?.[1] || "";
assert(refreshBuilderBody);
const resetBody = app.match(/function resetSelections\(\) \{([\s\S]*?)\n  \}/)[1];
const postAddReset = app.match(/if \(result.added.length && selectionRevision === requestSelectionRevision\) \{[\s\S]*?\n      \}/)[0];
for (const kind of ["normal", "box", "form"]) {
  const nodes = new Map();
  for (let rank = 0; rank < 3; rank++) {
    for (let boat = 1; boat <= 6; boat++) {
      for (const id of [`n-${rank}-${boat}`, `f-${rank}-${boat}`, `b-${boat}`]) {
        const classes = new Set();
        nodes.set(id, { classList: { toggle(k, on) { on ? classes.add(k) : classes.delete(k); } }, classes });
      }
    }
  }
  const context = {
    C: { BET_TYPES: { trifecta: { picks: 3 } } }, betType: "trifecta",
    normal: kind === "normal" ? [1, 2, 3] : [null, null, null],
    box: new Set(kind === "box" ? [1, 2, 3] : []),
    form: kind === "form" ? [new Set([1]), new Set([5]), new Set([2, 3])] : [new Set(), new Set(), new Set()],
    selectionRevision: 1, requestSelectionRevision: 1, result: { added: [{}] },
    $: (id) => nodes.get(id), syncAddButton() {}, syncTrayUI() {}, syncSelectionReferenceOdds() {},
  };
  vm.createContext(context);
  vm.runInContext(`function resetSelections() {${resetBody}} function refreshBuilder() {${refreshBuilderBody}} refreshBuilder();`, context);
  assert([...nodes.values()].some((node) => node.classes.has("sel")));
  vm.runInContext(postAddReset, context);
  assert([...nodes.values()].every((node) => !node.classes.has("sel") && !node.classes.has("dim")), `${kind}: all picker highlights must clear after adding`);
  context.normal = [4, null, null];
  context.selectionRevision = 3;
  vm.runInContext("refreshBuilder();", context);
  vm.runInContext(postAddReset, context);
  assert(nodes.get("n-0-4").classes.has("sel"), "an in-flight add must preserve a newer selection");
}
assert.doesNotMatch(refreshBuilderBody, /renderCart\(\)/, "selection taps must not touch existing tray rows");
assert.doesNotMatch(app, /id="airBetTray"/);
assert.match(app, /class="air-bet-selection-footer"/);
assert.match(app, /id="cartCount"/);
assert.match(app, /data-add-current="normal"[\s\S]*?＋ 買い目に追加/);

// Opening 24 venues restores the live view without wrapping go() or adding timers.
const goBody = app.match(/window\.go = \(id\) => \{([\s\S]*?)\n  \};\n  function renderOnboard/)?.[1] || "";
assert(goBody, "go implementation must be extractable");
assert.match(goBody, /if \(id === "venues"\) S\.filter = "active";[\s\S]*renderCurrent\(id\);[\s\S]*dispatchEvent\(new CustomEvent\("mamo:venues-opened"\)\)/);
assert.match(venuePriority, /let liveOnly = true;/);
assert.match(venuePriority, /addEventListener\("mamo:venues-opened", \(\) => \{\s*liveOnly = true;\s*enhance\(\);/);
assert.doesNotMatch(venuePriority, /window\.go\s*=/);
assert.doesNotMatch(venuePriority, /MutationObserver|setTimeout|setInterval|requestAnimationFrame|visualViewport|scrollIntoView|scrollTo|scrollBy/);
assert.match(app, /data-add-current="box"[\s\S]*?＋ 買い目に追加/);
assert.match(app, /data-add-current="form"[\s\S]*?＋ 買い目に追加/);
assert.match(app, /function syncSelectionReferenceOdds\(\)/);
assert.match(app, /syncTrayUI\(\);\s*syncSelectionReferenceOdds\(\);/);
assert.match(app, />買い目・金額を確認する</);
assert.match(app, /\$\{added\.length\}点追加しました。続けて別の買い目を選べます。/);
assert.match(app, /はすでに追加されています。/);
const setBetTypeBody = app.match(/window\.setBetType = \(nextType\) => \{([\s\S]*?)\n  \};/)?.[1] || "";
const setModeBody = app.match(/window\.setMode = \(nextMode\) => \{([\s\S]*?)\n  \};/)?.[1] || "";
assert(setBetTypeBody && setModeBody);
assert.doesNotMatch(setBetTypeBody, /cart\s*=/);
assert.doesNotMatch(setModeBody, /cart\s*=/);

// Selection/add/review are drafts only. Wallet debit and record writes remain in placeBet.
const addCombosBody = app.match(/async function addCombos\(combos\) \{([\s\S]*?)\n  \}\n\n  window\.addNormal/)?.[1] || "";
const reviewBetBody = app.match(/window\.reviewBet = \(\) => \{([\s\S]*?)\n  \};\n\n  window\.placeBet/)?.[1] || "";
const placeBetBody = app.match(/window\.placeBet = \(\) => \{([\s\S]*?)\n  \};\n\n  function findDatasetRace/)?.[1] || "";
assert(addCombosBody && reviewBetBody && placeBetBody);
for (const draftBody of [addCombosBody, reviewBetBody]) {
  assert.doesNotMatch(draftBody, /postLedger|S\.records\.push|save\(\)/);
  assert.doesNotMatch(draftBody, /scrollIntoView|scrollTo|scrollBy|visualViewport|requestAnimationFrame/);
}
assert.doesNotMatch(addCombosBody, /openModal|reviewBet\(/);
assert.match(reviewBetBody, /openModal\(/);
assert.doesNotMatch(reviewBetBody, /resetBuilder|cart\s*=\s*\[\]/, "closing review must retain the draft tray");
assert.match(placeBetBody, /postLedger\("virtual_bet"/);
assert.match(placeBetBody, /S\.records\.push\(record\)/);
assert.match(placeBetBody, /save\(\)/);
assert.match(placeBetBody, /betModes: recordedModes/);
assert.match(placeBetBody, /mode: line\.mode \|\| mode/);
assert.match(app, /class="mamo-bet-modal-back"[^>]*onclick="closeModal\(\)"/);
assert.match(app, /class="btn teal full air-bet-confirm-button"[^>]*onclick="placeBet\(\)"/);
assert.match(app, /if \(cartIncompleteCount\(\)\) return alert\("全ての買い目にベット数を入力してください。"\)/);
assert.match(app, /confirm\.disabled = incomplete > 0 \|\| overBalance \|\| !cart\.length/);

// Amounts begin empty and remain editable per-line or in bulk only on review.
assert.match(app, /amount: null/);
assert.match(app, /ベット数を入力してください/);
assert.match(app, /id="reviewAllStakeInput"[^>]*step="100"/);
assert.match(app, /class="betline-stake-input"[^>]*step="100"/);
assert.match(app, /window\.updateReviewLineStake = \(index, value\) =>/);
assert.match(app, /window\.applyReviewAllStake = \(\) =>/);
assert.match(app, /window\.addReviewStakeToAll = \(increment\) =>/);
assert.match(app, /D\.addAllAmounts\(cart, value\)/);
assert.match(app, /data-review-stake-increment="100"[\s\S]*?>\+100B</);
assert.match(app, /data-review-stake-increment="1000"[\s\S]*?>\+1,000B</);
assert.match(app, /data-review-stake-increment="10000"[\s\S]*?>\+10,000B</);
assert.match(app, /window\.removeReviewLine = \(index\) =>/);
assert.match(app, /window\.clearReviewCart = \(\) =>/);
const removeReviewLineBody = app.match(/window\.removeReviewLine = \(index, value\) => \{([\s\S]*?)\n  \};/)?.[1] || app.match(/window\.removeReviewLine = \(index\) => \{([\s\S]*?)\n  \};/)?.[1] || "";
const clearReviewCartBody = app.match(/window\.clearReviewCart = \(\) => \{([\s\S]*?)\n  \};/)?.[1] || "";
assert(removeReviewLineBody && clearReviewCartBody);
assert.doesNotMatch(removeReviewLineBody, /closeModal/);
assert.doesNotMatch(clearReviewCartBody, /closeModal/);
assert.match(removeReviewLineBody, /showEmptyReviewReceipt\(\)/);
assert.match(clearReviewCartBody, /D\.clearAllAmounts\(cart\)/);
assert.doesNotMatch(clearReviewCartBody, /cart\s*=\s*\[\]/);
assert.doesNotMatch(clearReviewCartBody, /showEmptyReviewReceipt\(\)/);
assert.doesNotMatch(app, /買い目を選び直す/);
const setAllStakesBody = app.match(/window\.setAllStakes = \(amount\) => \{([\s\S]*?)\n  \};/)?.[1] || "";
assert.match(setAllStakesBody, /syncCartStakeUI\(\)/);
assert.doesNotMatch(setAllStakesBody, /renderCart\(\)/, "quick amounts must not rebuild tray controls");

// Modal/body scrolling and bottom navigation keep the existing iOS safeguards.
assert.match(app, /document\.documentElement\?\.classList\?\.toggle\("modal-open", true\)/);
assert.match(app, /document\.documentElement\?\.classList\?\.toggle\("modal-open", false\)/);
assert.match(app, /const isAirBetReview = Boolean\(modal\.querySelector\("\[data-air-bet-review\]"\)\)/);
assert.match(app, /modalBg\.classList\.toggle\("air-bet-review-bg", isAirBetReview\)/);
assert.match(app, /class="air-bet-review-shell" data-air-bet-review="1"/);
assert.match(app, /class="air-bet-review-tickets" aria-label="購入する買い目のスクロール一覧"/);
assert.match(styles, /html\.modal-open, body\.modal-open \{ overflow: hidden !important; overscroll-behavior: none; \}/);
assert.match(styles, /\.modal-bg\.air-bet-review-bg \{\s*touch-action: pan-y;/);
assert.match(styles, /\.modal\.air-bet-review-modal \{[\s\S]*?height: calc\(100dvh - 24px - env\(safe-area-inset-top\) - env\(safe-area-inset-bottom\)\);[\s\S]*?overflow: hidden;/);
assert.match(styles, /\.air-bet-review-shell \{[\s\S]*?height: 100%;[\s\S]*?overflow: hidden;/);
assert.match(styles, /\.air-bet-review-shell > \.air-bet-review-tickets \{[\s\S]*?overflow-y: auto;[\s\S]*?touch-action: pan-y;/);
assert.match(styles, /\.air-bet-review-tickets \.betlines \{[\s\S]*?max-height: none;[\s\S]*?overflow: visible;/);
assert.match(styles, /\.bottom-nav \{ position: fixed;/);
assert.match(styles, /\.air-bet-tray-row \.xbtn \{ min-height: 44px;/);
assert.match(styles, /\.air-bet-review-button \{ min-height: 56px;/);
assert.match(styles, /\.mamo-bet-modal-back \{ width: 100%; min-height: 46px;/);

// Racer table and official links stay available after removing action wrappers.
assert.match(app, /<details class="race-racer-details(?: race-racer-details-source)?">/);
assert.doesNotMatch(app, /<details class="race-racer-details(?: race-racer-details-source)?"\s+open/);
assert.match(app, /data-racer-class=/);
assert.match(app, /data-motor-number=/);
assert.match(app, /data-boat-part=/);
assert.match(layout, /class="mamo-racer-meta"/);
assert.match(styles, /#builder\.mamo-selection-matrix/);

for (const asset of ["app.js", "venue-live-priority.js", "growth-entry.js", "bet-review-flow.js", "air-bet-review-compact.css"]) {
  const versioned = index.split('"').find(value => value.startsWith(asset + "?v="));
  assert.ok(versioned && serviceWorker.includes('"./' + versioned + '"'), asset + " shell mismatch");
  assert.ok(serviceWorker.split('"').filter(value => value.startsWith(asset + "?v=")).every(value => value === versioned), asset + " rewrite mismatch");
}
// Every cache-busted path must point at the same release, including PWA shell.
assert.match(index, /styles\.css\?v=20260928-5/);
assert.match(index, /air-bet-draft-core\.js\?v=20260909-2[\s\S]*pilot-config\.js\?v=20260930-2[\s\S]*app\.js\?v=\d{8}-\d+/);
assert.match(compatibility, /bet-review-flow\.js\?v=20260908-2/);
assert.match(growth, /venue-live-priority\.js\?v=20261215-1/);
assert.match(serviceWorker, /mamoboat-v494-airbet-allocation-dev/);
assert.match(serviceWorker, /bet-review-flow\.js\?v=20261208-10/);
assert.match(index, /air-bet-review-compact\.css\?v=20261208-10/);
assert.match(index, /air-bet-review-delete-controls\.js\?v=20260928-1/);
assert.match(serviceWorker, /const CACHE = "mamoboat-v\d+[^"]+-dev"/);
assert.match(serviceWorker, /air-bet-review-compact\.css\?v=20261208-10/);
assert.match(serviceWorker, /air-bet-review-delete-controls\.js\?v=20260928-1/);
assert.match(serviceWorker, /styles\.css\?v=20260928-5/);
assert.match(serviceWorker, /app\.js\?v=\d{8}-\d+/);
assert.match(serviceWorker, /venue-live-priority\.js\?v=20261215-1/);
assert.match(serviceWorker, /air-bet-draft-core\.js\?v=20260909-2/);
assert.match(serviceWorker, /air-bet-selection-fixed\.css\?v=20260928-5/);
assert.match(serviceWorker, /race-airbet-compact\.js\?v=20260928-1/);
assert.doesNotMatch(serviceWorker, /air-bet-multi-add|air-bet-selection-reset|mamo-air-bet-review-cleanup/);

// SHOP remains native-only; the abandoned horizontal-navigation layer stays out.
assert.match(compatibility, /mamo-shop\.js\?v=20260830-2/);
assert.match(compatibility, /mamo-shop-record-benefits\.js\?v=20260830-1/);
assert.doesNotMatch(compatibility, /bottom-nav-horizontal\.js/);
assert.match(shop, /overflow-x:auto!important/);
assert.doesNotMatch(shop, /touchstart|touchmove|preventDefault/);

console.log("iOS AIR BET event-loop regression checks passed");
