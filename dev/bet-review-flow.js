/* MAMO BOAT — AIR BET review flow v10
 * One canonical review controller for iPhone Safari/PWA.
 * It never wraps selection, review, wallet, record, navigation, or placeBet.
 * The existing cart and placeBet() remain the single source of truth.
 * Review presentation is split into allocation/list -> SELF CHECK -> final confirmation.
 */
(() => {
  "use strict";
  if (window.__MAMO_BET_REVIEW_FLOW_V10__) return;
  window.__MAMO_BET_REVIEW_FLOW_V10__ = true;
  window.__MAMO_BET_REVIEW_FLOW_V9__ = true;

  const AIR_BET_RENDERED_EVENT = "mamo:air-bet-rendered";
  const STAKE_UNIT = 100;
  let allocationBudgetDraft = "";
  let reviewStep = "allocation";
  let detailOpen = false;

  const escapeHtml = (value) => String(value == null ? "" : value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

  function selfCheckAnswers(shell) {
    const panel = shell?.querySelector?.('[data-mamo-self-check="1"]');
    if (!panel) return null;
    return {
      confidence: Number(panel.dataset.confidence || 0),
      basis: String(panel.querySelector('[data-mamo-self-basis="1"]')?.value || ""),
      focusBoat: Number(panel.dataset.focusBoat || 0) || null,
      stakeFeeling: String(panel.querySelector('[data-mamo-self-stake-feeling="1"]')?.value || ""),
      realSameAmount: String(panel.dataset.realSameAmount || ""),
    };
  }

  function selfCheckComplete(value) {
    return Boolean(
      value
      && Number.isInteger(value.confidence)
      && value.confidence >= 1
      && value.confidence <= 5
      && value.basis
      && value.stakeFeeling
      && ["yes", "no"].includes(value.realSameAmount)
    );
  }

  function syncSelfCheckConfirm(shell) {
    if (!shell) return;
    const complete = selfCheckComplete(selfCheckAnswers(shell));
    const status = shell.querySelector('[data-mamo-self-status="1"]');
    if (status) {
      status.textContent = complete
        ? "SELF CHECKを記録できます。"
        : "4項目を選ぶとAIR BETを確定できます。";
    }
    const confirm = shell.querySelector('button[onclick="placeBet()"]');
    if (!confirm || reviewStep !== "final") return;
    const lines = draftLines();
    const total = lines.reduce((sum, line) => sum + lineAmount(line), 0);
    let balance = NaN;
    try {
      balance = Number(JSON.parse(localStorage.getItem("mamoboat_v40_personal") || "{}").coins);
    } catch (_) {}
    const baseBlocked = !lines.length
      || lines.some((line) => !lineAmount(line))
      || (Number.isFinite(balance) && total > balance);
    confirm.disabled = baseBlocked || !complete;
  }

  function choiceButton(label, value, datasetName, panel) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter";
    button.textContent = label;
    button.dataset[datasetName] = value;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      const selector = `[data-${datasetName.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}]`;
      panel.querySelectorAll(selector).forEach((item) => {
        const selected = item === button;
        item.classList.toggle("active", selected);
        item.setAttribute("aria-pressed", selected ? "true" : "false");
      });
      if (datasetName === "mamoSelfConfidence") panel.dataset.confidence = value;
      if (datasetName === "mamoRealSame") panel.dataset.realSameAmount = value;
      syncSelfCheckConfirm(panel.closest('.air-bet-review-shell[data-air-bet-review="1"]'));
    });
    return button;
  }

  function optionalBoatButton(boatNumber, panel) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter";
    button.textContent = `${boatNumber}号艇`;
    button.dataset.mamoSelfFocusBoat = String(boatNumber);
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      const wasSelected = panel.dataset.focusBoat === String(boatNumber);
      panel.querySelectorAll("[data-mamo-self-focus-boat]").forEach((item) => {
        item.classList.remove("active");
        item.setAttribute("aria-pressed", "false");
      });
      panel.dataset.focusBoat = wasSelected ? "" : String(boatNumber);
      if (!wasSelected) {
        button.classList.add("active");
        button.setAttribute("aria-pressed", "true");
      }
    });
    return button;
  }

  function createSelfCheckPanel() {
    const panel = document.createElement("section");
    panel.className = "mamo-self-check";
    panel.dataset.mamoSelfCheck = "1";
    panel.dataset.confidence = "";
    panel.dataset.realSameAmount = "";
    panel.dataset.focusBoat = "";
    panel.setAttribute("aria-label", "AIR BET前のSELF CHECK");

    const kicker = document.createElement("span");
    kicker.className = "kicker";
    kicker.textContent = "MAMO BOAT / 自己記録";
    const title = document.createElement("h3");
    title.textContent = "予想の前に、自分を知る。";
    const lead = document.createElement("p");
    lead.className = "muted";
    lead.textContent = "正解はありません。今の自分に一番近いものを選んでください。";

    const confidenceLabel = document.createElement("h4");
    confidenceLabel.textContent = "1. このレースへの自信は？";
    const confidence = document.createElement("div");
    confidence.className = "mamo-self-choice confidence";
    confidence.setAttribute("role", "group");
    confidence.setAttribute("aria-label", "自信度1から5");
    for (let value = 1; value <= 5; value += 1) {
      confidence.append(choiceButton(`${value}`, String(value), "mamoSelfConfidence", panel));
    }

    const basis = document.createElement("label");
    basis.className = "field";
    basis.innerHTML = '<span>2. 今回の主な根拠は？</span><select data-mamo-self-basis="1"><option value="">選んでください</option><option value="racer">選手</option><option value="motor">モーター</option><option value="exhibition">展示</option><option value="odds">オッズ</option><option value="start">スタート</option><option value="intuition">直感</option><option value="other">その他</option></select>';

    const focusLabel = document.createElement("h4");
    focusLabel.textContent = "2-A. 特に評価した艇は？（任意）";
    const focus = document.createElement("div");
    focus.className = "mamo-self-choice focus-boat";
    focus.setAttribute("role", "group");
    focus.setAttribute("aria-label", "特に評価した艇。任意回答");
    for (let boatNumber = 1; boatNumber <= 6; boatNumber += 1) {
      focus.append(optionalBoatButton(boatNumber, panel));
    }

    const stake = document.createElement("label");
    stake.className = "field";
    stake.innerHTML = '<span>3. このBET額をどう感じますか？</span><select data-mamo-self-stake-feeling="1"><option value="">選んでください</option><option value="very_low">かなり少ない</option><option value="low">少ない</option><option value="appropriate">適切</option><option value="high">多い</option><option value="very_high">かなり多い</option></select>';

    const realLabel = document.createElement("h4");
    realLabel.textContent = "4. REALでも同じ金額を賭けますか？";
    const real = document.createElement("div");
    real.className = "mamo-self-choice real";
    real.setAttribute("role", "group");
    real.setAttribute("aria-label", "REALでも同じ金額を賭けるか");
    real.append(
      choiceButton("YES", "yes", "mamoRealSame", panel),
      choiceButton("NO", "no", "mamoRealSame", panel)
    );

    const status = document.createElement("p");
    status.className = "tiny";
    status.dataset.mamoSelfStatus = "1";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.textContent = "4項目を選ぶとAIR BETを確定できます。";

    panel.append(kicker, title, lead, confidenceLabel, confidence, basis, focusLabel, focus, stake, realLabel, real, status);
    panel.querySelectorAll("select").forEach((select) => {
      select.addEventListener("change", () => syncSelfCheckConfirm(
        panel.closest('.air-bet-review-shell[data-air-bet-review="1"]')
      ));
    });
    enhanceVisualSelfCheck(panel, confidence, basis, stake, real, focus);
    return panel;
  }

  // Keep the existing review controller and canonical fields. These controls
  // only express the user's answers; they never modify an amount or a bet.
  function enhanceVisualSelfCheck(panel, confidence, basis, stake, real, focus) {
    panel.classList.add("mamo-self-visual");
    panel.dataset.stakeReference = "usual";
    panel.dataset.emotion = "";
    const make = (tag, cls, text) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text) node.textContent = text;
      return node;
    };
    const block = (label, topic) => {
      const node = make("section", "msv-block");
      node.dataset.msvTopic = topic;
      node.append(make("small", "msv-eyebrow", label));
      return node;
    };
    const sync = () => syncSelfCheckConfirm(panel.closest('.air-bet-review-shell[data-air-bet-review="1"]'));
    const confidenceNames = ["自信がない","あまり自信がない","どちらともいえない","自信がある","かなり自信がある"];
    const confidenceBlock = block("01｜自信度", "confidence");
    const confidenceTitle = confidence.previousElementSibling;
    panel.insertBefore(confidenceBlock, confidenceTitle);
    confidenceTitle.textContent = "このレースへの自信は？";
    confidenceBlock.append(confidenceTitle);
    const gauge = make("div", "msv-gauge");
    // Arc top = 16; outer stroke radius = 7.5. All painted bounds fit the viewBox.
    gauge.innerHTML = '<svg viewBox="0 0 300 124" aria-hidden="true"><path d="M60 106 A90 90 0 0 1 240 106" fill="none" stroke="#c9e7f6" stroke-width="16" stroke-linecap="round"/><path d="M60 106 A90 90 0 0 1 240 106" fill="none" stroke="#159acb" stroke-width="10" stroke-linecap="round"/><path d="M60 106 A90 90 0 0 1 240 106" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 14"/><g class="msv-needle" transform="rotate(0 150 106)"><path d="M150 106 L150 34" stroke="#245372" stroke-width="4" stroke-linecap="round"/><circle cx="150" cy="106" r="7" fill="#245372"/><circle cx="150" cy="106" r="3" fill="#eef9ff"/></g></svg>';
    const confidenceValue = make("strong","msv-value","未選択");
    const confidenceRange = make("input","msv-range");
    confidenceRange.type = "range"; confidenceRange.min = "1"; confidenceRange.max = "5"; confidenceRange.step = "1"; confidenceRange.value = "3";
    confidenceRange.setAttribute("aria-label","今回の予想への自信度");
    const updateConfidence = () => {
      const n = Number(panel.dataset.confidence);
      const valid = n >= 1 && n <= 5;
      gauge.querySelector(".msv-needle").setAttribute("transform", "rotate(" + ((valid ? n : 3) - 3) * 42 + " 150 106)");
      gauge.classList.toggle("msv-unanswered", !valid);
      confidenceValue.textContent = valid ? confidenceNames[n - 1] : "未選択";
      confidenceRange.setAttribute("aria-valuetext",valid ? confidenceNames[n-1] : "未選択");
      if(valid) confidenceRange.value = String(n);
    };
    confidence.querySelectorAll("button").forEach(b => b.addEventListener("click",updateConfidence));
    const chooseConfidence = () => confidence.querySelector('[data-mamo-self-confidence="' + confidenceRange.value + '"]')?.click();
    confidenceRange.addEventListener("input",chooseConfidence);
    confidenceRange.addEventListener("change",chooseConfidence);
    confidenceRange.addEventListener("pointerup",chooseConfidence);
    confidenceBlock.append(gauge,confidenceValue,confidenceRange,confidence);
    updateConfidence();

    const emotions = [["calm","冷静"],["joy","楽しい"],["confident","自信がある"],["impatient","焦り"],["frustrated","悔しい"],["anxious","不安"]];
    const emotionBlock = block("02｜今の気分・任意", "emotion");
    emotionBlock.append(make("h4","","今の気分は？"));
    const emotionGrid = make("div","msv-emotions");
    emotionGrid.setAttribute("role","group"); emotionGrid.setAttribute("aria-label","今の気分（任意）");
    emotions.forEach(([key,label],i) => {
      const b = make("button","msv-option msv-emotion"); b.type="button";
      b.dataset.mamoSelfEmotion=key; b.setAttribute("aria-pressed","false");
      const face = make("span","msv-face");
      face.setAttribute("aria-hidden","true");
      face.style.backgroundPosition = (i % 3) * 50 + "% " + Math.floor(i / 3) * 100 + "%";
      b.append(face,make("span","",label));
      b.addEventListener("click",()=>{
        panel.dataset.emotion=panel.dataset.emotion===key?"":key;
        emotionGrid.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.mamoSelfEmotion===panel.dataset.emotion)));
      });
      emotionGrid.append(b);
    });
    emotionBlock.append(emotionGrid);
    const skipEmotion = make("button","msv-skip","回答しない"); skipEmotion.type="button";
    skipEmotion.addEventListener("click",()=>{panel.dataset.emotion="";emotionGrid.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed","false"));});
    emotionBlock.append(skipEmotion);
    panel.insertBefore(emotionBlock,basis);

    // The old selects are kept as the canonical values and remain usable by
    // existing integrations and regression tests. Visual buttons mirror them.
    const selectCards = (wrapper, attr, items, cls) => {
      const select=wrapper.querySelector("select"); select.hidden=true; select.tabIndex=-1; select.setAttribute("aria-hidden","true");
      const grid=make("div",cls);
      grid.setAttribute("role","group"); grid.setAttribute("aria-label",wrapper.querySelector("span")?.textContent || "選択");
      items.forEach(([key,label,symbol])=>{
        const b=make("button","msv-option"); b.type="button"; b.dataset.msvValue=key; b.setAttribute("aria-pressed","false");
        if(symbol) b.append(make("span","msv-symbol",symbol));
        b.append(make("span","",label));
        b.addEventListener("click",()=>{select.value=key;select.dispatchEvent(new Event("change",{bubbles:true}));});
        grid.append(b);
      });
      const reflect=()=>grid.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.msvValue===select.value)));
      select.addEventListener("change",reflect); wrapper.append(grid); reflect();
      return {select,grid};
    };
    const basisBlock=block("03｜判断の根拠", "decision");
    panel.insertBefore(basisBlock,basis);
    basisBlock.append(basis);
    basis.querySelector("span").textContent = "今回の主な根拠は？";
    selectCards(basis,"basis",[["racer","選手","♙"],["motor","モーター","⚙"],["exhibition","展示","◇"],["odds","オッズ","▥"],["start","スタート","↗"],["intuition","直感","◎"],["other","その他","…"]],"msv-basis");
    const focusTitle=focus.previousElementSibling;
    const focusDetails=make("details","msv-focus");
    focusDetails.append(make("summary","","注目した艇を記録（任意）"),focusTitle,focus);
    focusTitle.hidden=true; basisBlock.append(focusDetails);

    const riskBlock=block("04｜金額の感覚", "amount");
    panel.insertBefore(riskBlock,stake); riskBlock.append(stake);
    stake.querySelector("span").textContent="いつもの自分と比べて、今回の金額は？";
    const stakeSelect=stake.querySelector("select");
    stakeSelect.querySelector('option[value="appropriate"]').textContent="いつも通り";
    const riskItems=[["very_low","かなり少ない"],["low","少なめ"],["appropriate","いつも通り"],["high","多め"],["very_high","かなり多い"]];
    const river=make("div","msv-river");
    river.innerHTML='<svg viewBox="0 0 320 85" aria-hidden="true"><defs><linearGradient id="msv-water-10" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#65c9ec"/><stop offset=".55" stop-color="#36a3d3"/><stop offset="1" stop-color="#197cac"/></linearGradient></defs><rect width="320" height="85" rx="5" fill="url(#msv-water-10)"/><path d="M0 22 Q40 16 80 22 T160 22 T240 22 T320 22 M0 47 Q40 41 80 47 T160 47 T240 47 T320 47 M0 68 Q40 62 80 68 T160 68 T240 68 T320 68" fill="none" stroke="#e0f7ff" opacity=".46"/><path d="M10 31 H50 M80 12 H119 M190 33 H225 M260 16 H307" stroke="#eefbff" opacity=".38" stroke-linecap="round"/><g fill="#e7f7ff"><circle cx="30" cy="68" r="2"/><circle cx="95" cy="68" r="2"/><circle cx="160" cy="68" r="2"/><circle cx="225" cy="68" r="2"/><circle cx="290" cy="68" r="2"/></g><g class="msv-boat" transform="translate(160 40)"><path d="M-26 -5 H-20 V12 H-25 Z" fill="#245372"/><path d="M-23 1 L17 1 L27 -8 L20 13 L-18 13 Z" fill="#ffffff" stroke="#b5dff5"/><path d="M-18 8 H22 L20 12 H-17 Z" fill="#176da6"/><path d="M-8 1 L-3 -10 H9 L14 1 Z" fill="#245372"/><path d="M-28 18 Q0 22 28 18" stroke="#eefaff" fill="none"/></g></svg>';
    const riskValue=make("strong","msv-value","未選択");
    const riskRange=make("input","msv-range");
    riskRange.type="range";riskRange.min="0";riskRange.max="4";riskRange.step="1";riskRange.value="2";riskRange.setAttribute("aria-label","いつもの自分と比べた今回の金額");
    stake.append(river,riskValue,riskRange);
    const risk=selectCards(stake,"stake",riskItems,"msv-amount-options");
    const updateRisk=()=>{
      const idx=riskItems.findIndex(([key])=>key===risk.select.value);
      river.querySelector(".msv-boat").setAttribute("transform","translate("+(30+(idx<0?2:idx)*65)+" 40)");
      river.classList.toggle("msv-unanswered",idx<0);
      riskValue.textContent=idx<0?"未選択":riskItems[idx][1];
      riskRange.setAttribute("aria-valuetext",riskValue.textContent);
      if(idx>=0)riskRange.value=String(idx);
    };
    const chooseRisk=()=>{risk.select.value=riskItems[Number(riskRange.value)][0];risk.select.dispatchEvent(new Event("change",{bubbles:true}));};
    riskRange.addEventListener("input",chooseRisk);riskRange.addEventListener("change",chooseRisk);riskRange.addEventListener("pointerup",chooseRisk);
    risk.select.addEventListener("change",updateRisk);updateRisk();
    riskBlock.append(make("p","msv-note","多い・少ないに正解はありません。今の感覚をそのまま。"));
    const realBlock=block("05｜現金との比較", "real");
    const realTitle=real.previousElementSibling;
    realTitle.textContent = "実際のお金でも同じ金額ですか？";
    panel.insertBefore(realBlock,realTitle);realBlock.append(realTitle,real);
    real.querySelectorAll("button").forEach(b=>{b.textContent=b.dataset.mamoRealSame==="yes"?"同じ金額":"同じではない";});
    panel.querySelector(".muted").textContent="正解はありません。今の自分に近いものを選んでください。";
    panel.addEventListener("change",sync);
  }

  function racerRows() {
    return Array.from(document.querySelectorAll("#raceView .boats .boat")).map((item) => {
      const number = Number(item.querySelector(".num")?.textContent?.trim());
      const name = String(item.querySelector(":scope > div:nth-child(2) > b")?.textContent || "").trim();
      return {
        number,
        name,
        href: String(item.getAttribute("href") || "").trim(),
        racerClass: String(item.dataset.racerClass || "").trim(),
        motorNumber: String(item.dataset.motorNumber || "").trim(),
        boatPart: String(item.dataset.boatPart || "").trim(),
      };
    }).filter((item) => Number.isFinite(item.number) && item.number >= 1 && item.number <= 6 && item.name);
  }

  function ensureRacerColumn(builder) {
    const rows = racerRows();
    const existing = builder.querySelector(":scope > .mamo-racer-list");
    if (!rows.length) {
      existing?.remove();
      builder.dataset.mamoHasRacers = "false";
      return;
    }
    const signature = rows.map((item) => [
      item.number,
      item.name,
      item.href,
      item.racerClass,
      item.motorNumber,
      item.boatPart,
    ].join(":")).join("|");
    if (existing?.dataset.signature === signature) {
      builder.dataset.mamoHasRacers = "true";
      return;
    }

    existing?.remove();
    const column = document.createElement("div");
    column.className = "mamo-racer-list";
    column.dataset.signature = signature;
    column.innerHTML = `<div class="mamo-racer-head">選手</div><div class="mamo-racer-rows">${rows.map((item) => {
      const equipment = [
        item.motorNumber ? `M${item.motorNumber}` : "",
        item.boatPart ? `B${item.boatPart}` : "",
      ].filter(Boolean).join(" / ");
      const meta = [item.racerClass, equipment].filter(Boolean).join(" · ");
      return `<div class="mamo-racer-row"><span class="mamo-lane b${item.number}">${item.number}</span><span class="mamo-racer-copy"><span class="mamo-racer-identity"><b>${escapeHtml(item.name)}</b><small class="mamo-racer-meta">${escapeHtml(meta)}</small></span>${item.href ? `<a class="mamo-official-button" href="${escapeHtml(item.href)}" target="_blank" rel="noopener noreferrer">公式情報 ↗</a>` : ""}</span></div>`;
    }).join("")}</div>`;
    builder.insertBefore(column, builder.firstChild);
    builder.dataset.mamoHasRacers = "true";
  }

  let enhancing = false;
  function enhanceBuilder() {
    if (enhancing) return;
    enhancing = true;
    try {
      const builder = document.getElementById("builder");
      if (!builder) return;
      const betdesk = builder.closest(".betdesk");
      const modeTabs = document.getElementById("modeTabs");
      const betTypeBar = betdesk?.querySelector(".bettypebar");
      if (betdesk && modeTabs && betTypeBar && modeTabs.nextElementSibling !== betTypeBar) {
        betdesk.insertBefore(modeTabs, betTypeBar);
      }

      const ranks = Array.from(builder.children || []).filter((node) =>
        node.classList?.contains("rank") && node.querySelector?.(".pick")
      );
      const pickerMode = ranks.some((rank) => rank.querySelector?.('[id^="f-"]'))
        ? "formation"
        : ranks.some((rank) => rank.querySelector?.('[id^="b-"]'))
          ? "box"
          : ranks.some((rank) => rank.querySelector?.('[id^="n-"]'))
            ? "normal"
            : "";

      builder.classList.toggle("mamo-selection-matrix", Boolean(pickerMode && ranks.length));
      ranks.forEach((rank, index) => { rank.dataset.mamoPickerRank = String(index + 1); });
      if (pickerMode && ranks.length) {
        builder.dataset.mamoPickerMode = pickerMode;
        builder.dataset.mamoPickerColumns = String(pickerMode === "box" ? 1 : ranks.length);
        ensureRacerColumn(builder);
      } else {
        delete builder.dataset.mamoPickerMode;
        delete builder.dataset.mamoPickerColumns;
        builder.querySelector(":scope > .mamo-racer-list")?.remove();
      }
      builder.querySelector("[data-add-current]")?.classList.add("mamo-add-current-draft");
      document.getElementById("reviewBetButton")?.classList.add("mamo-final-review");
    } finally {
      enhancing = false;
    }
  }

  function oddsNumber(value) {
    const match = String(value ?? "").trim().match(/^([0-9]+(?:\.[0-9]+)?)/);
    const odds = match ? Number(match[1]) : 0;
    return Number.isFinite(odds) && odds > 0 ? odds : 0;
  }

  function lineOdds(line) {
    return oddsNumber(line?.referenceOdds ?? line?.odds);
  }

  function lineAmount(line) {
    const value = Number(line?.amount ?? line?.stake);
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function combinationText(line) {
    const raw = line?.combination ?? line?.combo ?? "";
    if (Array.isArray(raw)) return raw.filter(Boolean).join(" → ");
    return String(raw).trim().replaceAll("-", " → ") || "—";
  }

  function betTypeLabel(line) {
    try {
      const core = window.MamoCore;
      const type = core?.normalizeBetType ? core.normalizeBetType(line?.betType) : line?.betType;
      return core?.BET_TYPES?.[type]?.label || "買い目";
    } catch (_) {
      return "買い目";
    }
  }

  function combinedOdds(lines) {
    if (!Array.isArray(lines) || !lines.length) return null;
    const odds = lines.map(lineOdds);
    if (odds.some((value) => !value)) return null;
    const inverseTotal = odds.reduce((sum, value) => sum + (1 / value), 0);
    return inverseTotal > 0 ? 1 / inverseTotal : null;
  }

  function equalPayoutAllocation(lines, budget, unit = STAKE_UNIT) {
    if (!Array.isArray(lines) || !lines.length) return { ok: false, code: "empty" };
    const safeUnit = Number(unit);
    const safeBudget = Number(budget);
    if (!Number.isFinite(safeUnit) || safeUnit <= 0 || !Number.isFinite(safeBudget) || safeBudget <= 0) {
      return { ok: false, code: "invalid_budget" };
    }
    if (safeBudget % safeUnit !== 0) return { ok: false, code: "invalid_unit", unit: safeUnit };
    const odds = lines.map(lineOdds);
    const missingOdds = odds.reduce((items, value, index) => {
      if (!value) items.push(index);
      return items;
    }, []);
    if (missingOdds.length) return { ok: false, code: "missing_odds", missingOdds };
    const minimumBudget = lines.length * safeUnit;
    if (safeBudget < minimumBudget) return { ok: false, code: "budget_too_small", minimumBudget };

    const totalUnits = safeBudget / safeUnit;
    const unitCounts = Array(lines.length).fill(1);
    const remainingUnits = totalUnits - lines.length;
    if (remainingUnits > 0) {
      const weights = odds.map((value) => 1 / value);
      const weightTotal = weights.reduce((sum, value) => sum + value, 0);
      const rawExtras = weights.map((weight) => remainingUnits * weight / weightTotal);
      const extraUnits = rawExtras.map((value) => Math.floor(value));
      let left = remainingUnits - extraUnits.reduce((sum, value) => sum + value, 0);
      const remainderOrder = rawExtras
        .map((value, index) => ({ index, remainder: value - extraUnits[index] }))
        .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
      for (let index = 0; index < extraUnits.length; index += 1) unitCounts[index] += extraUnits[index];
      for (let index = 0; index < remainderOrder.length && left > 0; index += 1, left -= 1) {
        unitCounts[remainderOrder[index].index] += 1;
      }
    }

    const payoutRange = (counts) => {
      const values = counts.map((count, index) => count * safeUnit * odds[index]);
      return Math.max(...values) - Math.min(...values);
    };
    for (;;) {
      const currentRange = payoutRange(unitCounts);
      let bestRange = currentRange;
      let bestMove = null;
      for (let donor = 0; donor < unitCounts.length; donor += 1) {
        if (unitCounts[donor] <= 1) continue;
        for (let receiver = 0; receiver < unitCounts.length; receiver += 1) {
          if (receiver === donor) continue;
          unitCounts[donor] -= 1;
          unitCounts[receiver] += 1;
          const candidateRange = payoutRange(unitCounts);
          unitCounts[donor] += 1;
          unitCounts[receiver] -= 1;
          if (candidateRange < bestRange - 1e-9) {
            bestRange = candidateRange;
            bestMove = [donor, receiver];
          }
        }
      }
      if (!bestMove) break;
      unitCounts[bestMove[0]] -= 1;
      unitCounts[bestMove[1]] += 1;
    }

    const amounts = unitCounts.map((count) => count * safeUnit);
    const payouts = amounts.map((amount, index) => amount * odds[index]);
    const combined = combinedOdds(lines);
    return {
      ok: true,
      budget: safeBudget,
      unit: safeUnit,
      amounts,
      payouts,
      combinedOdds: combined,
      payoutMin: Math.min(...payouts),
      payoutMax: Math.max(...payouts),
      payoutAverage: payouts.reduce((sum, value) => sum + value, 0) / payouts.length,
    };
  }

  function draftLines() {
    try {
      const lines = window.MAMO_AIR_BET_DRAFT?.snapshot?.();
      return Array.isArray(lines) ? lines : [];
    } catch (_) {
      return [];
    }
  }

  function formatB(value) {
    return `${Math.round(Number(value) || 0).toLocaleString("ja-JP")}B`;
  }

  function budgetValue() {
    const value = Number(allocationBudgetDraft || 0);
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function setBudgetDraft(value) {
    const digits = String(value == null ? "" : value).replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    allocationBudgetDraft = digits.slice(0, 8);
    return budgetValue();
  }

  function renderBudgetDisplay(panel) {
    const display = panel?.querySelector?.('[data-mamo-allocation-budget="1"]');
    if (!display) return;
    const value = budgetValue();
    display.textContent = value ? value.toLocaleString("ja-JP") : "予算を入力";
    display.classList.toggle("is-empty", !value);
    display.setAttribute("aria-label", value ? `資金配分の予算 ${value}B` : "資金配分の予算を入力");
  }

  function updateBudgetFromKey(panel, key) {
    if (!panel) return;
    if (key === "clear") allocationBudgetDraft = "";
    else if (key === "backspace") allocationBudgetDraft = allocationBudgetDraft.slice(0, -1);
    else if (/^\d$/.test(key)) setBudgetDraft(`${allocationBudgetDraft}${key}`);
    renderBudgetDisplay(panel);
    const status = panel.querySelector('[data-mamo-allocation-status="1"]');
    if (status) status.textContent = "";
  }

  function addBudget(panel, amount) {
    const add = Number(amount);
    if (!Number.isFinite(add) || add <= 0) return;
    setBudgetDraft(String(budgetValue() + add));
    renderBudgetDisplay(panel);
    const status = panel.querySelector('[data-mamo-allocation-status="1"]');
    if (status) status.textContent = "";
  }

  function createAllocationPanel(shell) {
    const panel = document.createElement("section");
    panel.className = "mamo-allocation-panel";
    panel.dataset.mamoAllocationPanel = "1";
    panel.setAttribute("aria-label", "合成オッズと資金配分");

    const head = document.createElement("div");
    head.className = "mamo-allocation-head";
    const label = document.createElement("span");
    label.textContent = "合成オッズ";
    const odds = document.createElement("strong");
    odds.dataset.mamoCombinedOdds = "1";
    odds.textContent = "—";
    head.append(label, odds);

    const budgetRow = document.createElement("div");
    budgetRow.className = "mamo-allocation-budget";
    const budgetLabel = document.createElement("span");
    budgetLabel.className = "mamo-allocation-budget-label";
    budgetLabel.textContent = "今回使う予算";
    const displayWrap = document.createElement("div");
    displayWrap.className = "mamo-allocation-budget-display-wrap";
    const display = document.createElement("button");
    display.type = "button";
    display.className = "mamo-allocation-budget-display is-empty";
    display.dataset.mamoAllocationBudget = "1";
    display.dataset.mamoBudgetToggle = "1";
    display.setAttribute("aria-expanded", "false");
    display.setAttribute("aria-controls", "mamoAllocationKeypad");
    const unit = document.createElement("b");
    unit.textContent = "B";
    displayWrap.append(display, unit);
    const apply = document.createElement("button");
    apply.type = "button";
    apply.className = "mamo-allocation-apply";
    apply.dataset.mamoAutoAllocate = "1";
    apply.textContent = "払戻を均等に自動配分";
    budgetRow.append(budgetLabel, displayWrap, apply);

    const keypad = document.createElement("div");
    keypad.className = "mamo-allocation-keypad";
    keypad.id = "mamoAllocationKeypad";
    keypad.dataset.mamoAllocationKeypad = "1";
    keypad.hidden = true;
    keypad.setAttribute("aria-label", "予算入力テンキー");
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "backspace"].forEach((key) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.mamoBudgetKey = key;
      button.textContent = key === "clear" ? "C" : key === "backspace" ? "⌫" : key;
      button.setAttribute("aria-label", key === "clear" ? "予算を全消去" : key === "backspace" ? "予算を1桁削除" : `${key}を入力`);
      keypad.append(button);
    });

    const quick = document.createElement("div");
    quick.className = "mamo-allocation-quick";
    [1000, 5000, 10000].forEach((amount) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.mamoBudgetAdd = String(amount);
      button.textContent = `+${amount.toLocaleString("ja-JP")}B`;
      quick.append(button);
    });
    const close = document.createElement("button");
    close.type = "button";
    close.className = "mamo-allocation-keypad-close";
    close.dataset.mamoBudgetClose = "1";
    close.textContent = "入力を閉じる";
    keypad.append(quick, close);

    const note = document.createElement("div");
    note.className = "mamo-allocation-note";
    note.dataset.mamoAllocationNote = "1";
    const status = document.createElement("div");
    status.className = "mamo-allocation-status";
    status.dataset.mamoAllocationStatus = "1";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    panel.append(head, budgetRow, keypad, note, status);
    renderBudgetDisplay(panel);
    const anchor = shell.querySelector(".air-bet-review-heading");
    if (anchor?.parentNode === shell) shell.insertBefore(panel, anchor);
    else shell.prepend(panel);
    return panel;
  }

  function createResultTable(shell) {
    const section = document.createElement("section");
    section.className = "mamo-allocation-results";
    section.dataset.mamoAllocationResults = "1";
    section.setAttribute("aria-label", "資金配分結果");

    const title = document.createElement("div");
    title.className = "mamo-allocation-results-title";
    const heading = document.createElement("h3");
    heading.textContent = "買い目・配分結果";
    const detail = document.createElement("button");
    detail.type = "button";
    detail.className = "mamo-review-detail-toggle";
    detail.dataset.mamoReviewDetailToggle = "1";
    detail.setAttribute("aria-expanded", "false");
    detail.textContent = "金額を細かく調整";
    title.append(heading, detail);

    const tableWrap = document.createElement("div");
    tableWrap.className = "mamo-allocation-table-wrap";
    const table = document.createElement("table");
    table.className = "mamo-allocation-table";
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    ["No", "買い目", "オッズ", "BET / 想定払戻"].forEach((text) => {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = text;
      headRow.append(th);
    });
    thead.append(headRow);
    const tbody = document.createElement("tbody");
    tbody.dataset.mamoAllocationRows = "1";
    table.append(thead, tbody);
    tableWrap.append(table);

    const continueButton = document.createElement("button");
    continueButton.type = "button";
    continueButton.className = "mamo-review-continue";
    continueButton.dataset.mamoReviewContinue = "1";
    continueButton.textContent = "この配分で進む";

    section.append(title, tableWrap, continueButton);
    const anchor = shell.querySelector(".air-bet-review-heading");
    if (anchor?.parentNode === shell) shell.insertBefore(section, anchor);
    else shell.append(section);
    return section;
  }

  function createFinalPanel(shell) {
    const section = document.createElement("section");
    section.className = "mamo-review-final";
    section.dataset.mamoReviewFinal = "1";
    section.setAttribute("aria-label", "AIR BET最終確認");
    const kicker = document.createElement("span");
    kicker.className = "mamo-review-final-kicker";
    kicker.textContent = "FINAL CHECK";
    const heading = document.createElement("h3");
    heading.textContent = "この内容でAIR BETしますか？";
    const summary = document.createElement("dl");
    summary.className = "mamo-review-final-summary";
    summary.dataset.mamoReviewFinalSummary = "1";
    const back = document.createElement("button");
    back.type = "button";
    back.className = "mamo-review-final-back";
    back.dataset.mamoReviewBack = "1";
    back.textContent = "← 配分・買い目一覧へ戻る";
    const selfCheck = createSelfCheckPanel();
  section.append(kicker, heading, summary, selfCheck, back);

    const anchor = shell.querySelector(".air-bet-review-heading");
    if (anchor?.parentNode === shell) shell.insertBefore(section, anchor);
    else shell.append(section);
    return section;
  }

  function appendFinalSummaryItem(list, label, value) {
    const term = document.createElement("dt");
    term.textContent = label;
    const description = document.createElement("dd");
    description.textContent = value;
    list.append(term, description);
  }

  function renderResultTable(shell, lines) {
    const section = shell.querySelector('[data-mamo-allocation-results="1"]') || createResultTable(shell);
    const body = section.querySelector('[data-mamo-allocation-rows="1"]');
    if (!body) return;
    const rows = lines.map((line, index) => {
      const tr = document.createElement("tr");
      const number = document.createElement("td");
      number.textContent = String(index + 1);
      const combo = document.createElement("td");
      const type = document.createElement("small");
      type.textContent = betTypeLabel(line);
      const combination = document.createElement("strong");
      combination.textContent = combinationText(line);
      combo.append(type, combination);
      const odds = document.createElement("td");
      const oddsValue = lineOdds(line);
      odds.textContent = oddsValue ? `${oddsValue.toFixed(1)}倍` : "—";
      const money = document.createElement("td");
      const amount = lineAmount(line);
      const payout = amount && oddsValue ? amount * oddsValue : 0;
      const stake = document.createElement("strong");
      stake.textContent = amount ? formatB(amount) : "未入力";
      const payoutText = document.createElement("small");
      payoutText.textContent = payout ? `→ ${formatB(payout)}` : "想定払戻 —";
      money.append(stake, payoutText);
      tr.append(number, combo, odds, money);
      return tr;
    });
    body.replaceChildren(...rows);
    const continueButton = section.querySelector('[data-mamo-review-continue="1"]');
    if (continueButton) continueButton.disabled = !lines.length || lines.some((line) => !lineAmount(line));
    const detail = section.querySelector('[data-mamo-review-detail-toggle="1"]');
    if (detail) {
      detail.setAttribute("aria-expanded", String(detailOpen));
      detail.textContent = detailOpen ? "細かい調整を閉じる" : "金額を細かく調整";
    }
  }

  function renderFinalPanel(shell, lines) {
    const section = shell.querySelector('[data-mamo-review-final="1"]') || createFinalPanel(shell);
    const summary = section.querySelector('[data-mamo-review-final-summary="1"]');
    if (!summary) return;
    const total = lines.reduce((sum, line) => sum + lineAmount(line), 0);
    const combined = combinedOdds(lines);
    const payouts = lines.map((line) => lineAmount(line) * lineOdds(line)).filter((value) => value > 0);
    summary.replaceChildren();
    appendFinalSummaryItem(summary, "買い目", `${lines.length}点`);
    appendFinalSummaryItem(summary, "合計BET", formatB(total));
    appendFinalSummaryItem(summary, "合成オッズ", combined ? `${combined.toFixed(2)}倍` : "—");
    appendFinalSummaryItem(
      summary,
      "想定払戻",
      payouts.length === lines.length && payouts.length
        ? `${formatB(Math.min(...payouts))}〜${formatB(Math.max(...payouts))}`
        : "—"
    );
  }

  function ensureLineAdjusters(shell) {
    shell.querySelectorAll?.(".betline[data-cart-index]").forEach((row) => {
      const edit = row.querySelector(".betline-edit");
      if (!edit || edit.querySelector('[data-mamo-allocation-adjust="1"]')) return;
      const controls = document.createElement("span");
      controls.className = "mamo-allocation-adjust";
      controls.dataset.mamoAllocationAdjust = "1";
      const minus = document.createElement("button");
      minus.type = "button";
      minus.dataset.mamoStakeDelta = String(-STAKE_UNIT);
      minus.textContent = "−100B";
      minus.setAttribute("aria-label", "この買い目を100B減らす");
      const plus = document.createElement("button");
      plus.type = "button";
      plus.dataset.mamoStakeDelta = String(STAKE_UNIT);
      plus.textContent = "+100B";
      plus.setAttribute("aria-label", "この買い目を100B増やす");
      controls.append(minus, plus);
      edit.append(controls);
    });
  }

  function applyReviewState(shell) {
    shell.dataset.mamoReviewStep = reviewStep;
    shell.classList.toggle("mamo-review-detail-open", reviewStep === "allocation" && detailOpen);
    const final = shell.querySelector('[data-mamo-review-final="1"]');
    if (final) final.setAttribute("aria-hidden", String(reviewStep !== "final"));
    const results = shell.querySelector('[data-mamo-allocation-results="1"]');
    if (results) results.setAttribute("aria-hidden", String(reviewStep !== "allocation"));
    syncSelfCheckConfirm(shell);
  }

  function refreshAllocationPanel(shell = document.querySelector('.air-bet-review-shell[data-air-bet-review="1"]')) {
    if (!shell) return;
    const lines = draftLines();
    const panel = shell.querySelector('[data-mamo-allocation-panel="1"]') || createAllocationPanel(shell);
    ensureLineAdjusters(shell);
    renderBudgetDisplay(panel);
    renderResultTable(shell, lines);
    renderFinalPanel(shell, lines);
    const combined = combinedOdds(lines);
    const oddsEl = panel.querySelector('[data-mamo-combined-odds="1"]');
    if (oddsEl) oddsEl.textContent = combined ? `${combined.toFixed(2)}倍` : "—";
    const apply = panel.querySelector('[data-mamo-auto-allocate="1"]');
    if (apply) apply.disabled = !lines.length || !combined || typeof window.updateReviewLineStake !== "function";
    const note = panel.querySelector('[data-mamo-allocation-note="1"]');
    const payouts = lines.map((line) => {
      const amount = lineAmount(line);
      const odds = lineOdds(line);
      return amount && odds ? amount * odds : 0;
    }).filter((value) => value > 0);
    if (note) {
      if (!lines.length) note.textContent = "買い目を追加すると利用できます。";
      else if (!combined) note.textContent = "全ての買い目で参考オッズを取得できると、自動配分を利用できます。";
      else if (payouts.length === lines.length) {
        note.textContent = `現在の想定払戻 ${formatB(Math.min(...payouts))}〜${formatB(Math.max(...payouts))}。必要なら「金額を細かく調整」から変更できます。`;
      } else {
        note.textContent = "予算を入力すると、どの買い目が当たっても払戻がなるべく近くなるよう100B単位で配分します。";
      }
    }
    applyReviewState(shell);
  }

  function applyAutoAllocation(shell) {
    const lines = draftLines();
    const budget = budgetValue();
    const result = equalPayoutAllocation(lines, budget, STAKE_UNIT);
    if (!result.ok) {
      if (result.code === "missing_odds") alert("参考オッズを取得できていない買い目があるため、自動配分できません。");
      else if (result.code === "budget_too_small") alert(`この${lines.length}点を配分するには最低${formatB(result.minimumBudget)}必要です。`);
      else if (result.code === "invalid_unit") alert("予算は100B単位で入力してください。");
      else alert("資金配分に使う予算を入力してください。");
      return;
    }
    if (typeof window.updateReviewLineStake !== "function") return;
    result.amounts.forEach((amount, index) => window.updateReviewLineStake(index, amount));
    const status = shell.querySelector('[data-mamo-allocation-status="1"]');
    if (status) status.textContent = `${formatB(result.budget)}を${result.amounts.length}点に自動配分しました。`;
    const keypad = shell.querySelector('[data-mamo-allocation-keypad="1"]');
    if (keypad) keypad.hidden = true;
    const display = shell.querySelector('[data-mamo-budget-toggle="1"]');
    if (display) display.setAttribute("aria-expanded", "false");
    refreshAllocationPanel(shell);
    try {
      window.dispatchEvent(new CustomEvent("mamo:air-bet-allocation-applied", {
        detail: {
          budget: result.budget,
          lineCount: result.amounts.length,
          combinedOdds: result.combinedOdds,
          payoutMin: result.payoutMin,
          payoutMax: result.payoutMax,
        },
      }));
    } catch (_) {}
  }

  function adjustLineStake(button) {
    const row = button.closest?.(".betline[data-cart-index]");
    const index = Number(row?.dataset?.cartIndex);
    const delta = Number(button.dataset.mamoStakeDelta);
    const lines = draftLines();
    if (!Number.isInteger(index) || !lines[index] || !Number.isFinite(delta)) return;
    const next = Math.max(0, lineAmount(lines[index]) + delta);
    if (typeof window.updateReviewLineStake !== "function") return;
    window.updateReviewLineStake(index, next);
    const shell = button.closest?.('.air-bet-review-shell[data-air-bet-review="1"]');
    const status = shell?.querySelector?.('[data-mamo-allocation-status="1"]');
    if (status) status.textContent = next ? `この買い目を${formatB(next)}に調整しました。` : "この買い目のベット数を未入力に戻しました。";
    refreshAllocationPanel(shell);
  }

  function toggleBudgetKeypad(shell, forceOpen) {
    const keypad = shell?.querySelector?.('[data-mamo-allocation-keypad="1"]');
    const display = shell?.querySelector?.('[data-mamo-budget-toggle="1"]');
    if (!keypad || !display) return;
    const open = typeof forceOpen === "boolean" ? forceOpen : keypad.hidden;
    keypad.hidden = !open;
    display.setAttribute("aria-expanded", String(open));
  }

  function enhanceReviewAllocation() {
    const shell = document.querySelector('.air-bet-review-shell[data-air-bet-review="1"]');
    if (!shell) return;
    refreshAllocationPanel(shell);
  }

  function resetReviewSession() {
    allocationBudgetDraft = "";
    reviewStep = "allocation";
    detailOpen = false;
  }

  function onDocumentClick(event) {
    const target = event.target;
    if (!target?.closest) return;
    if (target.closest("#reviewBetButton")) {
      reviewStep = "allocation";
      detailOpen = false;
      enhanceReviewAllocation();
      return;
    }
    const shell = target.closest('.air-bet-review-shell[data-air-bet-review="1"]');
    if (!shell) return;
    const panel = target.closest('[data-mamo-allocation-panel="1"]');
    const toggle = target.closest('[data-mamo-budget-toggle="1"]');
    if (toggle) {
      toggleBudgetKeypad(shell);
      return;
    }
    const key = target.closest('[data-mamo-budget-key]');
    if (key && panel) {
      updateBudgetFromKey(panel, key.dataset.mamoBudgetKey);
      return;
    }
    const add = target.closest('[data-mamo-budget-add]');
    if (add && panel) {
      addBudget(panel, add.dataset.mamoBudgetAdd);
      return;
    }
    if (target.closest('[data-mamo-budget-close="1"]')) {
      toggleBudgetKeypad(shell, false);
      return;
    }
    const auto = target.closest('[data-mamo-auto-allocate="1"]');
    if (auto) {
      applyAutoAllocation(shell);
      return;
    }
    const adjust = target.closest("[data-mamo-stake-delta]");
    if (adjust) {
      adjustLineStake(adjust);
      return;
    }
    if (target.closest('[data-mamo-review-detail-toggle="1"]')) {
      detailOpen = !detailOpen;
      refreshAllocationPanel(shell);
      return;
    }
    if (target.closest('[data-mamo-review-continue="1"]')) {
      const lines = draftLines();
      if (!lines.length || lines.some((line) => !lineAmount(line))) return;
      reviewStep = "final";
      detailOpen = false;
      toggleBudgetKeypad(shell, false);
      refreshAllocationPanel(shell);
      return;
    }
    if (target.closest('[data-mamo-review-back="1"]')) {
      reviewStep = "allocation";
      refreshAllocationPanel(shell);
      return;
    }
    refreshAllocationPanel(shell);
  }

  function onDocumentInput(event) {
    const target = event.target;
    if (!target?.closest) return;
    const shell = target.closest?.('.air-bet-review-shell[data-air-bet-review="1"]');
    if (!shell) return;
    if (target.matches?.(".betline-stake-input")) refreshAllocationPanel(shell);
    if (target.matches?.('[data-mamo-self-basis="1"], [data-mamo-self-stake-feeling="1"]')) syncSelfCheckConfirm(shell);
  }

  function boot() {
    enhanceBuilder();
    window.addEventListener(AIR_BET_RENDERED_EVENT, enhanceBuilder);
    window.addEventListener("mamo:venues-opened", resetReviewSession);
    window.addEventListener("pageshow", enhanceBuilder);
    document.addEventListener("click", onDocumentClick);
    document.addEventListener("input", onDocumentInput);
    document.addEventListener("change", onDocumentInput);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();

  window.MAMO_BET_REVIEW_LAYOUT = Object.freeze({ refresh: enhanceBuilder });
  window.MAMO_BET_REVIEW_ALLOCATION = Object.freeze({
    combinedOdds,
    allocate: equalPayoutAllocation,
    refresh: enhanceReviewAllocation,
    unit: STAKE_UNIT,
  });
})();