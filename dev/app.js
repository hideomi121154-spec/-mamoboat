(() => {
  "use strict";

  const C = window.MamoCore;
  const D = window.MamoAirBetDraftCore;
  if (!C || !D) {
    console.error("MAMO BOATのAIR BET初期化に必要なモジュールを読み込めませんでした。");
    return;
  }
  const APP_VERSION = "4.0.1";
  const WALLET_VERSION = 3;
  const LEGACY_BONUS_TYPES = new Set(["login_bonus", "defense_bonus"]);
  const KEY = "mamoboat_v40_personal";
  const ACCEPTED_KEY = "mamoboat_onboarding_accepted_v1";
  const LEGACY_KEYS = [
    "mamoboat_v39_personal",
    "mamoboat_v38_personal",
    "mamoboat_v27_personal",
    "mamoboat_v26_personal",
    "mamoboat_v25_personal",
    "mamoboat_v24_live",
    "mamoboat_real_v22",
  ];
  const PILOT_CONFIG = window.MAMOBOAT_PILOT || {};
  const COLLECTOR = PILOT_CONFIG.collector || {};
  const LIVE_RACE_FACT_EDGE_URL = "https://mihicuoijitluvrufsoj.supabase.co/functions/v1/boatrace-race-facts";
  const LIVE_RACE_FACT_EDGE_KEY = COLLECTOR.publishableKey || "sb_publishable_cexgWfIKzthZ1d6tLOH3_g_sWgcunHB";
  const LIVE_RACE_FACT_DIRECT_WINDOW_MS = 120 * 60 * 1000;
  const LIVE_RACE_FACT_DIRECT_GRACE_MS = 10 * 60 * 1000;
  const SESSION_ID = window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  function marketingAttribution() {
    try {
      const url = new URL(String(window.location?.href || "https://mamoboat.local/"));
      const clean = (value, max = 60) => String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, "-")
        .slice(0, max);
      return {
        source: clean(url.searchParams.get("utm_source") || url.searchParams.get("from") || url.searchParams.get("source")),
        medium: clean(url.searchParams.get("utm_medium")),
        campaign: clean(url.searchParams.get("utm_campaign")),
      };
    } catch (_) {
      return { source: "", medium: "", campaign: "" };
    }
  }
  window.MAMO_ATTRIBUTION = Object.freeze(marketingAttribution());
  const VENUES = [
    ["01", "桐生"], ["02", "戸田"], ["03", "江戸川"], ["04", "平和島"],
    ["05", "多摩川"], ["06", "浜名湖"], ["07", "蒲郡"], ["08", "常滑"],
    ["09", "津"], ["10", "三国"], ["11", "びわこ"], ["12", "住之江"],
    ["13", "尼崎"], ["14", "鳴門"], ["15", "丸亀"], ["16", "児島"],
    ["17", "宮島"], ["18", "徳山"], ["19", "下関"], ["20", "若松"],
    ["21", "芦屋"], ["22", "福岡"], ["23", "唐津"], ["24", "大村"],
  ];
  const VENUE_ROMAJI = {
    "01": "KIRYU", "02": "TODA", "03": "EDOGAWA", "04": "HEIWAJIMA",
    "05": "TAMAGAWA", "06": "HAMANAKO", "07": "GAMAGORI", "08": "TOKONAME",
    "09": "TSU", "10": "MIKUNI", "11": "BIWAKO", "12": "SUMINOE",
    "13": "AMAGASAKI", "14": "NARUTO", "15": "MARUGAME", "16": "KOJIMA",
    "17": "MIYAJIMA", "18": "TOKUYAMA", "19": "SHIMONOSEKI", "20": "WAKAMATSU",
    "21": "ASHIYA", "22": "FUKUOKA", "23": "KARATSU", "24": "OMURA",
  };
  const BET_ORDER = [
    "trifecta", "trio", "exacta", "quinella", "wide", "win", "place",
  ];
  const PAYOUT_DISPLAY_ORDER = [
    "win", "place", "exacta", "quinella", "wide", "trifecta", "trio",
  ];
  const MODE_LABELS = {
    normal: "通常",
    box: "BOX",
    form: "フォーメーション",
  };
  const BET_GUIDES = {
    trifecta: "1〜3着を着順どおり当てる",
    trio: "1〜3着の3艇を順不同で当てる",
    exacta: "1・2着を着順どおり当てる",
    quinella: "1・2着の2艇を順不同で当てる",
    wide: "選んだ2艇が両方とも3着以内なら的中",
    win: "1着の艇を当てる",
    place: "選んだ艇が2着以内なら的中",
  };

  const $ = (id) => document.getElementById(id);
  const fmt = (value) => Number(value || 0).toLocaleString("ja-JP");
  const esc = (value) => String(value == null ? "" : value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
  const timeText = (value) => value
    ? new Date(value).toLocaleTimeString("ja-JP", {
      timeZone: "Asia/Tokyo",
      hour: "2-digit",
      minute: "2-digit",
    })
    : "—";
  const oddsNumber = (value) => {
    const match = String(value ?? "").trim().match(/^([0-9]+(?:\.[0-9]+)?)/);
    return match ? Number(match[1]) : 0;
  };

  function uniqueId(prefix = "id") {
    return window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
        const random = Math.floor(Math.random() * 16);
        return (character === "x" ? random : (random & 0x3) | 0x8).toString(16);
      });
  }

  function participantCode() {
    return `P-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }

  function raceOddsType(raceItem, type = betType) {
    return raceItem?.odds?.types?.[C.normalizeBetType(type)] || null;
  }

  function referenceOdds(raceItem, type, combo) {
    const normalizedType = C.normalizeBetType(type);
    const snapshot = raceOddsType(raceItem, normalizedType);
    if (!snapshot?.values) return null;
    const key = C.canonicalCombo(combo, normalizedType);
    const value = snapshot.values[key];
    if (value == null || value === "") return null;
    return {
      value: String(value),
      updatedAt: snapshot.updatedAt || snapshot.fetchedAt || null,
      timeSource: snapshot.timeSource || "official",
    };
  }

  const dateShort = (value) => {
    if (!value) return "";
    const parts = String(value).split("-").map(Number);
    return parts.length === 3 && parts.every(Number.isFinite)
      ? `${parts[1]}/${parts[2]}`
      : String(value);
  };

  function eventInfo(venueItem) {
    const event = venueItem?.event || {};
    return {
      title: event.title || venueItem?.races?.[0]?.name || "開催情報",
      grade: event.grade || "GENERAL",
      gradeLabel: event.gradeLabel || "一般",
      dayLabel: event.dayLabel || "開催中",
      startDate: event.startDate || null,
      endDate: event.endDate || null,
      timeZone: event.timeZone || null,
      officialUrl: event.officialUrl || null,
    };
  }

  function gradeClass(grade) {
    return String(grade || "GENERAL").toLowerCase();
  }

  function gradeBadge(venueItem) {
    const event = eventInfo(venueItem);
    return `<span class="grade ${gradeClass(event.grade)}">${esc(event.gradeLabel)}</span>`;
  }

  function eventPeriod(event) {
    if (event.startDate && event.endDate) {
      return `${dateShort(event.startDate)}–${dateShort(event.endDate)}`;
    }
    if (event.startDate) return `${dateShort(event.startDate)} START`;
    return dateShort(DATA.date);
  }

  function venueIsNight(venueItem) {
    const event = eventInfo(venueItem);
    if (["night", "midnight"].includes(event.timeZone)) return true;
    const firstClose = venueItem?.races?.[0]?.closeTime;
    if (!firstClose) return false;
    const hour = Number(new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tokyo",
      hour: "2-digit",
      hour12: false,
    }).format(new Date(firstClose)));
    return hour >= 14;
  }

  function venueProgress(venueItem) {
    const races = venueItem?.races || [];
    const now = Date.now();
    const next = races.find(
      (item) => item.closeTime && new Date(item.closeTime).getTime() > now
    );
    const resultCount = races.filter((item) => item.result).length;
    return { next, resultCount, finished: !!races.length && !next };
  }

  function preferredRaceNumber(venueItem) {
    const races = venueItem?.races || [];
    const progress = venueProgress(venueItem);
    if (progress.next) return progress.next.number;
    const latestResult = [...races].reverse().find((item) => item.result);
    return latestResult?.number || races[0]?.number || 1;
  }

  function unavailableDataset(message = "公式データを取得できませんでした") {
    return {
      schemaVersion: 10,
      date: C.jstDate(),
      generatedAt: null,
      source: { type: "unavailable" },
      quality: { warnings: [message], stats: {} },
      venues: VENUES.map(([code, name]) => ({
        code,
        name,
        active: false,
        races: [],
        boatcast: `https://race.boatcast.jp/?jo=${code}`,
      })),
    };
  }

  let DATA = unavailableDataset("読み込み前");
  let liveLoaded = false;
  let dataError = "";
  let lastLoadAt = 0;
  let dataLoadPromise = null;
  let lastRenderedRaceOpen = null;
  const liveRaceFactDirectCheckedAt = new Map();
  const liveRaceFactDirectInFlight = new Map();
  let betType = "trifecta";
  let mode = "normal";
  let normal = [null, null, null];
  let box = new Set();
  let form = [new Set(), new Set(), new Set()];
  let cart = [];
  let draftGeneration = 0;
  let selectionRevision = 0;
  let addRequestSerial = 0;
  let activeAddRequest = 0;
  let addRequestInFlight = false;
  let selectionOddsAbort = null;
  let selectionOddsRequestKey = "";
  let onboardStep = 0;
  let airBetOnboarding = false;
  let resultIndexRequested = false;

  function weekKey(value = new Date()) {
    const today = C.jstDate(value);
    const [year, month, day] = today.split("-").map(Number);
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    return new Date(Date.UTC(year, month - 1, day - ((weekday + 6) % 7)))
      .toISOString()
      .slice(0, 10);
  }

  function fresh() {
    const createdAt = new Date().toISOString();
    return {
      accepted: false,
      coins: 100000,
      coinWeek: weekKey(),
      walletVersion: WALLET_VERSION,
      walletCreatedAt: createdAt,
      ledger: [{
        id: "initial-grant",
        uniqueKey: "initial-grant",
        type: "initial_grant",
        amount: 100000,
        balanceAfter: 100000,
        at: createdAt,
        label: "初回B付与",
      }],
      records: [],
      venue: "12",
      raceNo: 1,
      filter: "active",
      homeFilter: "all",
      favorites: [],
      realBetExits: [],
      recFilter: "all",
      rewardClaims: [],
      pilot: {
        participantId: participantCode(),
        consent: false,
        events: [],
        sentCount: 0,
        lastSyncAt: null,
        lastError: "",
      },
      pressroom: {
        plan: "free",
        reportType: "morning",
        morningEnabled: false,
        weeklyEnabled: false,
        monthlyEnabled: false,
        displayMode: "editorial",
        feedback: [],
        deepTheme: "",
      },
      lastDataDate: null,
    };
  }

  function finiteSnapshotNumber(value) {
    if (value == null || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function entryFactSnapshot(entry) {
    const source = entry || {};
    return {
      boatNumber: Number(source.boatNumber),
      racerNumber: String(source.racerNumber || ""),
      name: String(source.name || ""),
      class: String(source.class || ""),
      branch: String(source.branch || ""),
      age: finiteSnapshotNumber(source.age),
      weight: finiteSnapshotNumber(source.weight),
      motorNumber: source.motorNumber == null ? "" : String(source.motorNumber),
      boatPart: source.boatPart == null ? "" : String(source.boatPart),
      nationalWinRate: finiteSnapshotNumber(source.nationalWinRate),
      national2Rate: finiteSnapshotNumber(source.national2Rate),
      national3Rate: finiteSnapshotNumber(source.national3Rate),
      localWinRate: finiteSnapshotNumber(source.localWinRate),
      local2Rate: finiteSnapshotNumber(source.local2Rate),
      local3Rate: finiteSnapshotNumber(source.local3Rate),
      averageStart: finiteSnapshotNumber(source.averageStart),
      flyingCount: finiteSnapshotNumber(source.flyingCount),
      lateCount: finiteSnapshotNumber(source.lateCount),
      motor2Rate: finiteSnapshotNumber(source.motor2Rate),
      motor3Rate: finiteSnapshotNumber(source.motor3Rate),
      boat2Rate: finiteSnapshotNumber(source.boat2Rate),
      boat3Rate: finiteSnapshotNumber(source.boat3Rate),
      exhibitionTime: finiteSnapshotNumber(source.exhibitionTime),
    };
  }

  function normalizeState(source) {
    const state = Object.assign(fresh(), source || {});
    const raw = Array.isArray(state.records)
      ? state.records
      : Array.isArray(state.sets)
        ? state.sets
        : [];
    state.coins = Math.max(0, Number(state.coins) || 0);
    state.ledger = Array.isArray(source?.ledger)
      ? source.ledger.filter((item) => item && item.id && Number.isFinite(Number(item.amount)))
      : [{
        id: "legacy-opening-balance",
        uniqueKey: "legacy-opening-balance",
        type: "opening_balance",
        amount: raw.length ? state.coins : 100000,
        balanceAfter: raw.length ? state.coins : 100000,
        at: source?.walletCreatedAt || new Date().toISOString(),
        label: "v3.9開始残高",
      }];
    if (!source?.ledger && !raw.length) state.coins = 100000;
    const removedBonusTotal = state.ledger
      .filter((item) => LEGACY_BONUS_TYPES.has(item.type))
      .reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
    if (removedBonusTotal > 0) {
      let removedSoFar = 0;
      state.ledger = state.ledger.flatMap((item) => {
        if (LEGACY_BONUS_TYPES.has(item.type)) {
          removedSoFar += Math.max(0, Number(item.amount) || 0);
          return [];
        }
        const balanceAfter = Number(item.balanceAfter);
        return [{
          ...item,
          balanceAfter: Number.isFinite(balanceAfter)
            ? Math.max(0, balanceAfter - removedSoFar)
            : item.balanceAfter,
        }];
      });
      state.coins = Math.max(0, state.coins - removedBonusTotal);
    }
    state.walletVersion = WALLET_VERSION;
    state.walletCreatedAt ||= state.ledger[0]?.at || new Date().toISOString();
    delete state.lastLoginBonusDate;
    if (!["all", "selling", "grade", "night", "favorite"].includes(state.homeFilter)) {
      state.homeFilter = "all";
    }
    state.favorites = Array.isArray(state.favorites)
      ? [...new Set(state.favorites.map(String).filter((code) => VENUE_ROMAJI[code]))]
      : [];
    state.realBetExits = Array.isArray(state.realBetExits)
      ? state.realBetExits.filter((item) => item && item.at).slice(-500)
      : [];
    state.rewardClaims = Array.isArray(state.rewardClaims)
      ? state.rewardClaims.filter((item) => item && item.id).slice(-500)
      : [];
    const pilot = Object.assign(fresh().pilot, state.pilot || {});
    pilot.participantId = String(pilot.participantId || participantCode())
      .replace(/[^A-Za-z0-9_-]/g, "-")
      .slice(0, 40) || participantCode();
    pilot.consent = pilot.consent === true;
    pilot.events = Array.isArray(pilot.events)
      ? pilot.events.filter((item) => item && item.event_id && item.event_name).slice(-5000)
      : [];
    pilot.sentCount = Math.max(0, Number(pilot.sentCount) || 0);
    pilot.lastSyncAt = pilot.lastSyncAt || null;
    pilot.lastError = String(pilot.lastError || "").slice(0, 300);
    state.pilot = pilot;
    const pressroom = Object.assign(fresh().pressroom, state.pressroom || {});
    pressroom.plan = ["free", "bronze", "silver", "gold"].includes(pressroom.plan)
      ? pressroom.plan
      : ({ ume: "bronze", take: "silver", matsu: "gold" }[pressroom.plan] || "free");
    pressroom.reportType = ["morning", "weekly", "monthly"].includes(pressroom.reportType)
      ? pressroom.reportType
      : "morning";
    pressroom.morningEnabled = pressroom.morningEnabled === true;
    pressroom.weeklyEnabled = pressroom.weeklyEnabled === true;
    pressroom.monthlyEnabled = pressroom.monthlyEnabled === true;
    if (pressroom.plan !== "gold") {
      pressroom.morningEnabled = false;
      pressroom.weeklyEnabled = false;
      pressroom.monthlyEnabled = false;
    }
    pressroom.displayMode = ["editorial", "simple"].includes(pressroom.displayMode)
      ? pressroom.displayMode
      : "editorial";
    pressroom.feedback = Array.isArray(pressroom.feedback)
      ? pressroom.feedback.filter((item) => item && item.issueKey && item.value).slice(-300)
      : [];
    pressroom.deepTheme = String(pressroom.deepTheme || "").slice(0, 80);
    state.pressroom = pressroom;
    state.records = raw.map((record, index) => {
      const stake = Number(record.stake ?? record.total ?? 0) || 0;
      const intended = Number(
        record.intendedYen ?? record.saved ?? record.total ?? record.stake ?? 0
      ) || 0;
      const lines = Array.isArray(record.lines)
        ? record.lines.map((line) => ({
          combo: Array.isArray(line.combo) ? line.combo.map(Number) : [],
          betType: C.normalizeBetType(line.betType),
          stake: Number(line.stake) || 100,
          odds: line.odds ?? "",
          oddsCapturedAt: line.oddsCapturedAt || null,
          oddsSource: line.oddsSource || null,
          oddsTimeSource: line.oddsTimeSource || null,
          mode: ["normal", "box", "form"].includes(line.mode) ? line.mode : null,
        }))
        : Array.isArray(record.combo)
          ? [{ combo: record.combo.map(Number), stake: stake || 100, odds: "" }]
          : [];
      const status = ["pending", "hit", "miss", "refunded"].includes(record.status)
        ? record.status
        : "pending";
      const raceDate = record.raceDate
        || record.date
        || (record.time ? C.jstDate(record.time) : null);
      return Object.assign({}, record, {
        id: record.id || `legacy-${index}-${Date.now()}`,
        raceDate,
        coinWeek: record.coinWeek || (record.time ? weekKey(record.time) : weekKey()),
        lines,
        betMode: ["normal", "box", "form"].includes(record.betMode)
          ? record.betMode
          : null,
        entrySnapshot: Array.isArray(record.entrySnapshot)
          ? record.entrySnapshot.map(entryFactSnapshot)
          : [],
        stake: stake || lines.reduce((sum, line) => sum + line.stake, 0),
        intendedYen: stake || intended,
        conf: Number(record.observationVersion) >= 1
          ? null
          : Number(record.conf ?? 5),
        urge: Number(record.observationVersion) >= 1
          ? null
          : Number(record.urge ?? record.before ?? 5),
        reason: Number(record.observationVersion) >= 1
          ? ""
          : ["まあ100円だけ", "まぁ100円だけ"].includes(record.reason)
            ? "とりあえず賭けたい"
            : record.reason,
        afterUrge: record.afterUrge ?? record.after ?? null,
        status,
        settled: record.settled === true || ["hit", "miss", "refunded"].includes(status),
        payoutC: Number(record.payoutC ?? record.payout ?? 0) || 0,
        refundC: Number(record.refundC || 0) || 0,
        resultPayouts: Array.isArray(record.resultPayouts) ? record.resultPayouts : [],
        behaviorReviewed: record.behaviorReviewed === true || record.cashReviewed === true,
        cashWouldHaveWonUrge: record.cashWouldHaveWonUrge == null
          ? null
          : Number(record.cashWouldHaveWonUrge),
        saved: stake || Number(record.saved || 0) || 0,
        rewardChallenge: record.rewardChallenge === true,
        rewardOutcome: record.rewardChallenge === true && (record.settled === true || ["hit", "miss", "refunded"].includes(status))
          ? C.rewardOutcome({ ...record, settled: true, status, rewardChallenge: true })
          : null,
        rewardEvaluatedAt: record.rewardEvaluatedAt || null,
      });
    });
    delete state.sets;
    delete state.xp;
    delete state.medalAdditions;
    return state;
  }

  function hasAcceptedOnboarding() {
    try {
      if (localStorage.getItem(ACCEPTED_KEY) === "1") return true;
    } catch (_) {}
    return String(document.cookie || "")
      .split(";")
      .some((item) => item.trim() === `${ACCEPTED_KEY}=1`);
  }

  function rememberAcceptedOnboarding() {
    try {
      localStorage.setItem(ACCEPTED_KEY, "1");
    } catch (_) {}
    try {
      document.cookie = `${ACCEPTED_KEY}=1; Max-Age=31536000; Path=/; SameSite=Lax; Secure`;
    } catch (_) {}
  }

  function preserveAcceptedState(state) {
    if (state?.accepted === true || hasAcceptedOnboarding()) {
      state.accepted = true;
      rememberAcceptedOnboarding();
    }
    return state;
  }

  function load() {
    try {
      const current = localStorage.getItem(KEY);
      if (current) return preserveAcceptedState(normalizeState(JSON.parse(current)));
      for (const key of LEGACY_KEYS) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const migrated = preserveAcceptedState(normalizeState(JSON.parse(raw)));
          localStorage.setItem(KEY, JSON.stringify(migrated));
          return migrated;
        }
      }
    } catch (error) {
      console.warn("記録データの読み込みに失敗しました", error);
    }
    return preserveAcceptedState(fresh());
  }

  let S = load();

  const save = () => {
    if (S.accepted === true) rememberAcceptedOnboarding();
    else if (hasAcceptedOnboarding()) S.accepted = true;
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch (error) {
      console.warn("記録データの保存に失敗しました", error);
    }
  };

  function postLedger(type, amount, uniqueKey, details = {}) {
    const value = Math.round(Number(amount) || 0);
    if (!value || !uniqueKey) return false;
    if (S.ledger.some((item) => item.uniqueKey === uniqueKey)) return false;
    if (value < 0 && S.coins + value < 0) return false;
    S.coins += value;
    S.ledger.push({
      id: uniqueId("ledger"),
      uniqueKey,
      type,
      amount: value,
      balanceAfter: S.coins,
      at: new Date().toISOString(),
      ...details,
    });
    S.ledger = S.ledger.slice(-5000);
    trackEvent("wallet_ledger_posted", {
      ledger_type: type,
      amount_b: value,
      balance_b: S.coins,
      unique_key: uniqueKey,
      record_id: details.recordId || null,
      label: details.label || "",
    }, {
      raceDate: details.day || null,
      venueCode: details.venueCode || null,
      raceNo: details.raceNo || null,
    });
    return true;
  }

  const venue = (code) => DATA.venues.find((item) => item.code === code);
  const race = (code, number) => venue(code)?.races?.find(
    (item) => Number(item.number) === Number(number)
  );

  let pilotFlushPromise = null;
  let pilotFlushTimer = null;

  function safePayload(value, depth = 0) {
    if (depth > 4 || value == null) return value == null ? null : String(value).slice(0, 160);
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    if (typeof value === "string") return value.slice(0, 300);
    if (Array.isArray(value)) return value.slice(0, 30).map((item) => safePayload(item, depth + 1));
    if (typeof value === "object") {
      return Object.fromEntries(Object.entries(value).slice(0, 40).map(
        ([key, item]) => [String(key).slice(0, 60), safePayload(item, depth + 1)]
      ));
    }
    return String(value).slice(0, 160);
  }

  function collectorClientKey() {
    return String(COLLECTOR.publishableKey || COLLECTOR.anonKey || "").trim();
  }

  function collectorReady() {
    const clientKey = collectorClientKey();
    return COLLECTOR.enabled === true
      && /^https:\/\//.test(String(COLLECTOR.endpoint || ""))
      && (/^sb_publishable_/.test(clientKey) || /^eyJ/.test(clientKey));
  }

  function schedulePilotFlush() {
    if (!S.pilot.consent || !collectorReady()) return;
    clearTimeout(pilotFlushTimer);
    pilotFlushTimer = setTimeout(() => flushPilotEvents(), 1200);
  }

  // Minimal statistics are independent of optional detailed analytics.
  const BASIC_STATS_KEY = "mamo-basic-stats-choice-v1";
  let basicPresenceDay = "", basicPresencePending = false;
  function basicStatsChoice() {
    try { return localStorage.getItem(BASIC_STATS_KEY); } catch (_) { return null; }
  }
  function syncBasicStatsControls() {
    const enabled = basicStatsChoice() === "yes";
    for (const id of ["basicStatsSetting"]) {
      const el = document.getElementById(id);
      if (el) el.checked = enabled;
    }
  }
  function sendBasicPlayerEvent(event) {
    if (basicStatsChoice() !== "yes" || !collectorReady()) return Promise.resolve(false);
    if (!["app_opened","virtual_bet_placed"].includes(event.event_name)) return Promise.resolve(false);
    const key = collectorClientKey();
    const headers = { "Content-Type":"application/json", apikey:key, Prefer:"return=minimal" };
    if (/^eyJ/.test(key)) headers.Authorization = "Bearer " + key;
    const body = {event_id:event.event_id, participant_id:event.participant_id, event_name:event.event_name};
    return fetch(new URL("/rest/v1/basic_player_events", COLLECTOR.endpoint).href, {
      method:"POST", headers, body:JSON.stringify(body), keepalive:true
    }).then(r => r.ok || r.status === 409).catch(() => false);
  }
  function reportBasicPresence() {
    if (basicStatsChoice() !== "yes" || basicPresencePending) return;
    const day = new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Tokyo"});
    if (basicPresenceDay === day) return;
    basicPresencePending = true;
    sendBasicPlayerEvent({event_id:uniqueId("basic"),participant_id:S.pilot.participantId,event_name:"app_opened"})
      .then(ok => { if (ok) basicPresenceDay = day; })
      .finally(() => { basicPresencePending = false; });
  }
  window.setBasicStatsChoice = enabled => {
    try { localStorage.setItem(BASIC_STATS_KEY, enabled ? "yes" : "no"); } catch (_) {}
    syncBasicStatsControls();
    if (enabled) reportBasicPresence();
  };
  function initializeBasicStats() {
    // No startup prompt. Unset consent remains opt-out; only a prior explicit
    // opt-in or a new choice in Settings enables basic player statistics.
    syncBasicStatsControls();
    reportBasicPresence();
  }

  function trackEvent(eventName, payload = {}, context = {}) {
    if (!S?.pilot || !eventName) return;
    const event = {
      event_id: uniqueId("event"),
      study_id: String(PILOT_CONFIG.studyId || "mamoboat-pilot-v1").slice(0, 80),
      participant_id: S.pilot.participantId,
      session_id: SESSION_ID,
      occurred_at: new Date().toISOString(),
      event_name: String(eventName).slice(0, 80),
      app_version: APP_VERSION,
      screen: context.screen || document.body.dataset.screen || "home",
      race_date: context.raceDate || null,
      venue_code: context.venueCode || null,
      race_no: context.raceNo == null ? null : Number(context.raceNo),
      payload: safePayload(payload),
      sent_at: null,
    };
    if (eventName === "virtual_bet_placed") void sendBasicPlayerEvent(event);
    S.pilot.events.push(event);
    S.pilot.events = S.pilot.events.slice(-5000);
    save();
    schedulePilotFlush();
  }
  window.MAMO_TRACK_EVENT = trackEvent;

  async function flushPilotEvents() {
    if (pilotFlushPromise) return pilotFlushPromise;
    if (!S.pilot.consent) return { ok: false, reason: "consent" };
    if (!collectorReady()) return { ok: false, reason: "collector" };
    const pending = S.pilot.events.filter((item) => !item.sent_at).slice(0, 100);
    if (!pending.length) return { ok: true, sent: 0 };
    pilotFlushPromise = (async () => {
      let timeoutId = null;
      try {
        const headers = { "Content-Type": "application/json", Prefer: "return=minimal" };
        let endpoint = String(COLLECTOR.endpoint || "");
        const clientKey = collectorClientKey();
        if (clientKey) {
          headers.apikey = clientKey;
          // Opaque publishable keys go only in apikey. A Bearer header is kept
          // solely for backward compatibility with a legacy JWT anon key.
          if (/^eyJ/.test(clientKey)) {
            headers.Authorization = `Bearer ${clientKey}`;
          }
          if (COLLECTOR.transport !== "rpc") {
            headers.Prefer = "resolution=ignore-duplicates,return=minimal";
            const url = new URL(endpoint);
            if (!url.searchParams.has("on_conflict")) {
              url.searchParams.set("on_conflict", "event_id");
            }
            endpoint = url.toString();
          }
        }
        const rows = pending.map(({ sent_at, ...row }) => row);
        const requestBody = COLLECTOR.transport === "rpc"
          ? { p_events: rows }
          : rows;
        const controller = new AbortController();
        timeoutId = setTimeout(() => controller.abort(), 15000);
        const response = await fetch(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const sentAt = new Date().toISOString();
        const ids = new Set(pending.map((item) => item.event_id));
        S.pilot.events.forEach((item) => {
          if (ids.has(item.event_id)) item.sent_at = sentAt;
        });
        S.pilot.sentCount += pending.length;
        S.pilot.lastSyncAt = sentAt;
        S.pilot.lastError = "";
        save();
        if (S.pilot.events.some((item) => !item.sent_at)) schedulePilotFlush();
        return { ok: true, sent: pending.length };
      } catch (error) {
        S.pilot.lastError = error?.name === "AbortError"
          ? "送信が15秒でタイムアウトしました"
          : String(error?.message || error).slice(0, 300);
        save();
        return { ok: false, reason: "network", error: S.pilot.lastError };
      } finally {
        clearTimeout(timeoutId);
        pilotFlushPromise = null;
        renderPilotSettings();
      }
    })();
    return pilotFlushPromise;
  }

  function activeCampaign(kind) {
    return (PILOT_CONFIG.rewards || []).find(
      (item) => item?.active === true && item.kind === kind && item.id && item.title
    ) || null;
  }

  function ensureRewardClaim(kind, sourceId, earnedAt = new Date().toISOString()) {
    const existing = S.rewardClaims.find(
      (item) => item.kind === kind && item.sourceId === sourceId
    );
    if (existing) return existing;
    const campaign = activeCampaign(kind);
    if (!campaign) return null;
    const claim = {
      id: uniqueId("claim"),
      sourceId,
      kind,
      campaignId: campaign.id,
      sponsor: campaign.sponsor,
      title: campaign.title,
      description: campaign.description || "",
      code: campaign.code || "",
      url: campaign.url || "",
      expiresAt: campaign.expiresAt || "",
      terms: campaign.terms || "",
      earnedAt,
      openedAt: null,
      redeemedAt: null,
    };
    S.rewardClaims.push(claim);
    S.rewardClaims = S.rewardClaims.slice(-500);
    trackEvent("partner_reward_issued", {
      reward_kind: kind,
      campaign_id: campaign.id,
    });
    return claim;
  }

  function syncDefenseMilestoneClaims() {
    const metrics = C.rewardMetrics(S.records);
    for (let cycle = 1; cycle <= metrics.defenseMilestones; cycle += 1) {
      ensureRewardClaim("defense-5", `defense-cycle-${cycle}`);
    }
  }

  function rewardEventPayload(record) {
    return {
      record_id: record.id,
      status: record.status,
      saved_yen: Number(record.saved) || 0,
      intended_yen: Number(record.intendedYen) || 0,
      stake_b: Number(record.stake) || 0,
      payout_b: Number(record.payoutC) || 0,
      line_count: (record.lines || []).length,
      bet_types: [...new Set((record.lines || []).map(
        (line) => C.normalizeBetType(line.betType)
      ))],
      confidence: Number(record.conf) || 0,
      urge_before: Number(record.urge) || 0,
      urge_after: record.afterUrge == null ? null : Number(record.afterUrge),
      reason: record.reason || "未入力",
    };
  }

  function evaluateReward(record) {
    if (!record || record.rewardEvaluatedAt) return record?.rewardOutcome || null;
    const outcome = C.rewardOutcome(record);
    if (["pending", "not-selected"].includes(outcome)) return null;
    record.rewardEvaluatedAt = new Date().toISOString();
    record.rewardOutcome = outcome;
    if (outcome === "double-win") {
      ensureRewardClaim("double-win", record.id, record.rewardEvaluatedAt);
      trackEvent("double_win_earned", rewardEventPayload(record), {
        raceDate: record.raceDate,
        venueCode: record.venueCode,
        raceNo: record.raceNo,
      });
    } else if (outcome === "defense-stamp") {
      trackEvent("defense_stamp_earned", rewardEventPayload(record), {
        raceDate: record.raceDate,
        venueCode: record.venueCode,
        raceNo: record.raceNo,
      });
      syncDefenseMilestoneClaims();
    } else {
      trackEvent("reward_not_eligible", { record_id: record.id }, {
        raceDate: record.raceDate, venueCode: record.venueCode, raceNo: record.raceNo,
      });
    }
    save();
    return outcome;
  }

  function resultReviewEventPayload(analysis) {
    if (!analysis || Number(analysis.version) !== 1) return null;
    return {
      version: 1,
      result_combo: analysis.resultCombo || null,
      line_count: Number(analysis.lineCount) || 0,
      exact_hit_count: Number(analysis.exactHitCount) || 0,
      exact_order_hit: analysis.exactOrderHit === true,
      first_candidates: Array.isArray(analysis.firstCandidates) ? analysis.firstCandidates.slice(0, 6) : [],
      second_candidates: Array.isArray(analysis.secondCandidates) ? analysis.secondCandidates.slice(0, 6) : [],
      third_candidates: Array.isArray(analysis.thirdCandidates) ? analysis.thirdCandidates.slice(0, 6) : [],
      position_matches: Array.isArray(analysis.positionMatches) ? analysis.positionMatches.slice(0, 3) : [],
      matched_position_count: Number(analysis.matchedPositionCount) || 0,
      top3_coverage: Number(analysis.top3Coverage) || 0,
      self_basis: analysis.selfCheck?.basis || null,
      self_focus_boat: analysis.selfCheck?.focusBoat || null,
      self_confidence: analysis.selfCheck?.confidence || null,
      basis_metric_label: analysis.basisComparison?.metricLabel || null,
      winner_basis_value: analysis.basisComparison?.winnerValue ?? null,
      winner_basis_rank: analysis.basisComparison?.winnerRank || null,
      focus_basis_value: analysis.basisComparison?.focusValue ?? null,
      focus_basis_rank: analysis.basisComparison?.focusRank || null,
      focus_result_position: analysis.basisComparison?.focusResultPosition || null,
      finish_facts: (analysis.finishFacts || []).slice(0, 3).map((item) => ({
        position: Number(item.position) || null,
        boat_number: Number(item.boatNumber) || null,
        motor_value: item.facts?.motor?.value ?? null,
        motor_rank: item.facts?.motor?.rank || null,
        exhibition_value: item.facts?.exhibition?.value ?? null,
        exhibition_rank: item.facts?.exhibition?.rank || null,
        start_value: item.facts?.start?.value ?? null,
        start_rank: item.facts?.start?.rank || null,
        racer_value: item.facts?.racer?.value ?? null,
        racer_rank: item.facts?.racer?.rank || null,
      })),
      lines: (analysis.lineResults || []).slice(0, 30).map((item) => ({
        combo: String(item.combo || ""),
        exact: item.exact === true,
        position_matches: Array.isArray(item.positionMatches) ? item.positionMatches.slice(0, 3) : [],
      })),
    };
  }

  function settlementPayload(record, source) {
    return Object.assign(rewardEventPayload(record), {
      settlement_source: source,
      result_combo: record.resultCombo || null,
      result_review: resultReviewEventPayload(record.resultAnalysis),
      refund_b: Number(record.refundC) || 0,
      result_reflected_at: record.resultReflectedAt || null,
      result_latency_minutes: Number.isFinite(record.resultLatencyMinutes)
        ? record.resultLatencyMinutes
        : null,
      result_fetch_latency_minutes: Number.isFinite(record.resultFetchLatencyMinutes)
        ? record.resultFetchLatencyMinutes
        : null,
      result_delivery_seconds: Number.isFinite(record.resultDeliverySeconds)
        ? record.resultDeliverySeconds
        : null,
    });
  }

  function recordSettlement(record, source) {
    if (record.resultEventAt) return;
    if (record.payoutC > 0) {
      postLedger(record.status === "refunded" ? "refund" : "official_payout", record.payoutC, `settlement:${record.id}`, {
        label: record.status === "refunded"
          ? `${record.venue} ${record.raceNo}R 返還`
          : `${record.venue} ${record.raceNo}R 公式払戻`,
        recordId: record.id,
        venueCode: record.venueCode,
        raceNo: record.raceNo,
      });
    }
    record.resultEventAt = new Date().toISOString();
    trackEvent("result_settled", settlementPayload(record, source), {
      raceDate: record.raceDate,
      venueCode: record.venueCode,
      raceNo: record.raceNo,
    });
    evaluateReward(record);
  }

  const LIVE_RACE_FACT_FIELDS = Object.freeze([
    "nationalWinRate", "national2Rate", "national3Rate",
    "localWinRate", "local2Rate", "local3Rate",
    "averageStart", "flyingCount", "lateCount",
    "motorNumber", "motor2Rate", "motor3Rate",
    "boatPart", "boat2Rate", "boat3Rate", "exhibitionTime",
  ]);

  async function fetchLiveRaceFacts(date, force = false) {
    if (date !== C.jstDate()) return null;
    const basePath = "data/live-race-facts.json";
    const path = force ? `${basePath}?refresh=${Date.now()}` : basePath;
    try {
      const response = await fetch(path, { cache: "no-store" });
      if (!response.ok) return null;
      const overlay = await response.json();
      if (overlay?.date !== date || !Array.isArray(overlay?.races)) return null;
      return overlay;
    } catch (_) {
      return null;
    }
  }

  function applyLiveRaceFacts(dataset, overlay) {
    if (!dataset || !overlay || overlay.date !== dataset.date) return dataset;
    const venueMap = new Map(
      (dataset.venues || []).map((venueItem) => [String(venueItem.code || "").padStart(2, "0"), venueItem])
    );

    for (const liveRace of overlay.races || []) {
      const venueItem = venueMap.get(String(liveRace.venueCode || "").padStart(2, "0"));
      if (!venueItem) continue;
      const raceItem = (venueItem.races || []).find(
        (item) => Number(item.number) === Number(liveRace.raceNumber)
      );
      if (!raceItem) continue;

      if (liveRace.environment && typeof liveRace.environment === "object") {
        raceItem.environment = Object.assign({}, raceItem.environment || {}, liveRace.environment);
      }
      if (liveRace.carteSource && typeof liveRace.carteSource === "object") {
        raceItem.carteSource = Object.assign({}, raceItem.carteSource || {}, liveRace.carteSource);
      }

      const entryMap = new Map(
        (raceItem.entries || []).map((entry) => [Number(entry.boatNumber), entry])
      );
      for (const liveEntry of liveRace.entries || []) {
        const entry = entryMap.get(Number(liveEntry.boatNumber));
        if (!entry) continue;
        for (const field of LIVE_RACE_FACT_FIELDS) {
          const value = liveEntry[field];
          if (value !== null && value !== undefined && value !== "") {
            entry[field] = value;
          }
        }
      }
      raceItem.liveFactsAt = overlay.generatedAt || null;
    }

    dataset.source = Object.assign({}, dataset.source || {}, {
      liveRaceFactsAt: overlay.generatedAt || null,
    });
    return dataset;
  }

  function liveRaceFactRefreshInterval(raceItem, now = Date.now()) {
    const close = raceItem?.closeTime ? new Date(raceItem.closeTime).getTime() : NaN;
    if (!Number.isFinite(close)) return null;
    const delta = close - now;
    if (delta < -LIVE_RACE_FACT_DIRECT_GRACE_MS || delta > LIVE_RACE_FACT_DIRECT_WINDOW_MS) {
      return null;
    }
    if (delta <= 10 * 60 * 1000) return 30 * 1000;
    if (delta <= 45 * 60 * 1000) return 60 * 1000;
    return 2 * 60 * 1000;
  }

  function directRaceFactOverlay(payload) {
    if (!payload?.ok || !payload.date || !payload.venueCode || !payload.raceNo) return null;
    return {
      date: payload.date,
      generatedAt: payload.checkedAt || new Date().toISOString(),
      races: [{
        venueCode: payload.venueCode,
        raceNumber: Number(payload.raceNo),
        entries: Array.isArray(payload.entries) ? payload.entries : [],
        environment: payload.environment || {},
        carteSource: payload.carteSource || {},
      }],
    };
  }

  async function refreshCurrentRaceFacts(force = false) {
    if (!isFresh() || document.hidden) return false;
    if ((document.body.dataset.screen || "home") !== "race") return false;

    const venueItem = venue(S.venue);
    const raceItem = race(venueItem?.code, S.raceNo);
    if (!venueItem || !raceItem || (raceItem.entries || []).length !== 6) return false;

    const interval = liveRaceFactRefreshInterval(raceItem);
    if (interval == null) return false;

    const key = `${DATA.date}:${String(venueItem.code).padStart(2, "0")}:${Number(raceItem.number)}`;
    const now = Date.now();
    const lastChecked = liveRaceFactDirectCheckedAt.get(key) || 0;
    if (!force && now - lastChecked < interval) return false;
    if (liveRaceFactDirectInFlight.has(key)) return liveRaceFactDirectInFlight.get(key);

    const request = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(LIVE_RACE_FACT_EDGE_URL, {
          method: "POST",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "apikey": LIVE_RACE_FACT_EDGE_KEY,
          },
          body: JSON.stringify({
            date: DATA.date,
            venueCode: String(venueItem.code).padStart(2, "0"),
            raceNo: Number(raceItem.number),
          }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = await response.json();
        const overlay = directRaceFactOverlay(payload);
        if (!overlay) throw new Error(payload?.error || "invalid live race facts");
        applyLiveRaceFacts(DATA, overlay);
        liveRaceFactDirectCheckedAt.set(key, Date.now());

        const stillCurrent = (document.body.dataset.screen || "home") === "race"
          && String(S.venue).padStart(2, "0") === String(venueItem.code).padStart(2, "0")
          && Number(S.raceNo) === Number(raceItem.number);
        if (stillCurrent) renderRace();
        return true;
      } catch (error) {
        liveRaceFactDirectCheckedAt.set(key, Date.now());
        raceItem.liveFactsDirectErrorAt = new Date().toISOString();
        console.warn("MAMO BOAT 直前公式データ取得に失敗しました。静的データを維持します。", error);
        return false;
      } finally {
        clearTimeout(timer);
        liveRaceFactDirectInFlight.delete(key);
      }
    })();

    liveRaceFactDirectInFlight.set(key, request);
    return request;
  }

  function liveRaceFactStatusHtml(raceItem) {
    const close = raceItem?.closeTime ? new Date(raceItem.closeTime).getTime() : NaN;
    if (!Number.isFinite(close)) return "";
    const delta = close - Date.now();
    if (delta > 45 * 60 * 1000 || delta < -LIVE_RACE_FACT_DIRECT_GRACE_MS) return "";

    const checkedAt = raceItem.liveFactsAt || raceItem.carteSource?.previewFetchedAt || "";
    if (!checkedAt) {
      return '<div class="notice warn live-fact-status">直前公式データを確認中…</div>';
    }
    const checkedMs = new Date(checkedAt).getTime();
    const label = timeText(checkedAt);
    const age = Number.isFinite(checkedMs) ? Date.now() - checkedMs : Infinity;
    if (age <= 3 * 60 * 1000) {
      return `<div class="notice good live-fact-status">直前公式データ 最終確認 ${esc(label)}</div>`;
    }
    return `<div class="notice warn live-fact-status">直前公式データ 最終確認 ${esc(label)} / 再確認中…</div>`;
  }

  function awaitingProgram(v, date) {
    return !v.active && (v.schedulePending === true || v.event?.eventDate === date);
  }

  function fillPendingPrograms(dataset, supplement) {
    if (supplement?.date !== dataset.date) return;
    const available = new Map(supplement.venues.filter(v => v.active).map(v => [v.code, v]));
    dataset.venues = dataset.venues.map(v =>
      awaitingProgram(v, dataset.date) && available.has(v.code) ? available.get(v.code) : v
    );
  }

  let nameLookup;
  async function expandProgramNames(dataset) {
    // The B file reserves four characters. Only expand a matching registration and prefix.
    nameLookup ||= fetch("racer-names.json?v=20261215", { signal: globalThis.AbortSignal?.timeout?.(3000) })
      .then(response => response.ok ? response.json() : {}).catch(() => ({}));
    const names = await nameLookup;
    for (const venue of dataset.venues) for (const race of venue.races || []) {
      for (const entry of race.entries) {
        const prefix = String(entry.name).replace(/\s/g, "");
        const full = names?.[entry.racerNumber];
        if (prefix.length === 4 && typeof full === "string" && full.startsWith(prefix)) entry.name = full;
      }
    }
  }

  function refreshDelay() {
    return isFresh() && DATA.venues.some(venueSchedulePending) ? 30000 : 300000;
  }

  async function fetchDataset(date, force = false) {
    const current = date === C.jstDate();
    const candidates = current
      ? ["data/today.json", `data/${date}.json`]
      : [`data/${date}.json`];
    let lastError = null;
    let program = null;

    for (let index = 0; index < candidates.length; index += 1) {
      const basePath = candidates[index];
      const path = (force || current)
        ? `${basePath}?refresh=${Date.now()}-${index}`
        : basePath;
      try {
        const response = await fetch(path, { cache: "no-store", signal: globalThis.AbortSignal?.timeout?.(10000) });
        if (!response.ok) throw new Error(`HTTP ${response.status} ${path}`);
        const dataset = await response.json();
        if (dataset.date !== date) {
          throw new Error(`日付不一致 ${path}: expected=${date} actual=${dataset.date || "unknown"}`);
        }
        if (dataset.source?.type !== "official-lzh" || !C.validateDataset(dataset)) {
          throw new Error(`構造検証エラー ${path}`);
        }
        if (!current) return dataset;
        if (program) fillPendingPrograms(program, dataset);
        else program = dataset;
        if (!program.venues.some(v => awaitingProgram(v, date))) break;
      } catch (error) {
        lastError = error;
        if (index + 1 < candidates.length) {
          console.warn("MAMO BOAT today.jsonを採用できないため日付ファイルへフォールバックします。", error);
        }
      }
    }

    if (program) {
      if (liveLoaded) fillPendingPrograms(program, DATA);
      const [facts] = await Promise.all([fetchLiveRaceFacts(date, force), expandProgramNames(program)]);
      applyLiveRaceFacts(program, facts);
      return program;
    }
    throw lastError || new Error(`公式データを取得できませんでした: ${date}`);
  }

  async function loadOfficialData(force = false) {
    if (dataLoadPromise) return dataLoadPromise;
    dataLoadPromise = (async () => {
      dataError = "";
      const previousData = DATA;
      const hadValidData = liveLoaded && previousData?.source?.type === "official-lzh";
      try {
        DATA = await fetchDataset(C.jstDate(), force);
        liveLoaded = true;
        S.lastDataDate = DATA.date;
        save();
      } catch (error) {
        dataError = String(error && error.message || error);
        if (hadValidData) {
          DATA = previousData;
          liveLoaded = true;
        } else {
          DATA = unavailableDataset(dataError);
          liveLoaded = false;
        }
      }
      lastLoadAt = Date.now();
      await settleAllPending();
      renderAfterBackgroundUpdate();
      if ((document.body.dataset.screen || "home") === "race") {
        refreshCurrentRaceFacts(true);
      }
      return { ok: !dataError, error: dataError };
    })();
    try {
      return await dataLoadPromise;
    } finally {
      dataLoadPromise = null;
    }
  }

  async function settleAllPending() {
    const candidates = S.records.filter((record) =>
      record.raceDate && (
        !record.settled
        || record.resultPayoutsScope !== "all-official"
      )
    );
    const dates = [...new Set(
      candidates.map((record) => record.raceDate)
    )];
    let changed = false;
    const cache = liveLoaded ? { [DATA.date]: DATA } : {};
    for (const date of dates) {
      let dataset = cache[date];
      if (!dataset) {
        try {
          dataset = await fetchDataset(date);
          cache[date] = dataset;
        } catch (error) {
          continue;
        }
      }
      for (const record of candidates.filter((item) => item.raceDate === date)) {
        if (record.settled) {
          if (C.syncRecordOfficialPayouts?.(record, dataset)) changed = true;
          continue;
        }
        const result = C.settleRecord(record, dataset);
        if (!result.changed) continue;
        changed = true;
        recordSettlement(record, "automatic");
      }
    }
    if (changed) {
      save();
    }
  }

  function officialRaceUrl(page, code, number, date = DATA.date) {
    const raceDate = String(date || C.jstDate()).replaceAll("-", "");
    const venueCode = String(code || "").padStart(2, "0");
    return `https://www.boatrace.jp/owpc/pc/race/${page}?hd=${encodeURIComponent(raceDate)}&jcd=${encodeURIComponent(venueCode)}&rno=${encodeURIComponent(number)}`;
  }

  function officialUrl(code, number, date = DATA.date) {
    return officialRaceUrl("racelist", code, number, date);
  }

  function officialResultUrl(code, number, date = DATA.date) {
    return officialRaceUrl("raceresult", code, number, date);
  }

  function officialResultListUrl(code, date = DATA.date) {
    const raceDate = String(date || C.jstDate()).replaceAll("-", "");
    const venueCode = String(code || "").padStart(2, "0");
    return `https://www.boatrace.jp/owpc/pc/race/resultlist?hd=${encodeURIComponent(raceDate)}&jcd=${encodeURIComponent(venueCode)}`;
  }

  function officialOddsUrl(code, number, type = betType, date = DATA.date) {
    const pages = {
      trifecta: "odds3t",
      trio: "odds3f",
      exacta: "odds2tf",
      quinella: "odds2tf",
      wide: "oddsk",
      win: "oddstf",
      place: "oddstf",
    };
    return officialRaceUrl(pages[C.normalizeBetType(type)] || "odds3t", code, number, date);
  }

  function officialOddsLabel(type = betType) {
    const normalizedType = C.normalizeBetType(type);
    if (["exacta", "quinella"].includes(normalizedType)) return "2連単・2連複";
    if (["win", "place"].includes(normalizedType)) return "単勝・複勝";
    return C.BET_TYPES[normalizedType].label;
  }

  function durationText(milliseconds) {
    const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
    if (seconds >= 3600) {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      return `${hours}時間${minutes}分`;
    }
    if (seconds >= 60) {
      const minutes = Math.floor(seconds / 60);
      const rest = seconds % 60;
      return `${minutes}分${String(rest).padStart(2, "0")}秒`;
    }
    return `${seconds}秒`;
  }

  function raceStatusInfo(raceItem) {
    if (raceItem?.result) {
      return { key: "confirmed", label: "結果確定", detail: "公式成績反映済み" };
    }
    if (!raceItem?.closeTime) {
      return { key: "waiting", label: "時刻未取得", detail: "番組表を確認中" };
    }
    const remaining = new Date(raceItem.closeTime).getTime() - Date.now();
    if (isFresh() && remaining > 0) {
      return { key: "selling", label: "発売中", detail: `締切まで ${durationText(remaining)}` };
    }
    return { key: "closed", label: "締切済", detail: "公式結果の反映待ち" };
  }

  function raceStatusHtml(raceItem) {
    const status = raceStatusInfo(raceItem);
    return `<span>${status.label}</span><b>${status.detail}</b>`;
  }

  function racerUrl(racerNumber) {
    return `https://www.boatrace.jp/owpc/pc/data/racersearch/profile?toban=${encodeURIComponent(racerNumber)}`;
  }

  function openModal(html) {
    const modal = $("modal");
    const modalBg = $("modalBg");
    modal.innerHTML = html;
    const isAirBetReview = Boolean(modal.querySelector("[data-air-bet-review]"));
    modal.classList.toggle(
      "air-bet-review-modal",
      isAirBetReview
    );
    modalBg.classList.toggle("air-bet-review-bg", isAirBetReview);
    modalBg.classList.add("show");
    document.documentElement?.classList?.toggle("modal-open", true);
    document.body?.classList?.toggle("modal-open", true);
  }

  window.openMedalTopup = () => {
    const rows = [...S.ledger].reverse().slice(0, 12).map((item) => `<div class="ledger-row">
      <span>${esc(item.label || item.type)}<small>${timeText(item.at)}</small></span>
      <b class="${item.amount > 0 ? "plus" : "minus"}">${item.amount > 0 ? "+" : ""}${fmt(item.amount)}B</b>
    </div>`).join("");
    openModal(`<div class="medal-topup">
      <span class="kicker">B MEDAL BALANCE</span>
      <h2>Bメダル残高</h2>
      <div class="topup-balance"><span>現在の残高</span><strong>${fmt(S.coins)}B</strong></div>
      <p>Bは購入・換金・任意追加できません。AIR BETで減り、的中時は公式確定払戻と同額のBが加算されます。返還時は対象Bだけ戻り、外れた場合は戻りません。</p>
      <div class="notice warn topup-policy"><b>自動復活はありません。</b><br>日替わり・週替わり・再読み込みで残高はリセットされません。</div>
      <h3>最近のB履歴</h3><div class="wallet-ledger">${rows || '<p class="muted">履歴はまだありません。</p>'}</div>
      <button class="btn secondary full" type="button" onclick="closeModal()">閉じる</button>
    </div>`);
  };

  window.closeModal = () => {
    $("modalBg").classList.remove("show", "air-bet-review-bg");
    document.documentElement?.classList?.toggle("modal-open", false);
    document.body?.classList?.toggle("modal-open", false);
  };
  window.bgClose = (event) => {
    if (event.target.id === "modalBg") window.closeModal();
  };
  window.go = (id) => {
    // The 24-venue screen always opens from the actionable list. A filter the
    // user selected during the previous visit must not hide live venues when
    // they return from a race or tap the bottom navigation again.
    if (id === "venues") S.filter = "active";
    document.body.dataset.screen = id;
    document.querySelectorAll(".screen").forEach(
      (item) => item.classList.toggle("active", item.id === id)
    );
    document.querySelectorAll(".nav").forEach(
      (item) => item.classList.toggle("active", item.id === `nav-${id}`)
    );
    renderCurrent(id);
    if (id === "records") autoRefreshPendingResults();
    if (id === "race") refreshCurrentRaceFacts(true);
    if (id === "venues") window.dispatchEvent(new CustomEvent("mamo:venues-opened"));
    trackEvent("screen_view", { destination: id }, {
      venueCode: S.venue,
      raceNo: id === "race" ? S.raceNo : null,
      raceDate: id === "race" ? DATA.date : null,
    });
    window.scrollTo(0, 0);
  };
  function renderOnboard() {
    document.querySelectorAll("[data-onboard]").forEach((panel) => {
      panel.classList.toggle("active", Number(panel.dataset.onboard) === onboardStep);
    });
    document.querySelectorAll(".onboard-dots i").forEach((dot, index) => {
      dot.classList.toggle("active", index === onboardStep);
    });
  }
  window.openAirBetOnboarding = (sourceDetail = "campaign") => {
    if (S.accepted === true || hasAcceptedOnboarding()) {
      S.accepted = true;
      airBetOnboarding = false;
      $("onboard").classList.remove("show");
      save();
      window.go("home");
      return;
    }
    airBetOnboarding = true;
    onboardStep = 0;
    if ($("age")) $("age").checked = false;
    if ($("value")) $("value").checked = false;
    if ($("startBtn")) $("startBtn").disabled = true;
    $("onboard").classList.add("show");
    renderOnboard();
    trackEvent("screen_view", {
      destination: "air_bet_onboarding",
      source_detail: sourceDetail,
      ...window.MAMO_ATTRIBUTION,
    }, { screen: "onboarding" });
  };
  window.onboardNext = () => {
    onboardStep = Math.min(2, onboardStep + 1);
    renderOnboard();
  };
  window.onboardBack = () => {
    onboardStep = Math.max(0, onboardStep - 1);
    renderOnboard();
  };
  window.checkStart = () => {
    $("startBtn").disabled = !($("age").checked && $("value").checked);
  };
  window.startApp = () => {
    const shouldReturnHome = airBetOnboarding;
    airBetOnboarding = false;
    S.accepted = true;
    const consent = $("pilotConsentOnboard");
    if (consent) S.pilot.consent = consent.checked === true;
    trackEvent("onboarding_completed", {
      age_confirmed: true,
      b_medal_terms_confirmed: true,
      analytics_consent: S.pilot.consent,
      ...window.MAMO_ATTRIBUTION,
    });
    save();
    renderAll();
    if (shouldReturnHome) window.go("home");
    else window.scrollTo(0, 0);
  };

  function renderCurrent(id) {
    if (id === "home") renderHome();
    if (id === "venues") renderVenues();
    if (id === "race") renderRace();
    if (id === "records") renderRecords();
    if (id === "analysis") renderAnalysis();
    if (id === "settings") renderSettings();
  }

  function renderAfterBackgroundUpdate() {
    $("topCoins").textContent = `${fmt(S.coins)} B`;
    const id = document.body.dataset.screen || "home";
    // Preserve the article currently being read. Updated records are rendered
    // the next time the user explicitly opens the pressroom.
    if (id === "analysis") return;
    renderCurrent(id);
  }

  function isFresh() {
    return liveLoaded && DATA.date === C.jstDate();
  }

  function statusText() {
    const stats = DATA.quality?.stats || {};
    if (isFresh()) {
      const generated = DATA.generatedAt
        ? new Date(DATA.generatedAt).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })
        : "時刻不明";
      const results = stats.completedResultRaces
        ? ` / 結果 ${stats.completedResultRaces}R`
        : " / 結果待ち";
      return `公式公開データ ${stats.scheduleVenues || 0}場・${stats.scheduleRaces || 0}R・${stats.scheduleEntries || 0}艇${results} / ${generated}更新`;
    }
    if (liveLoaded) return `公式データは ${DATA.date} 分です。今日のB投票は停止中です。`;
    return `公式データを利用できないため、B投票を停止しています。${dataError ? ` ${dataError}` : ""}`;
  }

  function venueSchedulePending(item) {
    return isFresh() && awaitingProgram(item, DATA.date);
  }

  function vcard(item, compact = false) {
    const event = eventInfo(item);
    if (venueSchedulePending(item)) {
      const title = item.event?.scheduleTitle || (event.title !== "開催情報" ? event.title : "公式番組表を確認中");
      const favorite = S.favorites.includes(item.code);
      return `<article class="venue-card compact pending-card grade-${gradeClass(event.grade)}">
        <button class="venue-card-main" disabled aria-label="${esc(item.name)}の番組表は同期待ち">
          <div class="venue-compact-marker">${gradeBadge(item)}</div>
          <div class="venue-compact-name"><strong>${esc(item.name)}</strong><small>${esc(VENUE_ROMAJI[item.code] || "")}</small></div>
          <div class="event-title">${esc(title)}</div>
          <div class="event-meta"><span>開催情報あり・出走表未取得</span></div>
          <div class="venue-next"><span>同期確認中</span><strong>番組表待ち</strong></div>
        </button>
        <button class="favorite-star ${favorite ? "selected" : ""}" type="button" onclick="toggleFavorite('${item.code}',event)" aria-label="${esc(item.name)}をお気に入り${favorite ? "から外す" : "に追加"}">${favorite ? "★" : "☆"}</button>
      </article>`;
    }
    const progress = venueProgress(item);
    const night = venueIsNight(item);
    const stateClass = !item.active ? "inactive" : progress.finished ? "closed" : "active-card";
    let statusLabel = "本日開催なし";
    let statusValue = "—";
    if (item.active && progress.next) {
      statusLabel = `NEXT ${progress.next.number}R`;
      statusValue = timeText(progress.next.closeTime);
    } else if (item.active && progress.resultCount) {
      statusLabel = "結果反映";
      statusValue = `${progress.resultCount}/12R`;
    } else if (item.active) {
      statusLabel = "発売終了";
      statusValue = "結果待ち";
    }
    const favorite = S.favorites.includes(item.code);
    if (compact) {
      const isGeneral = event.grade === "GENERAL";
      const topMarker = item.active && !isGeneral
        ? gradeBadge(item)
        : `<span class="venue-time-icon ${night && item.active ? "night" : progress.finished ? "finished" : item.active ? "day" : "off"}">${night && item.active ? "☾" : progress.finished ? "✓" : item.active ? "☀" : "◌"}</span>`;
      const compactStatus = item.active && progress.next
        ? `<span>次 <b>${progress.next.number}R</b></span><strong>締切 ${timeText(progress.next.closeTime)}</strong><i>›</i>`
        : item.active && progress.resultCount
          ? `<span></span><strong>結果確定</strong><i>✓</i>`
          : item.active
            ? `<span></span><strong>発売終了</strong><i>×</i>`
            : `<span></span><strong>次回 —</strong><i></i>`;
      return `<article class="venue-card compact ${stateClass} grade-${gradeClass(event.grade)} ${night ? "is-night" : ""}">
        <button class="venue-card-main" ${item.active ? `onclick="openVenue('${item.code}')"` : "disabled"} aria-label="${esc(item.name)}${item.active ? "のレース一覧へ" : "は本日開催なし"}">
          <div class="venue-compact-marker">${topMarker}</div>
          <div class="venue-compact-name"><strong>${esc(item.name)}</strong><small>${esc(VENUE_ROMAJI[item.code] || "")}</small></div>
          <div class="venue-dayline">${item.active && isGeneral ? gradeBadge(item) : ""}<b>${item.active ? esc(event.dayLabel) : ""}</b></div>
          <div class="event-title">${item.active ? esc(event.title) : "開催予定なし"}</div>
          <div class="event-meta"><span>${item.active ? esc(eventPeriod(event)) : "—　—　—"}</span></div>
          <div class="venue-next">${compactStatus}</div>
        </button>
        <button class="favorite-star ${favorite ? "selected" : ""}" type="button" onclick="toggleFavorite('${item.code}',event)" aria-label="${esc(item.name)}をお気に入り${favorite ? "から外す" : "に追加"}">${favorite ? "★" : "☆"}</button>
      </article>`;
    }
    return `<article class="venue-card ${stateClass}">
      <button class="venue-card-main" ${item.active ? `onclick="openVenue('${item.code}')"` : "disabled"}>
        <div class="venue-top"><div><span class="venue-code">VENUE ${esc(item.code)}</span><strong class="venue-name">${esc(item.name)}</strong></div>${item.active ? gradeBadge(item) : '<span class="grade general">—</span>'}</div>
        <div class="event-title">${item.active ? esc(event.title) : "本日の公式開催なし"}</div>
        <div class="event-meta"><span>${item.active ? esc(event.dayLabel) : "NO RACE"}</span><span>${item.active ? esc(eventPeriod(event)) : ""}</span>${night && item.active ? '<span class="night-tag">NIGHT</span>' : ""}</div>
        <div class="venue-next"><span>${esc(statusLabel)}</span><strong>${esc(statusValue)}</strong></div>
      </button>
    </article>`;
  }

  function nextRaces() {
    if (!isFresh()) return [];
    const now = Date.now();
    return DATA.venues.flatMap((venueItem) => (venueItem.races || []).map(
      (raceItem) => ({
        venue: venueItem,
        race: raceItem,
        close: raceItem.closeTime ? new Date(raceItem.closeTime).getTime() : Infinity,
      })
    )).filter((item) => item.close > now).sort((a, b) => a.close - b.close).slice(0, 5);
  }

  function homeDateText(value) {
    if (!value) return "—";
    const [year, month, day] = String(value).split("-").map(Number);
    if (![year, month, day].every(Number.isFinite)) return String(value);
    const weekday = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][
      new Date(Date.UTC(year, month - 1, day)).getUTCDay()
    ];
    return `${year}.${String(month).padStart(2, "0")}.${String(day).padStart(2, "0")} ${weekday}`;
  }

  function homeVenueSort(left, right) {
    const gradeRank = { SG: 6, PG1: 5, G1: 4, G2: 3, G3: 2, GENERAL: 1 };
    const gradeDifference = (gradeRank[eventInfo(right).grade] || 0)
      - (gradeRank[eventInfo(left).grade] || 0);
    if (gradeDifference) return gradeDifference;
    const leftNext = venueProgress(left).next;
    const rightNext = venueProgress(right).next;
    if (!!leftNext !== !!rightNext) return leftNext ? -1 : 1;
    const leftClose = leftNext?.closeTime ? new Date(leftNext.closeTime).getTime() : Infinity;
    const rightClose = rightNext?.closeTime ? new Date(rightNext.closeTime).getTime() : Infinity;
    if (leftClose !== rightClose) return leftClose - rightClose;
    return String(left.code).localeCompare(String(right.code));
  }

  window.toggleFavorite = (code, event) => {
    event?.preventDefault();
    event?.stopPropagation();
    const current = new Set(S.favorites);
    if (current.has(code)) current.delete(code);
    else current.add(code);
    S.favorites = [...current];
    save();
    renderHome();
  };

  window.showVenueCommand = () => {
    S.homeFilter = "all";
    save();
    renderHome();
  };

  window.showFavorites = () => {
    S.homeFilter = "favorite";
    save();
    renderHome();
  };

  window.scrollToDeadlines = () => {
    document.querySelectorAll("[data-home-command]").forEach((button) => {
      button.classList.toggle("active", button.dataset.homeCommand === "deadline");
    });
    $("deadlineSection")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  window.setHomeFilter = (filter) => {
    if (!["all", "selling", "grade", "night", "favorite"].includes(filter)) return;
    S.homeFilter = filter;
    save();
    renderHome();
  };

  function renderHome() {
    $("dataStatus").className = `sync-strip ${isFresh() ? "good" : "warn"}`;
    $("dataStatus").textContent = statusText();
    $("homeDateText").textContent = homeDateText(DATA.date);
    $("homeSyncLabel").textContent = isFresh()
      ? "✓ 公式公開データ更新済み"
      : liveLoaded
        ? `△ ${DATA.date}分の公式データ`
        : "△ 公式公開データを確認中";
    const totals = C.savedTotals(S.records);
    $("coins").textContent = `${fmt(S.coins)} B`;
    $("topCoins").textContent = `${fmt(S.coins)} B`;
    $("homeCoins").textContent = `${fmt(S.coins)}B`;
    $("savedToday").textContent = `${fmt(totals.today)}円`;
    $("savedWeek").textContent = `${fmt(totals.week)}円`;
    $("savedMonth").textContent = `${fmt(totals.month)}円`;
    const active = DATA.venues.filter((item) => item.active).sort(homeVenueSort);
    const pending = DATA.venues.filter(venueSchedulePending).sort(homeVenueSort);
    $("activeCount").textContent = `${active.length + pending.length}場 / ${active.reduce((sum, item) => sum + (item.races?.length || 0), 0)}R${pending.length ? ` / 同期待ち${pending.length}場` : ""}`;
    if (pending.length) $("homeSyncLabel").textContent = `△ 番組表同期待ち ${pending.length}場`;
    document.querySelectorAll("[data-home-filter]").forEach((button) => {
      button.classList.toggle("active", button.dataset.homeFilter === S.homeFilter);
    });
    document.querySelectorAll("[data-home-command]").forEach((button) => {
      const command = S.homeFilter === "favorite" ? "favorite" : "venues";
      button.classList.toggle("active", button.dataset.homeCommand === command);
    });
    const scheduled = [...active, ...pending].sort(homeVenueSort);
    let visible = [...scheduled, ...DATA.venues.filter((item) => !item.active && !venueSchedulePending(item))];
    if (S.homeFilter === "selling") visible = active.filter((item) => !!venueProgress(item).next);
    if (S.homeFilter === "grade") visible = scheduled.filter((item) => eventInfo(item).grade !== "GENERAL");
    if (S.homeFilter === "night") visible = scheduled.filter(venueIsNight);
    if (S.homeFilter === "favorite") visible = DATA.venues.filter((item) => S.favorites.includes(item.code));
    $("homeVenues").innerHTML = visible.length
      ? visible.map((item) => vcard(item, true)).join("")
      : `<div class="card muted empty-home">${S.homeFilter === "favorite" ? "☆を押すと、お気に入りの開催場をここに表示します。" : "該当する公式開催データはありません。"}</div>`;
    $("aiMemo").textContent = aiText();
    renderHomePressTeaser();
    const upcoming = nextRaces();
    $("nextRaces").innerHTML = upcoming.length
      ? upcoming.map((item) => `<article class="deadline-card">
          <div class="deadline-top"><h3>${esc(item.venue.name)} ${item.race.number}R</h3><span class="deadline-time">${timeText(item.race.closeTime)}</span></div>
          <p>${esc(eventInfo(item.venue).title)} / ${esc(item.race.name || "")}</p>
          <div class="deadline-count" data-countdown="${item.close}">締切まで ${durationText(item.close - Date.now())}</div>
          <button class="btn secondary full" style="margin-top:8px" onclick="jumpRace('${item.venue.code}',${item.race.number})">${item.race.number}Rへ進む →</button>
        </article>`).join("")
      : `<div class="card muted">${isFresh() ? "この後の締切はありません。" : "今日の実データ同期待ちです。"}</div>`;
    $("settledNotice").innerHTML = "";
  }

  window.setFilter = (filter) => {
    S.filter = filter;
    save();
    renderVenues();
  };

  function renderVenues() {
    $("dataDate").textContent = DATA.date;
    document.querySelectorAll(".filter[data-filter]").forEach(
      (button) => button.classList.toggle("active", button.dataset.filter === S.filter)
    );
    const container = $("venueList");
    const fresh = isFresh();
    const state = fresh ? "ready" : lastLoadAt ? "unavailable" : "loading";
    const active = fresh ? DATA.venues.filter((item) => item.active) : [];
    const pending = fresh ? DATA.venues.filter(venueSchedulePending) : [];
    container.dataset.scheduleState = state;
    container.dataset.activeCount = fresh ? String(active.length + pending.length) : "";
    container.dataset.pendingCount = fresh ? String(pending.length) : "";
    container.dataset.offCount = fresh ? String(DATA.venues.length - active.length - pending.length) : "";
    container.dataset.liveCount = fresh ? String(active.filter((item) => !!venueProgress(item).next).length) : "";
    if (!fresh) {
      $("dataDate").textContent = C.jstDate();
      container.innerHTML = `<div class="card muted" style="grid-column:1/-1"><b>${state === "loading" ? "本日の開催データを取得中" : "本日の開催データが未反映です"}</b><p>開催状況は未確認です。開催なしという意味ではありません。</p><button class="btn secondary full" onclick="reloadData(this)">最新情報に更新</button></div>`;
    } else {
      const list = S.filter === "active" ? [...active, ...pending]
        : S.filter === "off" ? DATA.venues.filter((item) => !item.active && !venueSchedulePending(item))
        : DATA.venues;
      container.innerHTML = list.length
        ? list.map((item) => vcard(item, true)).join("")
        : '<div class="card muted" style="grid-column:1/-1">該当する開催場はありません。</div>';
    }
    window.MAMO_VENUE_LIVE_PRIORITY?.refresh();
  }

  window.openVenue = (code) => {
    S.venue = code;
    S.raceNo = preferredRaceNumber(venue(code));
    resetBuilder();
    trackEvent("venue_opened", { source: "venue-list" }, {
      raceDate: DATA.date,
      venueCode: code,
      raceNo: S.raceNo,
    });
    save();
    window.go("race");
  };
  window.openVenueSwitcher = () => {
    const activeVenues = DATA.venues.filter((item) => item.active);
    openModal(`<div class="venue-switcher"><span class="kicker">VENUE SELECT</span><h2>開催場を切り替える</h2>
      <p>場を選ぶと、発売中の次レース（終了後は最新結果）へ移動します。</p>
      <div class="venue-switch-grid">${activeVenues.map((item) => {
        const event = eventInfo(item);
        const progress = venueProgress(item);
        const status = progress.next
          ? `${progress.next.number}R　締切 ${timeText(progress.next.closeTime)}`
          : `本日終了　結果 ${progress.resultCount}/${item.races.length}R`;
        return `<button type="button" class="venue-switch-card ${item.code === S.venue ? "current" : ""}" onclick="switchVenueFromRace('${item.code}')">
          <span>${esc(item.code)} / ${esc(VENUE_ROMAJI[item.code] || "")}</span>
          <strong>${esc(item.name)} ${item.code === S.venue ? "✓" : ""}</strong>
          <small>${esc(event.gradeLabel)}・${esc(status)}</small>
        </button>`;
      }).join("")}</div>
      <button class="btn secondary full" type="button" onclick="closeModal();go('venues')">全国24場の一覧を見る</button>
      <button class="btn ghost full" type="button" onclick="closeModal()">閉じる</button></div>`);
  };
  window.switchVenueFromRace = (code) => {
    const selected = venue(code);
    if (!selected?.active) return;
    S.venue = code;
    S.raceNo = preferredRaceNumber(selected);
    resetBuilder();
    trackEvent("venue_opened", { source: "venue-switcher" }, {
      raceDate: DATA.date,
      venueCode: code,
      raceNo: S.raceNo,
    });
    save();
    window.closeModal();
    renderRace();
    refreshCurrentRaceFacts(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  window.jumpRace = (code, number) => {
    S.venue = code;
    S.raceNo = number;
    resetBuilder();
    trackEvent("race_opened", { source: "deadline" }, {
      raceDate: DATA.date,
      venueCode: code,
      raceNo: number,
    });
    save();
    window.go("race");
  };
  window.selectRace = (number) => {
    S.raceNo = number;
    resetBuilder();
    trackEvent("race_opened", { source: "race-tabs" }, {
      raceDate: DATA.date,
      venueCode: S.venue,
      raceNo: number,
    });
    save();
    renderRace();
    refreshCurrentRaceFacts(true);
  };

  function closeState(raceItem) {
    return isFresh()
      && !!raceItem.closeTime
      && raceItem.entries?.length === 6
      && Date.now() < new Date(raceItem.closeTime).getTime();
  }

  function renderRace() {
    let venueItem = venue(S.venue);
    if (!venueItem?.active) {
      venueItem = DATA.venues.find((item) => item.active);
      if (venueItem) {
        S.venue = venueItem.code;
        S.raceNo = preferredRaceNumber(venueItem);
      }
    }
    if (!venueItem) {
      $("raceView").innerHTML = '<div class="card notice warn">本日の公式開催データがありません。B投票は停止中です。</div>';
      return;
    }
    const raceItem = race(venueItem.code, S.raceNo) || venueItem.races?.[0];
    if (!raceItem) {
      $("raceView").innerHTML = '<div class="card notice warn">番組表データが完全ではないため、B投票を停止しています。</div>';
      return;
    }
    S.raceNo = raceItem.number;
    const now = Date.now();
    const venueRaces = Array.isArray(venueItem.races) ? venueItem.races : [];
    const chips = venueRaces.map((item) => {
      const closed = !!item.closeTime && now >= new Date(item.closeTime).getTime();
      const confirmed = !!item.result;
      return `<button class="racechip ${closed ? "closed" : ""} ${confirmed ? "confirmed" : ""} ${item.number === raceItem.number ? "active" : ""}"
        data-race-chip="${item.number}" data-close="${item.closeTime ? new Date(item.closeTime).getTime() : ""}"
        title="${closed ? "締切済み・結果閲覧" : `締切 ${timeText(item.closeTime)}`}"
        onclick="selectRace(${item.number})">${item.number}R</button>`;
    }).join("");
    const entriesList = Array.isArray(raceItem.entries) ? raceItem.entries : [];
    const legacyEntries = entriesList.length === 6
      ? `<details class="race-racer-details race-racer-details-source"><summary><span><b>選手詳細</b><small>級別・支部・年齢・体重・M/B</small></span><span class="race-racer-count">6艇</span></summary><div class="boats">${entriesList.map((entry) => `<div class="boat" aria-label="${esc(entry.name)}選手"
      data-racer-class="${esc(entry.class || "")}" data-motor-number="${esc(entry.motorNumber || "")}" data-boat-part="${esc(entry.boatPart || "")}">
      <div class="num b${entry.boatNumber}">${entry.boatNumber}</div>
      <div><b>${esc(entry.name)}</b><div class="tiny">${entry.racerNumber} ${esc(entry.branch || "")}${entry.age ? ` / ${entry.age}歳` : ""}${entry.weight ? ` / ${entry.weight}kg` : ""}</div></div>
      <div><b class="tiny">${esc(entry.class || "")}</b><div class="tiny">${entry.motorNumber ? `M${entry.motorNumber}` : ""}${entry.boatPart ? ` / B${entry.boatPart}` : ""}</div><div class="racerlinkhint">公式情報 ↗</div></div>
    </div>`).join("")}</div></details>`
      : '<div class="notice warn">番組表を取得中です。6艇の公式データが揃うまでAIR BETを停止しています。</div>';
    const factSummary = entriesList.length === 6
      ? window.MAMO_RACE_FACT_SUMMARY?.render?.({
          venueCode: venueItem.code,
          venueName: venueItem.name,
          raceNumber: raceItem.number,
          closeTime: raceItem.closeTime,
          entries: entriesList,
          environment: raceItem.environment || {},
          carteSource: raceItem.carteSource || {},
        }) || ""
      : "";
    const entries = factSummary ? `${factSummary}${legacyEntries}` : legacyEntries;
    const open = closeState(raceItem);
    lastRenderedRaceOpen = open;
    const raceStatus = raceStatusInfo(raceItem);
    const event = eventInfo(venueItem);
    $("raceView").innerHTML = `<div class="race-path"><span>開催場</span><b>›</b><button class="race-path-venue" type="button" onclick="openVenueSwitcher()">${esc(venueItem.name)}⌄</button><b>›</b><span>${raceItem.number}R</span><b>›</b><span>出走表</span><b>›</b><span>AIR BET</span></div>
      <div class="event-banner">
        ${gradeBadge(venueItem)}
        <h1>${esc(event.title)}</h1>
        <p><button class="event-venue-switch" type="button" onclick="openVenueSwitcher()">${esc(venueItem.name)}⌄</button> / ${esc(event.dayLabel)} / ${esc(eventPeriod(event))}${venueIsNight(venueItem) ? " / NIGHT" : ""}</p>
      </div>
      <div class="racechips">${chips}</div>
      <div class="panel raceboard">
        <div class="raceheadline"><div><div class="eyebrow">公式公開番組表を反映</div>
        <div class="racename"><button class="race-venue-button" type="button" onclick="openVenueSwitcher()">${esc(venueItem.name)}⌄</button> <strong>${raceItem.number}R</strong> <span>${esc(raceItem.name || "")}</span></div>
        <div class="tiny">電話投票締切予定 ${timeText(raceItem.closeTime)} ※変更される場合があります</div></div>
        <div id="raceStatusPanel" class="raceclock ${raceStatus.key}">${raceStatusHtml(raceItem)}</div></div>
        ${resultHtml(raceItem)}
        ${liveRaceFactStatusHtml(raceItem)}
        ${entries}
        <div class="source-note">参考オッズは締切45分前から約15分周期で取得するスナップショットです。取得時刻を確認してください。表示内容は参考情報です。</div>
      </div>
      <div class="section-head small"><div><span class="section-number">B</span><h2>AIR BET</h2><small>Bメダル仮想投票</small></div><span class="section-meta">公式7舟券種</span></div>
      <div class="panel betdesk">${open
        ? builderShell()
        : isFresh()
          ? '<div class="notice warn">公式締切時刻を過ぎています。新規B投票はできません。</div>'
          : '<div class="notice warn">今日の検証済み公式データではないため、新規B投票を停止しています。</div>'}</div>`;
    if (open) renderBuilder();
  }

  function updateTimeDisplays() {
    document.querySelectorAll("[data-countdown]").forEach((element) => {
      const remaining = Number(element.dataset.countdown) - Date.now();
      element.textContent = remaining > 0
        ? `締切まで ${durationText(remaining)}`
        : "締切済";
    });
    document.querySelectorAll("[data-race-chip][data-close]").forEach((button) => {
      const close = Number(button.dataset.close);
      if (close) button.classList.toggle("closed", Date.now() >= close);
    });

    const venueItem = venue(S.venue);
    const raceItem = race(venueItem?.code, S.raceNo);
    if (!raceItem) return;
    const currentlyOpen = closeState(raceItem);
    if (lastRenderedRaceOpen === true && !currentlyOpen) {
      renderRace();
      return;
    }
    const panel = $("raceStatusPanel");
    if (panel) {
      const status = raceStatusInfo(raceItem);
      panel.className = `raceclock ${status.key}`;
      panel.innerHTML = raceStatusHtml(raceItem);
    }
  }

  function resultHtml(raceItem) {
    if (!raceItem.result) return "";
    const finish = (raceItem.result.finish || []).slice(0, 3)
      .map((item) => item.boatNumber).join("-");
    const payouts = PAYOUT_DISPLAY_ORDER.flatMap((type) =>
      C.payoutList(raceItem.result, type)
    );
    const notEstablished = (raceItem.result.notEstablishedTypes || []).map(
      (type) => C.BET_TYPES[C.normalizeBetType(type)].label
    );
    if (raceItem.result.payoutStatus === "notEstablished" && !payouts.length) {
      return '<div class="notice warn" style="margin-top:9px"><b>舟券 不成立</b><br>このレースのB投票額は、公式競走成績の反映後に自動返還されます。</div>';
    }
    if (!payouts.length) {
      return `<div class="notice" style="margin-top:9px"><b>実着順 ${finish || "集計中"}</b><br>公式払戻の確定待ちです。</div>`;
    }
    return `<div class="notice good resultboard" style="margin-top:9px"><b>実着順 ${finish || "確定"}</b><span class="data-source">公式確定結果</span>
      <details style="margin-top:6px"><summary><b>確定払戻（7舟券種）</b></summary>${payouts.map(
        (item) => `<br>${C.BET_TYPES[item.betType].label} ${item.combination} / ${fmt(item.payout)}円${item.popularity ? ` / ${item.popularity}番人気` : ""}`
      ).join("")}${notEstablished.length ? `<br>不成立・返還：${notEstablished.map(esc).join("・")}` : ""}</details></div>`;
  }

  function builderShell() {
    return `<div class="bettypebar">${BET_ORDER.map((type) =>
      `<button id="type-${type}" class="bettypebtn" onclick="setBetType('${type}')">${C.BET_TYPES[type].label}</button>`
    ).join("")}</div>
    <div id="betGuide" class="notice betguide"></div>
    <div id="modeTabs" class="bet-tabs"></div><div id="builder"></div>
    <div class="air-bet-feedback">
      <div id="selectionOddsPreview" class="added-notice" aria-live="polite"></div>
      <div id="addedNotice" class="added-notice" aria-live="polite"></div>
    </div>
    <div class="air-bet-selection-footer">
      <span id="cartCount" role="status" aria-label="追加済みの買い目">0点</span>
      <button id="reviewBetButton" data-mamo-final-review="1" class="btn teal full air-bet-review-button" type="button" onclick="reviewBet()" disabled>買い目・金額を確認する</button>
    </div>`;
  }

  function allowedModes(type = betType) {
    if (C.BET_TYPES[type].picks === 1) return ["normal"];
    if (type === "wide") return ["normal", "box"];
    return ["normal", "box", "form"];
  }

  function resetSelections() {
    const picks = C.BET_TYPES[betType].picks;
    normal = Array(picks).fill(null);
    box = new Set();
    form = Array.from({ length: picks }, () => new Set());
  }

  function resetBuilder() {
    draftGeneration += 1;
    selectionRevision += 1;
    activeAddRequest = 0;
    addRequestInFlight = false;
    selectionOddsAbort?.abort?.();
    selectionOddsAbort = null;
    selectionOddsRequestKey = "";
    betType = "trifecta";
    mode = "normal";
    resetSelections();
    cart = [];
  }

  window.setBetType = (nextType) => {
    if (!C.BET_TYPES[nextType]) return;
    betType = nextType;
    mode = "normal";
    selectionRevision += 1;
    resetSelections();
    renderBuilder();
  };

  window.setMode = (nextMode) => {
    if (!allowedModes().includes(nextMode)) return;
    mode = nextMode;
    selectionRevision += 1;
    resetSelections();
    renderBuilder();
  };

  function positionLabel(index, spec) {
    if (spec.picks === 1) return betType === "place" ? "2着以内" : "1着";
    return spec.ordered ? `${index + 1}着` : `${index + 1}艇目（順不同）`;
  }

  const AIR_BET_RENDERED_EVENT = "mamo:air-bet-rendered";
  function notifyAirBetRendered() {
    if (typeof window.dispatchEvent !== "function" || typeof CustomEvent !== "function") return;
    window.dispatchEvent(new CustomEvent(AIR_BET_RENDERED_EVENT));
  }

  function renderBuilder() {
    if (!$("builder")) return;
    const spec = C.BET_TYPES[betType];
    BET_ORDER.forEach(
      (type) => $(`type-${type}`)?.classList.toggle("active", type === betType)
    );
    const venueItem = venue(S.venue);
    const raceItem = race(venueItem?.code, S.raceNo);
    const oddsSnapshot = raceOddsType(raceItem, betType);
    const oddsCount = Object.keys(oddsSnapshot?.values || {}).length;
    const oddsTimeLabel = oddsSnapshot?.timeSource === "fetched" ? "取得" : "更新";
    $("betGuide").innerHTML = `<div><b>${spec.label}</b>：${BET_GUIDES[betType]}。1点100Bから、100B単位。</div>
      ${oddsCount ? `<div class="odds-snapshot available"><div><span>参考オッズ</span><strong>${timeText(oddsSnapshot.updatedAt || oddsSnapshot.fetchedAt)} ${oddsTimeLabel}</strong></div><p>${esc(spec.label)} ${oddsCount}通りを取得済み。締切45分前から約15分周期で更新します。</p></div>`
        : `<div class="odds-snapshot pending"><div><span>参考オッズ</span><strong>準備中</strong></div><p>締切45分前から約15分周期で取得します。未取得の場合は次回の更新をお待ちください。</p></div>`}
      <div class="odds-caution">表示倍率はリアルタイム・確定値ではありません。更新後に変動する場合があります。</div>`;
    const modes = allowedModes();
    $("modeTabs").style.gridTemplateColumns = `repeat(${modes.length},1fr)`;
    $("modeTabs").innerHTML = modes.map((item) =>
      `<button id="bt-${item}" class="bet-tab ${item === mode ? "active" : ""}" onclick="setMode('${item}')">${MODE_LABELS[item]}</button>`
    ).join("");
    let html = "";
    if (mode === "normal") {
      html = Array.from({ length: spec.picks }, (_, index) => `<div class="rank"><h3>${positionLabel(index, spec)}</h3><div class="betgrid">${[1, 2, 3, 4, 5, 6].map(
        (boat) => `<button id="n-${index}-${boat}" class="pick b${boat}" onclick="pickNormal(${index},${boat})">${boat}</button>`
      ).join("")}</div></div>`).join("")
        + '<button class="btn secondary full add-current-draft" type="button" data-add-current="normal" onclick="addNormal()" disabled>＋ 買い目に追加</button>';
    } else if (mode === "box") {
      html = `<div class="rank"><h3>BOX（${spec.picks}艇以上）</h3><div class="betgrid">${[1, 2, 3, 4, 5, 6].map(
        (boat) => `<button id="b-${boat}" class="pick b${boat}" onclick="pickBox(${boat})">${boat}</button>`
      ).join("")}</div></div><button class="btn secondary full add-current-draft" type="button" data-add-current="box" onclick="addBox()" disabled>＋ 買い目に追加</button>`;
    } else {
      html = Array.from({ length: spec.picks }, (_, index) => `<div class="rank"><h3>${spec.ordered ? `${index + 1}着候補` : `${index + 1}艇目候補`}</h3><div class="betgrid">${[1, 2, 3, 4, 5, 6].map(
        (boat) => `<button id="f-${index}-${boat}" class="pick b${boat}" onclick="pickForm(${index},${boat})">${boat}</button>`
      ).join("")}</div></div>`).join("")
        + '<button class="btn secondary full add-current-draft" type="button" data-add-current="form" onclick="addForm()" disabled>＋ 買い目に追加</button>';
    }
    $("builder").innerHTML = html;
    refreshBuilder();
    renderCart();
    notifyAirBetRendered();
  }

  window.pickNormal = (index, boat) => {
    if (normal[index] === boat) {
      normal[index] = null;
      selectionRevision += 1;
      refreshBuilder();
      return;
    }
    normal.forEach((value, other) => {
      if (other !== index && value === boat) normal[other] = null;
    });
    normal[index] = boat;
    selectionRevision += 1;
    refreshBuilder();
  };
  window.pickBox = (boat) => {
    if (box.has(boat)) box.delete(boat);
    else box.add(boat);
    selectionRevision += 1;
    refreshBuilder();
  };
  window.pickForm = (index, boat) => {
    if (form[index].has(boat)) form[index].delete(boat);
    else form[index].add(boat);
    selectionRevision += 1;
    refreshBuilder();
  };

  function currentSelectionComplete() {
    const spec = C.BET_TYPES[betType];
    if (mode === "normal") return normal.length === spec.picks && normal.every(Boolean);
    if (mode === "box") return box.size >= spec.picks;
    return form.length === spec.picks
      && form.every((items) => items.size > 0)
      && D.expandFormation(form).length > 0;
  }

  function syncSelectionReferenceOdds() {
    const notice = $("selectionOddsPreview");
    const venueItem = venue(S.venue);
    const raceItem = race(venueItem?.code, S.raceNo);
    if (!notice || mode !== "normal" || !currentSelectionComplete() || !raceItem) {
      selectionOddsAbort?.abort?.();
      selectionOddsAbort = null;
      selectionOddsRequestKey = "";
      if (notice) {
        notice.className = "added-notice";
        setText(notice, "");
      }
      return;
    }

    const combination = C.canonicalCombo(normal, betType);
    const localReference = referenceOdds(raceItem, betType, normal);
    notice.className = "added-notice show reference-odds-preview";
    setText(notice, localReference?.value
      ? `選択中 ${combination} / 参考オッズ ${localReference.value}倍`
      : `選択中 ${combination} / 参考オッズを確認中…`);

    const requestKey = `${DATA.date}:${venueItem.code}:${raceItem.number}:${betType}:${combination}`;
    if (requestKey === selectionOddsRequestKey) return;
    selectionOddsRequestKey = requestKey;
    selectionOddsAbort?.abort?.();
    selectionOddsAbort = typeof AbortController === "function" ? new AbortController() : null;
    fetch("https://mihicuoijitluvrufsoj.supabase.co/functions/v1/boatrace-odds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: DATA.date,
        venueCode: venueItem.code,
        raceNo: raceItem.number,
        betType,
      }),
      ...(selectionOddsAbort ? { signal: selectionOddsAbort.signal } : {}),
    }).then((response) => response.ok ? response.json() : null).then((payload) => {
      if (selectionOddsRequestKey !== requestKey) return;
      const liveValue = payload?.ok && payload.status === "available"
        ? payload.odds?.values?.[combination]
        : null;
      if (liveValue != null && liveValue !== "") {
        setText(notice, `選択中 ${combination} / 参考オッズ ${liveValue}倍`);
      } else if (!localReference?.value) {
        setText(notice, `選択中 ${combination} / 参考オッズ未取得（追加時に再確認します）`);
      }
    }).catch((error) => {
      if (error?.name !== "AbortError" && selectionOddsRequestKey === requestKey && !localReference?.value) {
        setText(notice, `選択中 ${combination} / 参考オッズ未取得（追加時に再確認します）`);
      }
    });
  }

  function syncAddButton() {
    const button = $("builder")?.querySelector?.("[data-add-current]");
    if (!button) return;
    const complete = currentSelectionComplete();
    const disabled = !complete || addRequestInFlight;
    if (button.disabled !== disabled) button.disabled = disabled;
    setText(button, addRequestInFlight ? "参考オッズを取得中…" : "＋ 買い目に追加");
  }

  function showAddedNotice(added, duplicates) {
    const notice = $("addedNotice");
    if (!notice) return;
    const duplicateNames = duplicates.slice(0, 3).map((line) => line.combination).join("、");
    const duplicateLabel = duplicates.length > 3
      ? `${duplicateNames} ほか${duplicates.length - 3}点`
      : duplicateNames;
    notice.className = `added-notice ${added.length ? "show" : "duplicate"}`;
    if (added.length && duplicates.length) {
      notice.textContent = `${added.length}点追加しました。${duplicateLabel} はすでに追加されています。`;
    } else if (added.length) {
      notice.textContent = `${added.length}点追加しました。続けて別の買い目を選べます。`;
    } else {
      notice.textContent = `${duplicateLabel || "同じ買い目"} はすでに追加されています。`;
    }
  }

  async function addCombos(combos) {
    if (addRequestInFlight) return 0;
    const requestType = betType;
    const requestMode = mode;
    const requestGeneration = draftGeneration;
    const requestSelectionRevision = selectionRevision;
    const requestId = ++addRequestSerial;
    activeAddRequest = requestId;
    addRequestInFlight = true;
    syncAddButton();
    syncTrayUI();

    const canonicalCombos = combos.map(
      (combo) => C.canonicalCombo(combo, requestType).split("-").map(Number)
    );
    const raceItem = race(S.venue, S.raceNo);
    let liveOdds = null;

    let liveOddsTimeout = null;
    const liveOddsController = typeof AbortController === "function" ? new AbortController() : null;
    try {
      const liveOddsRequest = fetch(
        "https://mihicuoijitluvrufsoj.supabase.co/functions/v1/boatrace-odds",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            date: DATA.date,
            venueCode: S.venue,
            raceNo: S.raceNo,
            betType: requestType,
          }),
          ...(liveOddsController ? { signal: liveOddsController.signal } : {}),
        }
      );
      const oddsResponse = await Promise.race([
        liveOddsRequest,
        new Promise((resolve) => {
          liveOddsTimeout = setTimeout(() => {
            liveOddsController?.abort();
            resolve(null);
          }, 1800);
        }),
      ]);

      if (oddsResponse?.ok) {
        const oddsPayload = await oddsResponse.json();

        if (
          oddsPayload?.ok &&
          oddsPayload.status === "available" &&
          oddsPayload.odds?.values
        ) {
          liveOdds = oddsPayload.odds;
        }
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.warn("リアルタイム倍率の取得に失敗しました", error);
      }
    } finally {
      if (liveOddsTimeout !== null) clearTimeout(liveOddsTimeout);
    }
    try {
      if (requestGeneration !== draftGeneration) return 0;
      const candidates = canonicalCombos.map((canonical) => {
        const liveValue = liveOdds?.values?.[canonical.join("-")];
        const reference = liveValue != null
          ? {
            value: liveValue,
            updatedAt: liveOdds.updatedAt || liveOdds.fetchedAt || new Date().toISOString(),
            timeSource: "fetched",
          }
          : referenceOdds(raceItem, requestType, canonical);
        return {
          betType: requestType,
          mode: requestMode,
          combination: canonical.join("-"),
          amount: null,
          referenceOdds: reference?.value ?? null,
          oddsFetchedAt: reference?.updatedAt || null,
          oddsSource: reference ? "official-snapshot" : null,
          oddsTimeSource: reference?.timeSource || null,
        };
      });
      const result = D.appendUnique(cart, candidates);
      cart = result.lines;
      showAddedNotice(result.added, result.duplicates);
      if (result.added.length && selectionRevision === requestSelectionRevision) {
        resetSelections();
        selectionRevision += 1;
        refreshBuilder();
      }
      renderCart();
      return result.added.length;
    } finally {
      if (activeAddRequest === requestId) {
        activeAddRequest = 0;
        addRequestInFlight = false;
        syncAddButton();
        syncTrayUI();
      }
    }
  }

  window.addNormal = () => {
    if (!normal.every(Boolean)) {
      alert(`${C.BET_TYPES[betType].picks}艇を選択してください。`);
      return Promise.resolve(0);
    }
    return addCombos([[...normal]]);
  };

  window.addBox = () => {
    const spec = C.BET_TYPES[betType];
    const boats = [...box];
    if (boats.length < spec.picks) {
      alert(`${spec.picks}艇以上選択してください。`);
      return Promise.resolve(0);
    }
    return addCombos(D.expandBox(boats, spec.picks, spec.ordered));
  };
  window.addForm = () => {
    if (form.some((items) => !items.size)) {
      alert("各候補を選択してください。");
      return Promise.resolve(0);
    }
    const combinations = D.expandFormation(form);
    if (!combinations.length) {
      alert("同じ艇を重ねず、成立する組み合わせを選択してください。");
      return Promise.resolve(0);
    }
    return addCombos(combinations);
  };

  function refreshBuilder() {
    for (let index = 0; index < C.BET_TYPES[betType].picks; index += 1) {
      for (let boat = 1; boat <= 6; boat += 1) {
        const normalButton = $(`n-${index}-${boat}`);
        if (normalButton) {
          normalButton.classList.toggle("sel", normal[index] === boat);
          normalButton.classList.toggle("dim", normal.includes(boat) && normal[index] !== boat);
        }
        $(`f-${index}-${boat}`)?.classList.toggle("sel", form[index].has(boat));
      }
    }
    for (let boat = 1; boat <= 6; boat += 1) {
      $(`b-${boat}`)?.classList.toggle("sel", box.has(boat));
    }
    syncAddButton();
    syncTrayUI();
    syncSelectionReferenceOdds();
  }

  function normalizeStake(value) {
    return D.normalizeAmount(value) || 0;
  }

  function lineCombination(line) {
    return D.normalizeCombination(line?.combination ?? line?.combo).split("-").filter(Boolean).map(Number);
  }

  function lineCombinationText(line) {
    return D.normalizeCombination(line?.combination ?? line?.combo);
  }

  function lineAmount(line) {
    return normalizeStake(line?.amount ?? line?.stake);
  }

  function lineReferenceOdds(line) {
    return D.normalizeOdds(line?.referenceOdds ?? line?.odds);
  }

  function lineOddsFetchedAt(line) {
    return line?.oddsFetchedAt || line?.oddsCapturedAt || null;
  }

  function cartIncompleteCount() {
    return D.incompleteCount(cart);
  }

  function cartTotal() {
    return D.total(cart);
  }

  function receiptMeta(lines) {
    const labels = [...new Set((lines || []).map(
      (line) => C.BET_TYPES[C.normalizeBetType(line.betType)].label
    ))];
    return [labels.join("・"), `${(lines || []).length}点`].filter(Boolean).join(" / ");
  }

  function syncTrayUI() {
    const hasLines = cart.length > 0;
    const count = $("cartCount");
    setText(count, `${cart.length}点`);
    const review = $("reviewBetButton");
    if (review) {
      const disabled = !hasLines || addRequestInFlight;
      if (review.disabled !== disabled) review.disabled = disabled;
      setText(review, addRequestInFlight ? "買い目を追加中…" : "買い目・金額を確認する");
    }
  }

  function syncCartStakeUI() {
    syncTrayUI();
  }

  window.changeLine = (index, key, value) => {
    if (!cart[index]) return;
    if (key === "stake") {
      const amount = normalizeStake(value);
      cart = D.setAmount(cart, index, amount);
      syncCartStakeUI();
      return amount ? String(amount) : "";
    } else {
      const referenceOdds = D.normalizeOdds(value);
      cart[index] = {
        ...cart[index],
        referenceOdds,
        oddsFetchedAt: referenceOdds ? new Date().toISOString() : null,
        oddsSource: referenceOdds ? "manual" : null,
        oddsTimeSource: null,
      };
    }
    renderCart();
  };
  window.removeLine = (index) => {
    if (!cart[index]) return;
    cart = D.removeAt(cart, index);
    if (!cart.length) clearAddedNotice();
    renderCart();
  };

  window.setAllStakes = (amount) => {
    const value = normalizeStake(amount);
    if (!value) return;
    cart = D.setAllAmounts(cart, value);
    syncCartStakeUI();
    syncReviewBetUI();
  };

  window.addReviewStakeToAll = (increment) => {
    const value = normalizeStake(increment);
    if (!value || !cart.length) return;
    cart = D.addAllAmounts(cart, value);
    syncCartStakeUI();
    syncReviewBetUI();
  };

  window.applyCustomStake = () => {
    const input = $("allStakeInput");
    const value = normalizeStake(input?.value);
    if (!input || !value) {
      alert("100B以上を100B単位で入力してください。");
      return;
    }
    input.value = String(value);
    window.setAllStakes(value);
  };

  window.applyReviewAllStake = () => {
    const input = $("reviewAllStakeInput");
    const value = normalizeStake(input?.value);
    if (!input || !value) {
      alert("100B以上を100B単位で入力してください。");
      return;
    }
    input.value = String(value);
    window.setAllStakes(value);
  };

  function clearAddedNotice() {
    const notice = $("addedNotice");
    if (notice) {
      notice.className = "added-notice";
      notice.textContent = "";
    }
  }

  window.clearCart = () => {
    if (!cart.length || !confirm("追加した買い目をすべて削除しますか？")) return;
    cart = [];
    clearAddedNotice();
    renderCart();
  };

  function setText(node, value) {
    const next = String(value ?? "");
    if (node && node.textContent !== next) node.textContent = next;
  }

  // Draft lines are displayed only in the review modal. The picker keeps a
  // constant-size count/footer, regardless of how many lines have been added.
  function renderCart() {
    syncTrayUI();
  }

  window.MAMO_AIR_BET_DRAFT = Object.freeze({
    snapshot: () => D.snapshot(cart),
    status: () => ({
      count: cart.length,
      total: cartTotal(),
      incomplete: cartIncompleteCount(),
      adding: addRequestInFlight,
      raceDate: DATA.date,
      venueCode: S.venue,
      raceNo: S.raceNo,
    }),
    refresh: renderCart,
  });

  function betReceipt(lines, entries, betMode, title = "購入した買い目", options = {}) {
    const editable = options.editable === true;
    const validLines = (lines || []).map((line, index) => ({ line, index })).filter(
      ({ line }) => {
        const type = C.normalizeBetType(line.betType);
        return lineCombination(line).length === C.BET_TYPES[type].picks;
      }
    );
    if (!validLines.length) {
      return '<div class="notice warn">この記録には買い目データがありません。</div>';
    }
    const names = new Map((entries || []).map(
      (entry) => [Number(entry.boatNumber), String(entry.name || "")]
    ));
    const meta = receiptMeta(validLines.map(({ line }) => line));
    return `<details class="betreceipt"${editable ? ' data-editable-cart="true"' : ""} open><summary>${esc(title)}<span${editable ? ' id="reviewBetReceiptMeta"' : ""}>${esc(meta)}</span></summary>
      <div class="betlines">${validLines.map(({ line, index }) => {
        const type = C.normalizeBetType(line.betType);
        const ordered = C.BET_TYPES[type].ordered;
        const separator = ordered ? " → " : " - ";
        const combo = lineCombination(line);
        const racerNames = combo.map(
          (boat) => names.get(boat) ? `${boat}号艇 ${names.get(boat)}` : ""
        ).filter(Boolean);
        const lineMode = MODE_LABELS[line.mode || betMode] || "";
        const amount = lineAmount(line);
        const referenceOdds = lineReferenceOdds(line);
        const fetchedAt = lineOddsFetchedAt(line);
        return `<div class="betline${editable && !amount ? " stake-missing" : ""}"${editable ? ` data-cart-index="${index}"` : ""}><span class="bettype">${C.BET_TYPES[type].label}${lineMode ? ` / ${esc(lineMode)}` : ""}</span>
          <b class="betcombo">${combo.join(separator)}</b><b class="betline-current-stake${amount ? "" : " is-missing"}">${amount ? `${fmt(amount)}B` : "未入力"}</b>
          ${racerNames.length === combo.length ? `<div class="betnames">${racerNames.map(esc).join(separator)}</div>` : ""}
          <div class="betnames">参加時参考オッズ ${referenceOdds ? `${esc(referenceOdds)}倍${fetchedAt ? ` / ${timeText(fetchedAt)}${line.oddsTimeSource === "fetched" ? "取得" : line.oddsSource === "official-snapshot" ? "更新" : "入力"}` : ""}` : "未取得"}</div>
          ${editable ? `<div class="betline-edit"><label><span>この買い目のベット数</span><span class="betline-stake-control"><input class="betline-stake-input" type="number" min="100" step="100" inputmode="numeric" value="${amount || ""}" placeholder="入力" aria-label="${combo.join("-")}のベット数" oninput="updateReviewLineStake(${index},this.value)" onchange="this.value=updateReviewLineStake(${index},this.value)"><b>B</b></span></label><button class="betline-remove" type="button" onclick="removeReviewLine(${index})">この買い目を削除</button></div>` : ""}</div>`;
      }).join("")}</div></details>`;
  }

  function showEmptyReviewReceipt() {
    const lines = $("modal")?.querySelector?.(".betreceipt[data-editable-cart='true'] .betlines");
    if (!lines) return;
    lines.replaceChildren();
    const notice = document.createElement("div");
    notice.className = "notice warn empty-bet-review";
    notice.dataset.emptyBetReview = "1";
    const message = document.createElement("b");
    message.textContent = "買い目はありません。";
    notice.append(message);
    lines.append(notice);
  }

  function syncReviewBetUI() {
    const total = cartTotal();
    const incomplete = cartIncompleteCount();
    const commonStake = cart.length && !incomplete && cart.every(
      (line) => lineAmount(line) === lineAmount(cart[0])
    ) ? lineAmount(cart[0]) : null;
    const summary = $("reviewBetSummary");
    if (summary) {
      summary.classList.toggle("stake-required-notice", incomplete > 0);
      summary.innerHTML = incomplete
        ? `<b>${cart.length}点 / ベット数未入力</b>`
        : `<b>${cart.length}点 / ${fmt(total)}B</b>`;
    }
    const prompt = $("reviewStakePrompt");
    if (prompt) prompt.hidden = incomplete === 0;
    const meta = $("reviewBetReceiptMeta");
    if (meta) meta.textContent = receiptMeta(cart);
    $("modal")?.querySelectorAll?.(".betline[data-cart-index]").forEach((row) => {
      const line = cart[Number(row.dataset.cartIndex)];
      if (!line) return;
      const amount = lineAmount(line);
      row.classList.toggle("stake-missing", amount === 0);
      const input = row.querySelector(".betline-stake-input");
      if (input && document.activeElement !== input) input.value = amount ? String(amount) : "";
      const current = row.querySelector(".betline-current-stake");
      if (current) {
        current.classList.toggle("is-missing", amount === 0);
        current.textContent = amount ? `${fmt(amount)}B` : "未入力";
      }
    });
    const tools = $("reviewStakeTools");
    if (tools) tools.hidden = !cart.length;
    const deleteAll = $("reviewDeleteAll");
    if (deleteAll) deleteAll.disabled = !cart.length;
    const reviewCustom = $("reviewAllStakeInput");
    if (reviewCustom && document.activeElement !== reviewCustom) {
      reviewCustom.value = commonStake ? String(commonStake) : "";
    }
    const overBalance = total > S.coins;
    const error = $("reviewBetBalanceError");
    if (error) {
      error.hidden = !overBalance;
      error.textContent = overBalance ? `Bメダル残高が不足しています（残高 ${fmt(S.coins)}B）。` : "";
    }
    const confirm = $("modal")?.querySelector?.('button[onclick="placeBet()"]');
    if (confirm) confirm.disabled = incomplete > 0 || overBalance || !cart.length;
  }

  window.updateReviewLineStake = (index, value) => {
    if (!cart[index]) return;
    const amount = normalizeStake(value);
    cart = D.setAmount(cart, index, amount);
    syncCartStakeUI();
    syncReviewBetUI();
    return amount ? String(amount) : "";
  };

  window.removeReviewLine = (index) => {
    if (!cart[index]) return;
    cart = D.removeAt(cart, index);
    if (!cart.length) clearAddedNotice();
    renderCart();
    if (!cart.length) {
      showEmptyReviewReceipt();
      syncReviewBetUI();
      return;
    }
    const modal = $("modal");
    modal?.querySelector?.(`.betline[data-cart-index="${index}"]`)?.remove();
    modal?.querySelectorAll?.(".betline[data-cart-index]").forEach((row) => {
      const previousIndex = Number(row.dataset.cartIndex);
      if (previousIndex <= index) return;
      const nextIndex = previousIndex - 1;
      row.dataset.cartIndex = String(nextIndex);
      row.querySelector(".betline-stake-input")?.setAttribute("oninput", `updateReviewLineStake(${nextIndex},this.value)`);
      row.querySelector(".betline-stake-input")?.setAttribute("onchange", `this.value=updateReviewLineStake(${nextIndex},this.value)`);
      row.querySelector(".betline-remove")?.setAttribute("onclick", `removeReviewLine(${nextIndex})`);
    });
    syncReviewBetUI();
  };

  window.clearReviewCart = () => {
    if (!cart.length || !confirm("入力したベット数をすべて削除しますか？")) return;
    cart = D.clearAllAmounts(cart);
    syncCartStakeUI();
    syncReviewBetUI();
  };

  window.deleteAllReviewLines = () => {
    if (!cart.length || !confirm("追加した買い目を全点削除しますか？")) return;
    cart = [];
    clearAddedNotice();
    renderCart();
    showEmptyReviewReceipt();
    syncReviewBetUI();
  };

  function dailyChallengeRecord(date = DATA.date) {
    return S.records.find(
      (record) => record.raceDate === date && record.rewardChallenge === true
    ) || null;
  }

  window.reviewBet = () => {
    const venueItem = venue(S.venue);
    const raceItem = race(venueItem?.code, S.raceNo);
    if (!raceItem || !closeState(raceItem)) {
      return alert("締切後または検証済み当日データではないため、B投票できません。");
    }
    if (!cart.length) return alert("買い目を追加してください。");
    const total = cartTotal();
    trackEvent("bet_review_opened", {
      line_count: cart.length,
      stake_b: total,
      challenge_available: false,
    }, {
      raceDate: DATA.date,
      venueCode: venueItem.code,
      raceNo: raceItem.number,
    });
    openModal(`<div class="air-bet-review-shell" data-air-bet-review="1"><button class="mamo-bet-modal-back" type="button" onclick="closeModal()">← AIR BET画面へ戻る</button>
      <h2>${esc(venueItem.name)} ${raceItem.number}R</h2>
      <div id="reviewBetSummary" class="notice"><b>${cart.length}点 / ${fmt(total)}B</b></div>
      <div id="reviewBetBalanceError" class="notice warn" hidden></div>
      <div id="reviewStakePrompt" class="review-stake-prompt" role="status"><b>ベット数を入力してください</b><span>各買い目に100B単位で設定します。まとめて入力もできます。</span></div>
      <div class="air-bet-review-heading"><h3>購入内容</h3><button id="reviewDeleteAll" class="air-bet-review-delete-all" type="button" onclick="deleteAllReviewLines()">買い目を全点削除</button></div><div class="air-bet-review-tickets" aria-label="購入する買い目のスクロール一覧">${betReceipt(cart, raceItem.entries, mode, "購入する買い目", { editable: true })}</div>
      <div id="reviewStakeTools" class="review-stake-tools"><span>全ての買い目にまとめて追加</span>
        <button type="button" data-review-stake-increment="100" onclick="addReviewStakeToAll(100)" aria-label="全ての買い目に100B追加">+100B</button>
        <button type="button" data-review-stake-increment="1000" onclick="addReviewStakeToAll(1000)" aria-label="全ての買い目に1,000B追加">+1,000B</button>
        <button type="button" data-review-stake-increment="10000" onclick="addReviewStakeToAll(10000)" aria-label="全ての買い目に10,000B追加">+10,000B</button>
        <label class="review-stake-custom"><input id="reviewAllStakeInput" type="number" min="100" step="100" inputmode="numeric" placeholder="直接入力" aria-label="全ての買い目のベット数"><b>B</b><button type="button" onclick="applyReviewAllStake()">全点に反映</button></label>
        <button class="mamo-clear-review" type="button" onclick="clearReviewCart()">入力したベット数を削除</button>
      </div>
      <div class="notice editorial-safety"><b>気持ちの採点はしません。</b><br>結果確認後の「次のレースを見るまで」「次のAIR BETまで」「公式サイトへ移動して戻るまで」を自動でつなぎ、普段の自分と比較します。</div>
      <button class="btn teal full air-bet-confirm-button" type="button" onclick="placeBet()">AIR BETを確定する</button></div>`);
    syncReviewBetUI();
  };

  window.placeBet = () => {
    const venueItem = venue(S.venue);
    const raceItem = race(venueItem?.code, S.raceNo);
    if (!raceItem || !closeState(raceItem)) {
      window.closeModal();
      return alert("締切時刻を過ぎたため、B投票を取り消しました。");
    }
    const total = cartTotal();
    if (!cart.length) return alert("買い目を追加してください。");
    if (cartIncompleteCount()) return alert("全ての買い目にベット数を入力してください。");
    if (total > S.coins) return alert("Bメダル残高が不足しています。");
    const selfCheckPanel = $("modal")?.querySelector?.('[data-mamo-self-check="1"]');
    const selfConfidence = Number(selfCheckPanel?.dataset?.confidence || 0);
    const selfBasis = String(selfCheckPanel?.querySelector?.('[data-mamo-self-basis="1"]')?.value || "");
    const selfStakeFeeling = String(selfCheckPanel?.querySelector?.('[data-mamo-self-stake-feeling="1"]')?.value || "");
    const selfRealSameAmount = String(selfCheckPanel?.dataset?.realSameAmount || "");
    const emotionRaw = String(selfCheckPanel?.dataset?.emotion || "");
    const selfEmotion = ["calm","joy","confident","impatient","frustrated","anxious"].includes(emotionRaw) ? emotionRaw : null;
    const selfStakeReference = selfCheckPanel?.dataset?.stakeReference === "usual" ? "usual" : "absolute";
    const selfFocusBoatRaw = Number(selfCheckPanel?.dataset?.focusBoat || 0);
    const selfFocusBoat = Number.isInteger(selfFocusBoatRaw) && selfFocusBoatRaw >= 1 && selfFocusBoatRaw <= 6 ? selfFocusBoatRaw : null;
    const selfCheckComplete = Number.isInteger(selfConfidence)
      && selfConfidence >= 1
      && selfConfidence <= 5
      && selfBasis
      && selfStakeFeeling
      && ["yes", "no"].includes(selfRealSameAmount);
    if (!selfCheckComplete) return alert("SELF CHECKの4項目を選んでください。");
    const event = eventInfo(venueItem);
    const rewardChallenge = false;
    const recordedModes = [...new Set(cart.map((line) => line.mode).filter(Boolean))];
    const recordId = window.crypto?.randomUUID ? window.crypto.randomUUID() : `r-${Date.now()}`;
    if (!postLedger("virtual_bet", -total, `bet:${recordId}`, {
      label: `${venueItem.name} ${raceItem.number}R 仮想投票`,
      recordId,
      venueCode: venueItem.code,
      raceNo: raceItem.number,
    })) return alert("Bメダル残高が不足しています。");
    const record = {
      id: recordId,
      walletVersionAtBet: WALLET_VERSION,
      raceDate: DATA.date,
      coinWeek: S.coinWeek,
      time: new Date().toISOString(),
      closeTime: raceItem.closeTime,
      venueCode: venueItem.code,
      venue: venueItem.name,
      raceNo: raceItem.number,
      raceName: raceItem.name || "",
      eventTitle: event.title,
      eventGrade: event.grade,
      eventGradeLabel: event.gradeLabel,
      eventDayLabel: event.dayLabel,
      betMode: recordedModes.length === 1 ? recordedModes[0] : null,
      betModes: recordedModes,
      entrySnapshotVersion: 2,
      entrySnapshotCapturedAt: new Date().toISOString(),
      entrySnapshot: (Array.isArray(raceItem.entries) ? raceItem.entries : []).map(entryFactSnapshot),
      lines: cart.map((line) => ({
        combo: lineCombination(line),
        betType: C.normalizeBetType(line.betType),
        stake: lineAmount(line),
        odds: lineReferenceOdds(line) || "",
        oddsCapturedAt: lineOddsFetchedAt(line),
        oddsSource: line.oddsSource || null,
        oddsTimeSource: line.oddsTimeSource || null,
        mode: line.mode || mode,
      })),
      stake: total,
      intendedYen: total,
      observationVersion: 1,
      selfCheckVersion: 1,
      selfConfidence,
      selfBasis,
      selfFocusBoat,
      selfStakeFeeling,
      selfRealSameAmount,
      selfEmotion,
      selfStakeReference,
      status: "pending",
      settled: false,
      payoutStatus: "pending",
      payoutC: 0,
      resultCombo: null,
      resultPayout: null,
      resultPayouts: [],
      refundC: 0,
      saved: total,
      rewardChallenge,
      rewardOutcome: null,
      rewardEvaluatedAt: null,
    };
    S.records.push(record);
    if (record.closeTime) {
  const closeAt = new Date(record.closeTime).getTime();

  if (Number.isFinite(closeAt)) {
    const checkAfter = new Date(
      closeAt + 2 * 60 * 1000
    ).toISOString();

    fetch(
      "https://mihicuoijitluvrufsoj.supabase.co/functions/v1/boatrace-result",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          date: record.raceDate,
          venueCode: record.venueCode,
          raceNo: record.raceNo,
          registerOnly: true,
          checkAfter,
        }),
      }
    ).catch((error) => {
      console.warn(
        "結果監視予約に失敗しました",
        error
      );
    });
  }
}
    trackEvent("virtual_bet_placed", {
      record_id: record.id,
      line_count: record.lines.length,
      bet_types: [...new Set(record.lines.map((line) => line.betType))],
      bet_mode: record.betMode,
      bet_modes: record.betModes,
      stake_b: record.stake,
      intended_yen: record.intendedYen,
      observation_version: record.observationVersion,
      self_check_version: record.selfCheckVersion,
      self_confidence: record.selfConfidence,
      self_basis: record.selfBasis,
      self_focus_boat: record.selfFocusBoat,
      self_stake_feeling: record.selfStakeFeeling,
      self_real_same_amount: record.selfRealSameAmount,
      self_emotion: record.selfEmotion,
      self_stake_reference: record.selfStakeReference,
      reward_challenge: record.rewardChallenge,
      seconds_to_close: record.closeTime
        ? Math.max(0, Math.round((new Date(record.closeTime).getTime() - Date.now()) / 1000))
        : null,
      odds_lines_available: record.lines.filter((line) => oddsNumber(line.odds) > 0).length,
    }, {
      raceDate: record.raceDate,
      venueCode: record.venueCode,
      raceNo: record.raceNo,
    });
    save();
    window.closeModal();
    resetBuilder();
    renderAll();
    window.go("records");
  };

  function findDatasetRace(dataset, venueCode, raceNo) {
    return dataset?.venues
      ?.find((item) => String(item.code).padStart(2, "0") === String(venueCode).padStart(2, "0"))
      ?.races?.find((item) => Number(item.number) === Number(raceNo)) || null;
  }

  // A confirmed official result is sufficient to settle a saved AIR BET.
  // Do not depend on a current or historical schedule being present on this device.
  function confirmedResultDataset(record, payload, base = DATA) {
    if (!payload?.ok || payload.status !== "settled" || payload.result?.settleable !== true) return null;
    const code = String(record.venueCode).padStart(2, "0");
    const date = String(record.raceDate || "");
    const number = Number(record.raceNo);
    if (String(payload.date || "").replace(/-/g, "") !== date.replace(/-/g, "")
      || String(payload.venueCode).padStart(2, "0") !== code
      || Number(payload.raceNo) !== number) return null;
    const existing = base?.date === date ? findDatasetRace(base, code, number) : null;
    const result = existing?.result?.settleable === true ? existing.result : payload.result;
    const resultCheck = {
      state: "confirmed",
      checkedAt: payload.checkedAt || new Date().toISOString(),
      source: "supabase-edge",
    };
    if (existing && existing.result?.settleable !== true) {
      existing.result = result;
      existing.resultCheck = resultCheck;
    }
    return { date, venues: [{ code, races: [{ ...existing, number, result, resultCheck }] }] };
  }

  function resultCheckForRecord(record) {
    const liveRace = record.raceDate === DATA.date
      ? race(record.venueCode, record.raceNo)
      : null;
    return liveRace?.resultCheck || record.resultCheck || null;
  }

  function pendingResultMessage(record) {
    const check = resultCheckForRecord(record);
    if (check?.state === "waiting") {
      return {
        title: "公式結果ページ確認済み・精算データ待ち",
        detail: "MAMO BOATは公式結果ページを確認済みです。アプリで精算できる確定払戻データを取得できしだい、自動でB精算します。",
        tone: "warn",
      };
    }
    if (check?.state === "error") {
      return {
        title: "公式結果の確認を再試行中",
        detail: "一時的に公式結果ページを取得できませんでした。次回の自動確認で再試行します。",
        tone: "warn",
      };
    }
    return {
      title: "公式結果を確認中",
   detail: "締切後の未精算レースは自動で公式結果を確認します。公式払戻が確定しだいB精算へ反映します。",
      tone: "",
    };
  }
  let autoResultCheckRunning = false;
  const autoResultCheckedAt = new Map();

  async function autoRefreshPendingResults() {
    if (document.hidden || autoResultCheckRunning) return;

    const now = Date.now();
    const grouped = new Map();

    S.records.forEach((record) => {
      if (
        record.settled ||
        !record.raceDate ||
        !record.closeTime
      ) return;

      const closeAt = new Date(record.closeTime).getTime();

      // 締切2分後から自動確認開始
      if (
        !Number.isFinite(closeAt) ||
        now < closeAt + 2 * 60 * 1000
      ) return;

      const key =
        `${record.raceDate}:${record.venueCode}:${record.raceNo}`;

      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(record);
    });

    // 同じレースは1回だけ確認。1周期最大3レース。
    const targets = [...grouped.entries()]
      .filter(
        ([key]) =>
          now - (autoResultCheckedAt.get(key) || 0) >= 60 * 1000
      )
      .slice(0, 3);

    if (!targets.length) return;

    autoResultCheckRunning = true;
    let needsSave = false;
    let settlementChanged = false;

    try {
      for (const [key, records] of targets) {
        autoResultCheckedAt.set(key, Date.now());

        const sample = records[0];

        try {
          const edgeResponse = await fetch(
            "https://mihicuoijitluvrufsoj.supabase.co/functions/v1/boatrace-result",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                date: sample.raceDate,
                venueCode: sample.venueCode,
                raceNo: sample.raceNo,
              }),
            }
          );

          if (!edgeResponse.ok) {
            throw new Error(
              `result edge ${edgeResponse.status}`
            );
          }

          const edgePayload = await edgeResponse.json();

          if (
            edgePayload?.ok &&
            edgePayload.status === "settled" &&
            edgePayload.result
          ) {
            const dataset = confirmedResultDataset(sample, edgePayload);
            if (!dataset) throw new Error("Confirmed result identity or data mismatch");
            const checkedRace = findDatasetRace(dataset, sample.venueCode, sample.raceNo);
            records.forEach((target) => {
              const record = S.records.find(item => item.id === target.id);
              if (!record || record.settled) return;
              record.resultCheck = {
                ...checkedRace.resultCheck,
              };

              const result = C.settleRecord(record, dataset);

              if (result.changed) {
                settlementChanged = true;
                recordSettlement(
                  record,
                  "auto-edge-refresh"
                );
              }
            });

            needsSave = true;
            save();
          } else if (
            edgePayload?.ok &&
            edgePayload.status === "pending"
          ) {
            records.forEach((record) => {
              record.resultCheck = {
                state: "waiting",
                checkedAt:
                  edgePayload.checkedAt ||
                  new Date().toISOString(),
                source: "supabase-edge-auto",
              };
            });

            needsSave = true;
          }
        } catch (error) {
          console.warn(
            "自動結果確認に失敗しました",
            error
          );

          records.forEach((record) => {
            record.resultCheck = {
              state: "error",
              checkedAt: new Date().toISOString(),
              source: "supabase-edge-auto",
            };
          });

          needsSave = true;
        }
      }
    } finally {
      autoResultCheckRunning = false;
    }

    if (needsSave) save();

    // 実際に精算が起きた時だけ画面を更新
    if (settlementChanged) {
      renderAfterBackgroundUpdate();
    }
  }

  window.refreshResultNow = async (id, button) => {
    let record = S.records.find((item) => item.id === id);
    if (!record || !record.raceDate) return;
    if (button) {
      button.disabled = true;
      button.textContent = "最新結果を確認中…";
    }
    try {
      let dataset = null;
      try { dataset = await fetchDataset(record.raceDate, true); }
      catch (error) { console.warn("公式番組表取得失敗・個別結果を確認します", error); }
      let liveResultCheckedAt = null;
      try {
        const edgeResponse = await fetch(
          "https://mihicuoijitluvrufsoj.supabase.co/functions/v1/boatrace-result",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              date: record.raceDate,
              venueCode: record.venueCode,
              raceNo: record.raceNo,
              forceRefresh: true,
            }),
          }
        );

        if (edgeResponse.ok) {
          const edgePayload = await edgeResponse.json();
          if (edgePayload?.ok) {
            liveResultCheckedAt = edgePayload.checkedAt || new Date().toISOString();
          }

          if (
            edgePayload?.ok &&
            edgePayload.status === "settled" &&
            edgePayload.result
          ) {
            const confirmed = confirmedResultDataset(record, edgePayload, dataset || DATA);
            if (confirmed) {
              record.resultCheck = findDatasetRace(confirmed, record.venueCode, record.raceNo).resultCheck;
              if (!findDatasetRace(dataset, record.venueCode, record.raceNo)) dataset = confirmed;
            }
          } else if (edgePayload?.ok && edgePayload.status === "pending") {
            record.resultCheck = {
              state: "waiting",
              checkedAt: liveResultCheckedAt,
              source: "supabase-edge",
            };
          }
        }
      } catch (edgeError) {
        console.warn("Supabase結果確認に失敗しました", edgeError);
      }
      if (!dataset) throw new Error("公式結果データを取得できませんでした");
      if (dataset.date === C.jstDate() && dataset.source?.type === "official-lzh") {
        DATA = dataset;
        liveLoaded = true;
        lastLoadAt = Date.now();
      }
      record = S.records.find((item) => item.id === id);
      if (!record) return;
      const result = C.settleRecord(record, dataset);
      if (result.changed || record.settled) {
        recordSettlement(record, "manual-refresh");
        save();
        const stored = JSON.parse(localStorage.getItem(KEY) || "{}").records?.find(item => item.id === id);
        if (!stored?.settled || stored.status !== record.status || stored.payoutC !== record.payoutC) {
          openModal('<div class="instant-result"><h2>精算結果を端末に保存できませんでした</h2><p>記録画面からもう一度、公式結果を確認してください。</p><button class="btn secondary full" onclick="closeModal()">閉じる</button></div>');
          return;
        }
        renderAfterBackgroundUpdate();
        openModal(`<div class="instant-result success"><span class="kicker">RESULT UPDATED</span><h2>結果を反映しました</h2>
          <div class="notice good"><b>${esc(record.venue)} ${record.raceNo}R　${record.status === "hit" ? "B的中" : record.status === "refunded" ? "不成立・返還" : "不的中"}</b><br>実着順 ${esc(record.resultCombo || "確定")} / ${record.status === "hit" ? `払戻 ＋${fmt(record.payoutC)}B` : record.status === "refunded" ? `返還 ＋${fmt(record.payoutC)}B` : `投票 −${fmt(record.stake)}B`}</div>
          <button class="btn primary full" type="button" onclick="closeModal()">記録へ戻る</button></div>`);
        return;
      }
      const checkedRace = findDatasetRace(dataset, record.venueCode, record.raceNo);
      if (liveResultCheckedAt) {
        save();
      } else if (checkedRace?.resultCheck) {
        record.resultCheck = { ...checkedRace.resultCheck };
        save();
      }
      const checkedAt = liveResultCheckedAt || record.resultCheck?.checkedAt;
      const checkedAtLabel = checkedAt ? timeText(checkedAt) : "時刻不明";
      const pending = pendingResultMessage(record);
      openModal(`<div class="instant-result"><span class="kicker">RESULT CHECK</span><h2>最新データを確認しました</h2>
        <div class="notice ${pending.tone}"><b>${esc(pending.title)}</b><br>${esc(pending.detail)}<br><span class="tiny">公式結果の確認時刻：${esc(checkedAtLabel)}</span></div>
        <p class="tiny">このボタンは公式結果を今すぐ確認します。公式払戻が確定していれば、B精算へ反映します。</p>
        <button class="btn secondary full" type="button" onclick="closeModal();refreshResultNow('${record.id}')">もう一度公式結果を確認</button>
        <button class="btn secondary full" type="button" onclick="closeModal()">閉じる</button></div>`);
    } catch (error) {
      openModal(`<div class="instant-result"><h2>再確認できませんでした</h2><div class="notice warn">通信状態を確認し、少し時間をおいてもう一度お試しください。記録はそのまま残っています。</div><button class="btn secondary full" type="button" onclick="closeModal()">閉じる</button></div>`);
    } finally {
      if (button && document.body.contains(button)) {
        button.disabled = false;
        button.textContent = "今すぐ公式結果を確認";
      }
    }
  };

  function latencyMinuteText(value) {
    const minutes = Number(value);
    if (!Number.isFinite(minutes) || minutes < 0) return "";
    if (minutes < 1) return "1分未満";
    return minutes < 10 ? `約${minutes.toFixed(1)}分` : `約${Math.round(minutes)}分`;
  }

  function resultTimingHtml(record) {
    const reflected = latencyMinuteText(record.resultLatencyMinutes);
    if (!reflected) return "";
    const fetched = latencyMinuteText(record.resultFetchLatencyMinutes);
    return `<div class="tiny"><b>締切→MAMO BOAT反映 ${esc(reflected)}</b>${fetched ? ` / 結果データ取得 ${esc(fetched)}` : ""}</div>`;
  }

  function recCard(record) {
    let result;
    if (!record.settled) {
      const pending = pendingResultMessage(record);
      result = `<div class="notice ${pending.tone}"><b>${esc(pending.title)}</b><br>${esc(pending.detail)}</div>
        <div class="pending-result-actions"><button class="btn primary" type="button" onclick="refreshResultNow('${record.id}',this)">今すぐ公式結果を確認</button>
        </div>`;
    } else if (record.status === "refunded") {
      result = `<div class="notice warn"><div class="result">舟券 不成立 / Bメダル返還</div>${fmt(record.payoutC)}Bを返還しました。</div>`;
    } else {
      const payouts = record.resultPayouts?.length
        ? record.resultPayouts.map((item) => {
          const type = C.normalizeBetType(item.betType);
          return `${C.BET_TYPES[type].label} ${esc(item.combo)} ${fmt(item.payout)}円`;
        }).join(" / ")
        : record.resultPayout
          ? `3連単 ${esc(record.resultCombo)} ${fmt(record.resultPayout)}円`
          : "";
      result = `<div class="notice ${record.status === "hit" ? "good" : ""}">
        <div class="result">実結果 ${esc(record.resultCombo || "確定")} / ${record.status === "hit" ? "B的中" : "今回の買い目は不的中"}</div>
        ${payouts ? `公式払戻 ${payouts}<br>` : ""}${record.status === "hit" ? `払戻 ＋${fmt(record.payoutC)}B` : `投票 −${fmt(record.stake)}B`}${record.refundC ? `（一部返還 ＋${fmt(record.refundC)}B）` : ""}</div>`;
    }
    const badge = record.saved
      ? "仮想投票へ置換"
      : record.status === "refunded"
        ? "不成立・返還"
        : record.settled
          ? "結果反映済"
          : "結果待ち";
    const currentRace = record.raceDate === DATA.date
      ? race(record.venueCode, record.raceNo)
      : null;
    const currentVenue = record.raceDate === DATA.date ? venue(record.venueCode) : null;
    const currentEvent = currentVenue ? eventInfo(currentVenue) : null;
    const eventLine = [
      record.eventGradeLabel || currentEvent?.gradeLabel,
      record.eventTitle || currentEvent?.title,
      record.eventDayLabel || currentEvent?.dayLabel,
    ].filter(Boolean).join(" / ");
    const entrySnapshot = record.entrySnapshot?.length
      ? record.entrySnapshot
      : currentRace?.entries || [];
    return `<div class="card rec"><div class="venuehead"><div><b>${esc(record.venue)} ${record.raceNo}R</b>
      <div class="tiny">${eventLine ? `${esc(eventLine)}<br>` : ""}${(record.lines || []).length}点 / ${fmt(record.stake)}B / 置換 ${fmt(record.saved)}円</div></div>
      <span class="status ${record.saved ? "on" : "off"}">${badge}</span></div>
      ${betReceipt(record.lines, entrySnapshot, record.betMode)}${result}${resultTimingHtml(record)}

      <div class="recgrid"><span>記録方式</span><b>${Number(record.observationVersion) >= 1 ? "行動を自動観測" : "旧・自己記録"}</b><span>仮想投票へ置換</span><b>${fmt(record.saved)}円</b></div>
      ${record.saved ? `<div class="reward"><span class="manga-label">VIRTUAL SHIFT</span> ${fmt(record.saved)}円分をB投票へ置き換えました。</div>` : ""}</div>`;
  }

  window.setRecFilter = (filter) => {
    S.recFilter = filter;
    save();
    renderRecords();
  };

  function renderRecords() {
    window.MAMO_AIR_OUTCOME_VIEW?.refresh();
  }

  function initializeResultSearch() {
    const dateInput = $("resultSearchDate");
    const venueInput = $("resultSearchVenue");
    const raceInput = $("resultSearchRace");
    if (!dateInput || !venueInput || !raceInput) return;
    if (!dateInput.value) dateInput.value = DATA.date || C.jstDate();
    if (venueInput.options.length === 1) {
      venueInput.insertAdjacentHTML("beforeend", VENUES.map(([code, name]) =>
        `<option value="${code}">${code} ${esc(name)}</option>`
      ).join(""));
    }
    if (raceInput.options.length === 1) {
      raceInput.insertAdjacentHTML("beforeend", Array.from({ length: 12 }, (_, index) =>
        `<option value="${index + 1}">${index + 1}R</option>`
      ).join(""));
    }
    loadResultDateIndex();
  }

  async function loadResultDateIndex() {
    if (resultIndexRequested || !$("resultArchiveDates")) return;
    resultIndexRequested = true;
    try {
      const response = await fetch("data/results/index.json", { cache: "no-store" });
      if (!response.ok) return;
      const index = await response.json();
      const dates = Array.isArray(index.dates) ? index.dates.slice(0, 14) : [];
      $("resultArchiveDates").innerHTML = dates.length
        ? `<span>保存済み：</span>${dates.map((item) => `<button type="button" onclick="pickResultDate('${esc(item.date)}')">${esc(dateShort(item.date))}<small>${fmt(item.races)}R</small></button>`).join("")}`
        : "";
    } catch (error) {
      // 索引がない旧版でも、日付を直接指定すれば履歴JSONを検索できる。
    }
  }

  window.pickResultDate = (date) => {
    $("resultSearchDate").value = date;
    window.searchOfficialResults();
  };

  async function fetchResultArchive(date) {
    const archivePath = `data/results/${date}.json`;
    const response = await fetch(archivePath, { cache: "no-store" });
    if (response.ok) {
      const archive = await response.json();
      if (archive.source?.type === "official-lzh-result-archive" && Array.isArray(archive.venues)) {
        return archive;
      }
      throw new Error(`構造検証エラー ${archivePath}`);
    }
    return fetchDataset(date);
  }

  function resultCard(venueItem, raceItem, date) {
    const result = raceItem.result || {};
    const event = eventInfo(venueItem);
    const finish = (result.finish || []).slice(0, 3);
    const finishHtml = finish.length
      ? finish.map((item) => `<div class="result-place place-${item.position}"><b>${item.position}着</b><i>${item.boatNumber}</i><span>${esc(item.name || `${item.boatNumber}号艇`)}</span></div>`).join("")
      : '<div class="muted">着順情報なし</div>';
    const payouts = PAYOUT_DISPLAY_ORDER.flatMap((type) =>
      (result.payouts?.[type] || []).map((item) => ({ type, ...item }))
    );
    const payoutHtml = payouts.length
      ? payouts.map((item) => `<div><span>${esc(C.BET_TYPES[item.type]?.label || item.type)} ${esc(item.combination)}</span><b>${fmt(item.payout)}円</b></div>`).join("")
      : '<p class="muted">払戻情報なし</p>';
    return `<article class="official-result-card">
      <div class="official-result-head"><div>${gradeBadge(venueItem)}<b>${esc(venueItem.name)} ${raceItem.number}R</b></div><span>${esc(raceItem.name || "")}</span></div>
      <p class="official-result-event">${esc(event.title)} / ${esc(event.dayLabel)}</p>
      <div class="result-finish">${finishHtml}</div>
      <details><summary>全払戻を見る（${payouts.length}件）</summary><div class="result-payouts">${payoutHtml}</div></details>
    </article>`;
  }

  window.searchOfficialResults = async () => {
    initializeResultSearch();
    const date = $("resultSearchDate").value;
    const venueCode = $("resultSearchVenue").value;
    const raceNo = $("resultSearchRace").value;
    const keyword = $("resultSearchKeyword").value.trim().toLocaleLowerCase("ja-JP");
    if (!date) return;
    $("resultSearchStatus").textContent = "公式結果アーカイブを読み込み中…";
    $("resultSearchList").innerHTML = "";
    try {
      const dataset = await fetchResultArchive(date);
      const found = [];
      for (const venueItem of dataset.venues || []) {
        if (venueCode && venueItem.code !== venueCode) continue;
        for (const raceItem of venueItem.races || []) {
          if (!raceItem.result) continue;
          if (raceNo && Number(raceItem.number) !== Number(raceNo)) continue;
          const event = eventInfo(venueItem);
          const searchText = [
            venueItem.name, raceItem.name, event.title, event.gradeLabel, event.dayLabel,
            ...(raceItem.entries || []).map((item) => item.name),
            ...(raceItem.result.finish || []).map((item) => item.name),
          ].filter(Boolean).join(" ").toLocaleLowerCase("ja-JP");
          if (keyword && !searchText.includes(keyword)) continue;
          found.push([venueItem, raceItem]);
        }
      }
      $("resultSearchStatus").innerHTML = `${esc(date)}：${found.length}レース見つかりました。`;
      $("resultSearchList").innerHTML = found.length
        ? found.map(([venueItem, raceItem]) => resultCard(venueItem, raceItem, date)).join("")
        : '<div class="notice warn">条件に合う確定結果はまだありません。公式公開後、約15分ごとの同期で反映されます。</div>';
    } catch (error) {
      $("resultSearchStatus").textContent = `${date} の保存結果を取得できませんでした。`;
      $("resultSearchList").innerHTML = '<div class="notice warn">その日付のアーカイブがまだありません。</div>';
    }
  };

  function aiText() {
    if (!S.records.length) {
      return "加音 守です。レースは予想しません。B投票の記録から、あなたが勝負を選んだ過程だけを取材します。";
    }
    const report = C.editorialReport(S.records, "weekly");
    if (report.available) return `${report.headline}。${report.question}`;
    const stats = C.behaviorStats(S.records);
    return `${S.records.length}件の記録があります。予定額の増加 ${stats.escalation}件、短時間の連続参加 ${stats.rapid}件を確認できます。`;
  }

  const PRESS_PLANS = {
    free: { label: "FREE", name: "基本機能", rank: 0, price: "0円" },
    bronze: { label: "BRONZE", name: "MAMO RECORD", rank: 1, price: "390円/月" },
    silver: { label: "SILVER", name: "MAMO INSIGHT", rank: 2, price: "690円/月" },
    gold: { label: "GOLD", name: "MAMO PRESS", rank: 3, price: "1,190円/月" },
  };

  function pressPlan() {
    return PRESS_PLANS[S.pressroom.plan] || PRESS_PLANS.free;
  }

  function reportRequiredRank(type) {
    return 3;
  }

  function reportUnlocked(type) {
    return pressPlan().rank >= reportRequiredRank(type);
  }

  function reportFeedback(issueKey) {
    return [...S.pressroom.feedback].reverse().find((item) => item.issueKey === issueKey) || null;
  }

  function renderHomePressTeaser() {
    const target = $("homePressTeaser");
    if (!target) return;
    const report = C.editorialReport(S.records, "morning");
    if (S.pressroom.plan !== "gold") {
      target.innerHTML = `<article class="press-teaser-card preview"><span>MAMO BOAT PRESS</span><h3>賭けた翌朝、自分だけの朝刊を。</h3><p>加音 守が、勝敗ではなく選択の過程を記事にします。</p><button type="button" onclick="go('analysis')">編集部を見る →</button></article>`;
      return;
    }
    if (!S.pressroom.morningEnabled) {
      target.innerHTML = `<article class="press-teaser-card muted-edition"><span>MAMO朝刊</span><h3>朝刊は現在OFFです</h3><button type="button" onclick="go('settings')">発行設定を見る →</button></article>`;
      return;
    }
    target.innerHTML = `<article class="press-teaser-card ${report.available ? "latest" : "quiet"}">
      <span>${esc(report.kindLabel)} / ${esc(report.rangeLabel)}</span>
      <h3>${esc(report.headline)}</h3>
      <p>${esc(report.available ? report.standfirst : report.trend)}</p>
      <button type="button" onclick="setReportType('morning');go('analysis')">最新号を読む →</button>
    </article>`;
  }

  function reportPaperHtml(report) {
    const feedback = reportFeedback(report.issueKey);
    const simple = S.pressroom.displayMode === "simple";
    if (!report.available) {
      return `<article class="paper-sheet empty-edition">
        <header class="paper-mast"><div><span>${esc(report.kindLabel)}</span><b>${esc(report.rangeLabel)}</b></div><small>加音 守 / MAMO BOAT編集部</small></header>
        <div class="paper-empty"><span>NO EDITION</span><h3>${esc(report.headline)}</h3><p>${esc(report.standfirst)}</p><small>${esc(report.trend)}</small></div>
      </article>`;
    }
    return `<article class="paper-sheet ${simple ? "simple" : ""}">
      <header class="paper-mast"><div><span>${esc(report.kindLabel)}</span><b>${esc(report.rangeLabel)}</b></div><small>${simple ? "行動記録" : "加音 守 / MAMO BOAT編集部"}</small></header>
      <div class="paper-lead"><span>${simple ? "記録から確認できたこと" : "本日の見出し"}</span><h3>${esc(report.headline)}</h3><p>${esc(report.standfirst)}</p></div>
      <div class="paper-facts">${report.facts.map((fact) => `<div><span>${esc(fact.label)}</span><b>${esc(fact.value)}</b></div>`).join("")}</div>
      <div class="paper-trend"><span>比較欄</span><p>${esc(report.trend)}</p></div>
      <div class="paper-question"><span>${simple ? "確認" : "守から一問"}</span><h4>${esc(report.question)}</h4>
        <div class="paper-feedback" role="group" aria-label="記事への回答">
          ${[["fit", "しっくりくる"], ["different", "違う"], ["skip", "今は答えない"]].map(([value, label]) => `<button class="${feedback?.value === value ? "selected" : ""}" type="button" onclick="setPressFeedback('${report.issueKey}','${value}')">${label}</button>`).join("")}
        </div>
        ${feedback ? `<small>回答を記録しました。いつでも選び直せます。</small>` : ""}
      </div>
      <footer><b>勝敗・艇・買い目・賭け金は評価していません。</b><span>根拠 ${report.evidenceKeys.length}項目 / 端末内集計</span></footer>
    </article>`;
  }

  function updateReportTabsUI() {
    const type = S.pressroom.reportType;
    document.querySelectorAll("[data-report-type]").forEach((button) => {
      button.classList.toggle("active", button.dataset.reportType === type);
      button.classList.toggle("locked", !reportUnlocked(button.dataset.reportType));
    });
  }

  function renderPressPaper() {
    const target = $("pressPaper");
    if (!target) return;
    const type = S.pressroom.reportType;
    if (!reportUnlocked(type)) {
      const required = PRESS_PLANS.gold;
      target.innerHTML = `<div class="paper-locked">
        <span>PREMIUM EDITION</span><h3>${type === "morning" ? "MAMO朝刊" : type === "weekly" ? "MAMO週間" : "MAMO月刊"}</h3>
        <p>勝敗予想ではなく、本人の記録を「事実→傾向→問い」の順で記事にします。</p>
        <small>${required.label} / ${required.name}の発行内容です。</small>
        <button class="btn primary full" type="button" onclick="openMembershipPlans()">PILOTで紙面を試す</button>
      </div>`;
    } else {
      target.innerHTML = reportPaperHtml(C.editorialReport(S.records, type));
    }
  }

  function renderMembershipPanel() {
    const target = $("membershipPanel");
    if (!target) return;
    if (target.dataset.planUiReady === "true") return;
    target.innerHTML = `<div class="membership-current"><span>CURRENT PILOT PLAN</span><h3 id="membershipCurrentTitle"></h3><b id="membershipCurrentPrice"></b><p>PILOT版では決済されません。AIR BET・実レース結果・B精算・安全機能は全プラン共通で無料です。</p></div>
      <div class="membership-points membership-selectable" role="group" aria-label="PILOTプラン">
        <button data-pilot-plan="free" type="button" aria-pressed="false" onclick="selectPilotPlan('free')"><b>FREE</b><span>基本5項目・安全機能・今日の小さな気づき1件</span></button>
        <button data-pilot-plan="bronze" type="button" aria-pressed="false" onclick="selectPilotPlan('bronze')"><b>BRONZE / MAMO RECORD</b><span>7日・30日の行動時間、予定と実際、結果後の動き</span></button>
        <button data-pilot-plan="silver" type="button" aria-pressed="false" onclick="selectPilotPlan('silver')"><b>SILVER / MAMO INSIGHT</b><span>結果・次の閲覧・AIR BET額・公式移動を組み合わせた週間分析</span></button>
        <button data-pilot-plan="gold" type="button" aria-pressed="false" onclick="selectPilotPlan('gold')"><b>GOLD / MAMO PRESS</b><span>朝刊・週間・月刊、長期変化、選んだテーマの深掘り</span></button>
      </div>
      <button id="membershipDeepInterview" class="btn secondary full membership-deep-action" type="button" onclick="openDeepInterview()">深掘りするテーマを選ぶ（GOLD）</button>
      <button class="btn primary full" type="button" onclick="openMembershipPlans()">プラン設計を確認する</button>`;
    target.dataset.planUiReady = "true";
  }

  function updatePlanUI() {
    const planKey = PRESS_PLANS[S.pressroom.plan] ? S.pressroom.plan : "free";
    const plan = PRESS_PLANS[planKey];
    const badge = $("pressPlanBadge");
    const currentTitle = $("membershipCurrentTitle");
    const currentPrice = $("membershipCurrentPrice");
    const deepInterview = $("membershipDeepInterview");

    if (badge) badge.textContent = `${plan.label} / ${plan.name}`;
    if (currentTitle) currentTitle.textContent = `${plan.label}・${plan.name}`;
    if (currentPrice) currentPrice.textContent = plan.price;

    document.querySelectorAll("[data-pilot-plan]").forEach((button) => {
      const selected = button.dataset.pilotPlan === planKey;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    });

    if (deepInterview) {
      const enabled = planKey === "gold";
      deepInterview.disabled = !enabled;
      deepInterview.setAttribute("aria-disabled", enabled ? "false" : "true");
      deepInterview.classList.toggle("is-disabled", !enabled);
    }

    const settingControls = {
      morningToggle: S.pressroom.morningEnabled,
      weeklyToggle: S.pressroom.weeklyEnabled,
      monthlyToggle: S.pressroom.monthlyEnabled,
    };
    Object.entries(settingControls).forEach(([id, checked]) => {
      const control = $(id);
      if (control) {
        control.checked = checked;
        control.disabled = planKey !== "gold";
        control.setAttribute("aria-disabled", planKey === "gold" ? "false" : "true");
      }
    });

    updateReportTabsUI();
  }

  function renderPressroom() {
    renderPressPaper();
    renderMembershipPanel();
    updatePlanUI();
  }

  window.setReportType = (type) => {
    if (!["morning", "weekly", "monthly"].includes(type)) return;
    S.pressroom.reportType = type;
    save();
    if (document.body.dataset.screen === "analysis") renderPressroom();
  };

  window.setPressFeedback = (issueKey, value) => {
    if (!["fit", "different", "skip"].includes(value)) return;
    S.pressroom.feedback = S.pressroom.feedback.filter((item) => item.issueKey !== issueKey);
    S.pressroom.feedback.push({ issueKey, value, at: new Date().toISOString() });
    S.pressroom.feedback = S.pressroom.feedback.slice(-300);
    trackEvent("press_feedback_recorded", { issue_key: issueKey, response: value });
    save();
    renderPressroom();
  };

  window.openMembershipPlans = () => {
    openModal(`<div class="plan-modal"><span class="kicker">MAMO BOAT PRESS</span><h2>FREE / BRONZE / SILVER / GOLD</h2><p>価格は検証中です。PILOT版では料金は発生せず、分析の深さだけを4段階で確認します。</p>
      <div class="plan-modal-grid">
        ${Object.entries(PRESS_PLANS).map(([key, plan]) => `<button class="plan-option ${S.pressroom.plan === key ? "current" : ""}" type="button" onclick="selectPilotPlan('${key}');closeModal()"><span>${esc(plan.label)}</span><h3>${esc(plan.name)}</h3><b>${esc(plan.price)}</b><small>${key === "free" ? "基本5項目・安全機能・小さな気づき1件" : key === "bronze" ? "7日・30日と単独条件の比較" : key === "silver" ? "複数条件を組み合わせた週間分析" : "朝刊・週間・月刊・長期変化"}</small></button>`).join("")}
      </div>
      <div class="notice editorial-safety"><b>課金で変わるのは分析の深さです。</b><br>安全介入、データ削除、基本記録は無料のままです。</div>
      <button class="btn secondary full" type="button" onclick="closeModal()">閉じる</button>
    </div>`);
  };

  window.selectPilotPlan = (key) => {
    if (!PRESS_PLANS[key]) return;
    S.pressroom.plan = key;
    const pressEnabled = key === "gold";
    S.pressroom.morningEnabled = pressEnabled;
    S.pressroom.weeklyEnabled = pressEnabled;
    S.pressroom.monthlyEnabled = pressEnabled;
    trackEvent("pilot_plan_selected", { plan: key, billing_started: false });
    save();
    updatePlanUI();
  };

  window.openDeepInterview = () => {
    if (S.pressroom.plan !== "gold") return;
    const themes = ["結果後に次へ進む速さ", "参加額が増える場面", "予定と実際のずれ", "公式サイトへ移動する流れ", "参加しない選択"];
    openModal(`<div class="deep-interview"><span class="kicker">SPECIAL INTERVIEW</span><h2>何を深く知りたいですか？</h2><p>質問数ではなく、本人が選んだテーマだけを詳しく取材します。</p>
      <div class="deep-theme-list">${themes.map((theme) => `<button class="${S.pressroom.deepTheme === theme ? "selected" : ""}" type="button" onclick="saveDeepTheme('${theme}')">${theme}</button>`).join("")}</div>
      <button class="btn secondary full" type="button" onclick="closeModal()">今は選ばない</button></div>`);
  };

  window.saveDeepTheme = (theme) => {
    S.pressroom.deepTheme = String(theme || "").slice(0, 80);
    trackEvent("deep_interview_theme_selected", { theme: S.pressroom.deepTheme });
    save();
    window.closeModal();
    renderAnalysis();
  };

  function renderAnalysis() {
    if (!$("analysisCards") || !$("analysisList")) return;
    $("analysisCards").dataset.insightVersion = "2";
    $("analysisCards").innerHTML = '<div class="stat-card behavior-loading"><div class="eyebrow">直近30日</div><div class="metric">集計中…</div></div>';
    $("analysisList").dataset.insightVersion = "2";
    $("analysisList").innerHTML = '<div class="behavior-insight-loading">マモカモが、普段の自分との差を確認しています…</div>';
    renderPressroom();
    if (
      document.body.dataset.screen === "analysis"
      && typeof window.dispatchEvent === "function"
      && typeof window.CustomEvent === "function"
    ) {
      window.dispatchEvent(new CustomEvent("mamo:analysis-rendered"));
    }
  }

  function analysisSummary() {
    const science = window.MAMO_BEHAVIOR_SCIENCE?.build?.();
    if (science) {
      const durationLabel = (seconds) => {
        if (!Number.isFinite(seconds)) return "未計測";
        if (seconds < 60) return `${Math.max(1, Math.round(seconds))}秒`;
        if (seconds < 3600) return `${Math.round(seconds / 60)}分`;
        return `${(seconds / 3600).toFixed(1)}時間`;
      };
      const planLine = (key, label) => {
        const item = science.plan[key];
        return `${label}: ${item.count}日 / 初閲覧 ${durationLabel(item.firstRaceMedian)} / 初AIR ${durationLabel(item.firstAirMedian)} / AIR実行 ${item.firstAirCount}日`;
      };
      return `MAMO BOAT受動行動分析（本人内比較）
テスター番号: ${S.pilot.participantId}
結果起点: ${science.episodes.length}件（的中 ${science.hit.count} / 不的中 ${science.miss.count}）
次レース閲覧までの中央値: 的中後 ${durationLabel(science.hit.nextRaceMedian)} / 不的中後 ${durationLabel(science.miss.nextRaceMedian)}
次のAIR BETまでの中央値: 的中後 ${durationLabel(science.hit.nextAirMedian)} / 不的中後 ${durationLabel(science.miss.nextAirMedian)}
次のAIR BET額倍率: 的中後 ${Number.isFinite(science.hit.nextStakeRatioMedian) ? science.hit.nextStakeRatioMedian.toFixed(2) + "倍" : "未計測"} / 不的中後 ${Number.isFinite(science.miss.nextStakeRatioMedian) ? science.miss.nextStakeRatioMedian.toFixed(2) + "倍" : "未計測"}
公式投票導線: 的中後 ${science.hit.officialCount}回 / 不的中後 ${science.miss.officialCount}回（購入回数ではない）
公式導線から戻るまで: 的中後 ${durationLabel(science.hit.officialAwayMedian)} / 不的中後 ${durationLabel(science.miss.officialAwayMedian)}

予定から行動:
${planLine("planned", "ある")}
${planLine("undecided", "まだわからない")}
${planLine("none", "ない")}

複数条件の観測材料:
- 不的中後に本人中央値より早く次へ進み、次AIR額も増えた: ${science.signals.missTwoFactor.length}回
- 的中確認後に公式投票導線を開いた: ${science.signals.hitOfficial.length}回
- 朝の予定が「ない」からAIR BETした: ${science.signals.noPlanThenAir.length}日

注意: これは診断や感情推定ではありません。1回は事実として扱い、各結果条件n=5未満は傾向と呼ばないでください。締切までの残り時間・選択可能レース数を併記し、他人ではなく本人の過去と比較してください。勝敗・艇・買い目・賭け金の推奨は禁止です。`;
    }
    const profile = window.MAMO_BEHAVIOR_INSIGHTS_V2?.build?.();
    if (profile) {
      const metrics = profile.metrics;
      const observations = profile.candidates.slice(0, 8).map((item) =>
        `- ${item.title}\n  ${item.observation}\n  根拠: ${item.evidence}`
      ).join("\n");
      return `MAMO BOAT行動分析用データ（直近30日）
テスター番号: ${S.pilot.participantId}
参加記録: ${profile.currentRecords}件 / 参加日 ${metrics.activeDays}日
参加日あたり: ${metrics.dailyAverage == null ? "未集計" : metrics.dailyAverage.toFixed(1) + "レース"}
「なんとなく」参加: ${metrics.casualCount}回
1レース平均買い目数: ${metrics.averageLines == null ? "未集計" : metrics.averageLines.toFixed(1) + "点"}
1レース平均AIR BET額: ${metrics.averageStake == null ? "未集計" : Math.round(metrics.averageStake) + "B"}
公式投票サイトへの移動: ${metrics.officialExits}回（購入回数ではありません）
購読プラン（PILOT）: ${profile.plan}

本人の普段との比較:
${observations || "比較できる条件を蓄積中"}

勝敗・艇・買い目・賭け金を推奨せず、記録された事実、本人の過去との比較、短い問いだけを作成してください。診断・説教・因果の断定は禁止です。`;
    }
    const stats = C.behaviorStats(S.records);
    return `MAMO BOAT行動分析用データ
テスター番号: ${S.pilot.participantId}
記録数: ${S.records.length}
仮想投票へ置き換えた金額: ${C.savedTotals(S.records).all}円
B残高: ${S.coins}B
B的中: ${stats.virtualHits}件
公式投票への移動: ${S.realBetExits.length}回
購読プラン（PILOT）: ${S.pressroom.plan}

勝敗・艇・買い目・賭け金を推奨せず、記録された事実、本人の過去との比較、短い問いだけを作成してください。診断・説教・現金を守ったという断定は禁止です。`;
  }

  window.copyAnalysis = async () => {
    const text = analysisSummary();
    try {
      await navigator.clipboard.writeText(text);
      alert("AI分析用サマリーをコピーしました。");
    } catch (error) {
      prompt("コピーしてください", text);
    }
  };

  function renderSettings() {
    if (!$("syncStats")) return;
    const stats = DATA.quality?.stats || {};
    $("syncStats").innerHTML = `<b>${esc(statusText())}</b><br>
      本日の開催 ${stats.scheduleVenues || 0}場 / ${stats.scheduleRaces || 0}レース / ${stats.scheduleEntries || 0}艇<br>
      確定結果 ${stats.completedResultRaces || 0}レース / 払戻情報 ${stats.totalPayoutEntries || stats.sanrenshoPayouts || 0}件<br>
      参考オッズ ${stats.oddsRaces || 0}レース / 最終データ時刻 ${timeText(DATA.generatedAt)}`;
    renderPressSettings();
    renderPilotSettings();
  }

  function renderPressSettings() {
    updatePlanUI();
  }

  window.togglePressSetting = (key, checked) => {
    if (!["morningEnabled", "weeklyEnabled", "monthlyEnabled"].includes(key)) return;
    if (S.pressroom.plan !== "gold") {
      S.pressroom[key] = false;
      updatePlanUI();
      alert("朝刊・週間・月刊の発行設定はGOLD / MAMO PRESSで利用できます。");
      return;
    }
    S.pressroom[key] = checked === true;
    trackEvent("press_preferences_saved", {
      morning_enabled: S.pressroom.morningEnabled,
      weekly_enabled: S.pressroom.weeklyEnabled,
      monthly_enabled: S.pressroom.monthlyEnabled,
      display_mode: S.pressroom.displayMode,
    });
    save();
    updatePlanUI();
    renderHomePressTeaser();
  };

  window.savePressSettings = () => {
    if (S.pressroom.plan !== "gold") return;
    S.pressroom.morningEnabled = $("morningToggle")?.checked === true;
    S.pressroom.weeklyEnabled = $("weeklyToggle")?.checked === true;
    S.pressroom.monthlyEnabled = $("monthlyToggle")?.checked === true;
    trackEvent("press_preferences_saved", {
      morning_enabled: S.pressroom.morningEnabled,
      weekly_enabled: S.pressroom.weeklyEnabled,
      monthly_enabled: S.pressroom.monthlyEnabled,
      display_mode: S.pressroom.displayMode,
    });
    save();
    document.body.classList.toggle("simple-press", S.pressroom.displayMode === "simple");
    renderPressSettings();
    renderHomePressTeaser();
  };

  function renderPilotSettings() {
    if (!$("pilotStatus")) return;
    const pending = S.pilot.events.filter((item) => !item.sent_at).length;
    $("pilotParticipantId").value = S.pilot.participantId;
    $("pilotConsent").checked = S.pilot.consent;
    const collectorState = collectorReady()
      ? S.pilot.consent
        ? S.pilot.lastSyncAt
          ? '<b class="pilot-good">中央集約：送信済み</b>'
          : '<b class="pilot-good">中央集約：接続済み・初回送信待ち</b>'
        : '<b>中央集約：接続済み・同意OFF</b>'
      : '<b class="pilot-warn">中央集約：未接続（現在は端末内保存のみ）</b>';
    $("pilotStatus").innerHTML = `${collectorState}<br>
      テスター番号 ${esc(S.pilot.participantId)} / 端末内イベント ${fmt(S.pilot.events.length)}件 / 未送信 ${fmt(pending)}件 / 送信済み ${fmt(S.pilot.sentCount)}件
      ${S.pilot.lastSyncAt ? `<br>最終送信 ${new Date(S.pilot.lastSyncAt).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}` : ""}
      ${S.pilot.lastError ? `<br><span class="pilot-error">直近エラー：${esc(S.pilot.lastError)}</span>` : ""}`;
  }

  window.savePilotSettings = () => {
    const participantId = String($("pilotParticipantId").value || "")
      .trim()
      .replace(/[^A-Za-z0-9_-]/g, "-")
      .slice(0, 40);
    if (participantId.length < 3) {
      return alert("テスター番号は英数字・ハイフンで3文字以上にしてください。例：P01");
    }
    const previousId = S.pilot.participantId;
    S.pilot.participantId = participantId;
    S.pilot.consent = $("pilotConsent").checked;
    S.pilot.events.forEach((event) => {
      if (!event.sent_at && event.participant_id === previousId) {
        event.participant_id = participantId;
      }
    });
    trackEvent("pilot_settings_saved", {
      consent: S.pilot.consent,
      collector_configured: collectorReady(),
      participant_changed: previousId !== participantId,
    });
    save();
    renderPilotSettings();
    if (S.pilot.consent && collectorReady()) flushPilotEvents();
    alert(collectorReady()
      ? "計測設定を保存しました。未送信データを安全に送信します。"
      : "計測設定を保存しました。現在は端末内に記録されます。中央集約先の接続後にまとめて送信できます。");
  };

  window.sendPilotDataNow = async (button) => {
    if (!S.pilot.consent) return alert("先に匿名データ送信への同意を有効にしてください。");
    if (!collectorReady()) return alert("中央集約先がまだ接続されていません。データは端末内に残り、JSON・CSVで書き出せます。");
    if (button) {
      button.disabled = true;
      button.textContent = "送信中…";
    }
    const result = await flushPilotEvents();
    if (button && document.body.contains(button)) {
      button.disabled = false;
      button.textContent = "未送信データを送る";
    }
    renderPilotSettings();
    alert(result?.ok ? `${result.sent || 0}件を送信しました。` : "送信できませんでした。未送信データは端末内に残っています。");
  };

  function csvCell(value) {
    const text = String(value == null ? "" : value).replaceAll('"', '""');
    return `"${text}"`;
  }

  window.exportPilotCSV = () => {
    const header = [
      "event_id", "study_id", "participant_id", "session_id", "occurred_at",
      "event_name", "app_version", "screen", "race_date", "venue_code",
      "race_no", "payload_json", "sent_at",
    ];
    const rows = S.pilot.events.map((event) => [
      event.event_id, event.study_id, event.participant_id, event.session_id,
      event.occurred_at, event.event_name, event.app_version, event.screen,
      event.race_date, event.venue_code, event.race_no,
      JSON.stringify(event.payload || {}), event.sent_at,
    ]);
    const csv = `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const anchor = document.createElement("a");
    const url = URL.createObjectURL(blob);
    anchor.href = url;
    anchor.download = `mamoboat-pilot-${S.pilot.participantId}-${C.jstDate()}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    trackEvent("pilot_csv_exported", { event_count: S.pilot.events.length });
  };

  window.reloadData = async (button) => {
    if (button) {
      button.disabled = true;
      button.textContent = "更新しています…";
    }
    const result = await loadOfficialData(true);
    trackEvent("official_data_refresh", {
      success: result?.ok === true,
      generated_at: DATA.generatedAt || null,
      schedule_venues: Number(DATA.quality?.stats?.scheduleVenues) || 0,
      completed_results: Number(DATA.quality?.stats?.completedResultRaces) || 0,
    });
    if (button && document.body.contains(button)) {
      button.disabled = false;
      button.textContent = "最新情報に更新";
    }
    if (result?.ok) {
      const stats = DATA.quality?.stats || {};
      openModal(`<div class="instant-result success"><span class="kicker">DATA UPDATED</span><h2>最新情報に更新しました</h2>
        <div class="notice good"><b>${stats.scheduleVenues || 0}場 / ${stats.scheduleRaces || 0}レース</b><br>結果反映 ${stats.completedResultRaces || 0}R / 参考オッズ ${stats.oddsRaces || 0}R</div>
        <p>データ時刻 ${timeText(DATA.generatedAt)}。結果待ちの記録も同時に確認しました。</p>
        <button class="btn primary full" type="button" onclick="closeModal()">閉じる</button></div>`);
    } else {
      openModal(`<div class="instant-result"><h2>更新できませんでした</h2><div class="notice warn">通信状態を確認して、もう一度お試しください。直前まで表示していた情報と記録は残っています。</div><button class="btn secondary full" type="button" onclick="closeModal()">閉じる</button></div>`);
    }
  };
  window.exportData = () => {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: "application/json" });
    const anchor = document.createElement("a");
    const url = URL.createObjectURL(blob);
    anchor.href = url;
    anchor.download = `mamoboat-records-v401-${C.jstDate()}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  window.resetData = () => {
    if (!confirm("投票・行動イベント・新聞への回答をすべて初期化しますか？この操作は取り消せません。必要なら先にJSONを書き出してください。")) return;
    const accepted = S.accepted;
    const participantId = S.pilot.participantId;
    const consent = S.pilot.consent;
    const pressroom = { ...S.pressroom, feedback: [] };
    S = fresh();
    S.accepted = accepted;
    S.pilot.participantId = participantId;
    S.pilot.consent = consent;
    S.pressroom = pressroom;
    [
      "mamoboat_record_v1",
      "mamoboat_behavior_science_v1",
      "mamoboat_decision_events_v1",
      "mamoboat_decision_journeys_v1",
      "mamoboat_behavior_feedback_v2",
      "mamoboat_baseline_interventions_v1",
      "mamoboat_intervention_history_v1",
      "mamoboat_compound_realtime_shown_v1",
      "mamoboat_ai_safe_events",
      "mamoboat_ai_phase1_events",
      "mamoboat_morning_press_read_v1",
      "mamoboat_push_open_log_v1",
    ].forEach((key) => localStorage.removeItem(key));
    save();
    renderAll();
    window.go("home");
  };

  function renderAll() {
    if (!document.body.dataset.screen) document.body.dataset.screen = "home";
    document.body.classList.toggle("simple-press", S.pressroom.displayMode === "simple");
    $("onboard").classList.toggle("show", !S.accepted);
    if ($("pilotConsentOnboard")) $("pilotConsentOnboard").checked = S.pilot.consent;
    renderOnboard();
    $("topCoins").textContent = `${fmt(S.coins)} B`;
    renderHome();
    renderVenues();
    renderRace();
    renderRecords();
    renderAnalysis();
    renderSettings();
  }

  window.addEventListener("mamo:state-synced", () => {
    S = load();
    renderAll();
  });

  trackEvent("app_opened", {
    returning_user: S.accepted === true,
    local_records: S.records.length,
    collector_configured: collectorReady(),
    ...window.MAMO_ATTRIBUTION,
  });
  renderAll();
  setTimeout(initializeBasicStats, 500);
  loadOfficialData().finally(() => autoRefreshPendingResults());
  setInterval(() => {
    if (!document.hidden) {
      updateTimeDisplays();
      refreshCurrentRaceFacts(false);
    }
  }, 10 * 1000);
 setInterval(() => {
  if (!document.hidden) autoRefreshPendingResults();
}, 60 * 1000);
 setInterval(() => {
  if (!document.hidden && Date.now() - lastLoadAt >= refreshDelay()) {
    loadOfficialData();
  }
}, 30 * 1000);
 document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    reportBasicPresence();
    autoRefreshPendingResults();

    if (Date.now() - lastLoadAt >= refreshDelay()) {
      loadOfficialData();
    }
    if ((document.body.dataset.screen || "home") === "race") {
      refreshCurrentRaceFacts(true);
    }
  } else {
    flushPilotEvents();
  }
});

})();
