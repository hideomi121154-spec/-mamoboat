/* MAMO BOAT — independent quantitative analysis shell.
 * Navigation + read-only analysis surfaces.
 * The shell owns loading analysis modules so an older controlling Service Worker
 * cannot deliver a new shell without its matching dependencies.
 * No AIR BET, wallet, records, pressroom, SHOP, or calculation state is mutated here.
 */
(() => {
  "use strict";
  if (window.__MAMO_QUANT_ANALYSIS_SHELL_V11__) return;
  window.__MAMO_QUANT_ANALYSIS_SHELL_V11__ = true;

  const SCREEN_ID = "quantAnalysis";
  const NAV_ID = "nav-quantAnalysis";
  const BASIC_SCRIPT_SRC = "mamo-quant-analysis-basic.js?v=20260912-7";
  const BASIC_SCRIPT_SELECTOR = 'script[data-mamo-quant-analysis-basic="1"]';
  const PERFORMANCE_SCRIPT_SRC = "mamo-quant-analysis-odds-performance.js?v=20260912-1";
  const PERFORMANCE_SCRIPT_SELECTOR = 'script[data-mamo-quant-analysis-odds-performance="1"]';
  const CAPITAL_SCRIPT_SRC = "mamo-quant-analysis-capital.js?v=20260913-3";
  const CAPITAL_SCRIPT_SELECTOR = 'script[data-mamo-quant-analysis-capital="1"]';
  const COMPARISON_SCRIPT_SRC = "mamo-quant-analysis-comparison.js?v=20260913-1";
  const COMPARISON_SCRIPT_SELECTOR = 'script[data-mamo-quant-analysis-comparison="1"]';
  const RISK_SCRIPT_SRC = "mamo-quant-analysis-risk-profile.js?v=20260913-1";
  const RISK_SCRIPT_SELECTOR = 'script[data-mamo-quant-analysis-risk-profile="1"]';
  const DATA_SCRIPT_SRC = "mamo-quant-analysis-data-foundation.js?v=20260913-1";
  const DATA_SCRIPT_SELECTOR = 'script[data-mamo-quant-analysis-data-foundation="1"]';
  const INTEGRATED_SCRIPT_SRC = "mamo-quant-analysis-integrated.js?v=20260913-2";
  const INTEGRATED_SCRIPT_SELECTOR = 'script[data-mamo-quant-analysis-integrated="1"]';
  const DASHBOARD_SCRIPT_SRC = "mamo-quant-analysis-dashboard.js?v=20261208-5";
  const DASHBOARD_SCRIPT_SELECTOR = 'script[data-mamo-quant-analysis-dashboard="1"]';
  const DASHBOARD_STYLE_HREF = "mamo-quant-analysis-dashboard.css?v=20261208-5";
  const DASHBOARD_STYLE_SELECTOR = 'link[data-mamo-quant-analysis-dashboard-style="1"]';

  function buildIntro(section) {
    const intro = document.createElement("div");
    intro.className = "page-intro";
    const copy = document.createElement("div");
    const kicker = document.createElement("span");
    kicker.className = "kicker";
    kicker.textContent = "MAMO ANALYSIS";
    const title = document.createElement("h1");
    title.textContent = "分析";
    const lead = document.createElement("p");
    lead.textContent = "分析データを読み込んでいます。";
    lead.setAttribute("role", "status");
    copy.append(kicker, title, lead);
    intro.appendChild(copy);
    section.appendChild(intro);
  }

  function buildBasicSection(section) {
    const heading = document.createElement("div");
    heading.className = "section-head small";
    const headingCopy = document.createElement("div");
    const number = document.createElement("span");
    number.className = "section-number";
    number.textContent = "STEP 2";
    const title = document.createElement("h2");
    title.textContent = "基本分析";
    headingCopy.append(number, title);
    const meta = document.createElement("span");
    meta.className = "section-meta";
    meta.textContent = "読み取り専用";
    heading.append(headingCopy, meta);

    const mount = document.createElement("div");
    mount.id = "mamoQuantAnalysisBasic";
    const panel = document.createElement("div");
    panel.className = "panel";
    const panelTitle = document.createElement("h2");
    panelTitle.textContent = "基本データを読み込み中です";
    const copy = document.createElement("p");
    copy.textContent = "記録データを変更せず、現在残高・AIR BET回数・的中率・平均BETを集計します。";
    panel.append(panelTitle, copy);
    mount.appendChild(panel);

    const performanceMount = document.createElement("div");
    performanceMount.id = "mamoQuantAnalysisOddsPerformance";
    const capitalMount = document.createElement("div");
    capitalMount.id = "mamoQuantAnalysisCapital";
    const comparisonMount = document.createElement("div");
    comparisonMount.id = "mamoQuantAnalysisComparison";
    const riskMount = document.createElement("div");
    riskMount.id = "mamoQuantAnalysisRiskProfile";
    const dataMount = document.createElement("div");
    dataMount.id = "mamoQuantAnalysisDataFoundation";
    const integratedMount = document.createElement("div");
    integratedMount.id = "mamoQuantAnalysisIntegrated";
    const dashboardMount = document.createElement("div");
    dashboardMount.id = "mamoQuantAnalysisDashboard";
    dashboardMount.hidden = true;

    const legacy = document.createElement("div");
    legacy.id = "mamoQuantAnalysisLegacy";
    legacy.dataset.mamoQuantAnalysisLegacy = "1";
    legacy.hidden = true;
    legacy.append(heading, mount, performanceMount, capitalMount, comparisonMount, riskMount, dataMount, integratedMount);

    section.append(dashboardMount, legacy);
  }

  function showFailure(mountId, titleText, copyText) {
    const mount = document.getElementById(mountId);
    if (!mount) return;
    const panel = document.createElement("div");
    panel.className = "panel";
    const title = document.createElement("h2");
    title.textContent = titleText;
    const copy = document.createElement("p");
    copy.textContent = copyText;
    panel.append(title, copy);
    mount.replaceChildren(panel);
    const status = document.getElementById(SCREEN_ID)?.querySelector(".page-intro p");
    if (status) status.textContent = "分析を読み込めませんでした。画面を開き直してください。記録は変更されていません。";
  }

  const showBasicLoadFailure = () => showFailure(
    "mamoQuantAnalysisBasic",
    "基本分析を読み込めませんでした",
    "画面を開き直しても同じ場合は、分析モジュールの配信状態を確認してください。記録データは変更されていません。"
  );
  const showPerformanceLoadFailure = () => showFailure(
    "mamoQuantAnalysisOddsPerformance",
    "オッズ帯別成績を読み込めませんでした",
    "既存の分析結果には影響ありません。画面を開き直しても同じ場合は配信状態を確認してください。"
  );
  const showCapitalLoadFailure = () => showFailure(
    "mamoQuantAnalysisCapital",
    "資金耐久分析を読み込めませんでした",
    "既存の分析結果には影響ありません。画面を開き直しても同じ場合は配信状態を確認してください。"
  );
  const showComparisonLoadFailure = () => showFailure(
    "mamoQuantAnalysisComparison",
    "比較分析を読み込めませんでした",
    "既存の分析結果には影響ありません。画面を開き直しても同じ場合は配信状態を確認してください。"
  );
  const showRiskLoadFailure = () => showFailure(
    "mamoQuantAnalysisRiskProfile",
    "実績リスク分析を読み込めませんでした",
    "既存の分析結果には影響ありません。画面を開き直しても同じ場合は配信状態を確認してください。"
  );
  const showDataLoadFailure = () => showFailure(
    "mamoQuantAnalysisDataFoundation",
    "分析データの土台を読み込めませんでした",
    "既存の分析結果には影響ありません。画面を開き直しても同じ場合は配信状態を確認してください。"
  );
  const showIntegratedLoadFailure = () => showFailure(
    "mamoQuantAnalysisIntegrated",
    "統合分析を読み込めませんでした",
    "既存の分析結果には影響ありません。画面を開き直しても同じ場合は配信状態を確認してください。"
  );

  function renderDashboard() {
    const render = window.MAMO_QUANT_ANALYSIS_DASHBOARD?.render;
    return typeof render === "function" && render() === true;
  }

  function ensureDashboardStyle() {
    if (document.querySelector(DASHBOARD_STYLE_SELECTOR)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = DASHBOARD_STYLE_HREF;
    link.dataset.mamoQuantAnalysisDashboardStyle = "1";
    document.head.appendChild(link);
  }

  function ensureDashboardModule() {
    ensureDashboardStyle();
    if (renderDashboard()) return;
    const existing = document.querySelector(DASHBOARD_SCRIPT_SELECTOR);
    if (existing) {
      existing.addEventListener("load", () => renderDashboard(), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = DASHBOARD_SCRIPT_SRC;
    script.async = true;
    script.dataset.mamoQuantAnalysisDashboard = "1";
    script.addEventListener("load", () => renderDashboard(), { once: true });
    script.addEventListener("error", () => showFailure("mamoQuantAnalysisBasic", "分析を読み込めませんでした", "画面を開き直してください。"), { once: true });
    document.head.appendChild(script);
  }

  function renderIntegrated() {
    const render = window.MAMO_QUANT_INTEGRATED?.render;
    return typeof render === "function" && render() === true;
  }

  function ensureIntegratedModule() {
    if (renderIntegrated()) {
      ensureDashboardModule();
      return;
    }
    const existing = document.querySelector(INTEGRATED_SCRIPT_SELECTOR);
    if (existing) {
      existing.addEventListener("load", () => {
        if (!renderIntegrated()) {
          showIntegratedLoadFailure();
          return;
        }
        ensureDashboardModule();
      }, { once: true });
      existing.addEventListener("error", showIntegratedLoadFailure, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = INTEGRATED_SCRIPT_SRC;
    script.async = true;
    script.dataset.mamoQuantAnalysisIntegrated = "1";
    script.addEventListener("load", () => {
      if (!renderIntegrated()) {
        showIntegratedLoadFailure();
        return;
      }
      ensureDashboardModule();
    }, { once: true });
    script.addEventListener("error", showIntegratedLoadFailure, { once: true });
    document.head.appendChild(script);
  }

  function renderDataFoundation() {
    const render = window.MAMO_QUANT_DATA_FOUNDATION?.render;
    return typeof render === "function" && render() === true;
  }

  function ensureDataFoundationModule() {
    if (renderDataFoundation()) {
      ensureIntegratedModule();
      return;
    }
    const existing = document.querySelector(DATA_SCRIPT_SELECTOR);
    if (existing) {
      existing.addEventListener("load", () => {
        if (!renderDataFoundation()) {
          showDataLoadFailure();
          return;
        }
        ensureIntegratedModule();
      }, { once: true });
      existing.addEventListener("error", showDataLoadFailure, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = DATA_SCRIPT_SRC;
    script.async = true;
    script.dataset.mamoQuantAnalysisDataFoundation = "1";
    script.addEventListener("load", () => {
      if (!renderDataFoundation()) {
        showDataLoadFailure();
        return;
      }
      ensureIntegratedModule();
    }, { once: true });
    script.addEventListener("error", showDataLoadFailure, { once: true });
    document.head.appendChild(script);
  }

  function renderRiskProfile() {
    const render = window.MAMO_QUANT_RISK_PROFILE?.render;
    return typeof render === "function" && render() === true;
  }

  function ensureRiskProfileModule() {
    if (renderRiskProfile()) {
      ensureDataFoundationModule();
      return;
    }
    const existing = document.querySelector(RISK_SCRIPT_SELECTOR);
    if (existing) {
      existing.addEventListener("load", () => {
        if (!renderRiskProfile()) {
          showRiskLoadFailure();
          return;
        }
        ensureDataFoundationModule();
      }, { once: true });
      existing.addEventListener("error", showRiskLoadFailure, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = RISK_SCRIPT_SRC;
    script.async = true;
    script.dataset.mamoQuantAnalysisRiskProfile = "1";
    script.addEventListener("load", () => {
      if (!renderRiskProfile()) {
        showRiskLoadFailure();
        return;
      }
      ensureDataFoundationModule();
    }, { once: true });
    script.addEventListener("error", showRiskLoadFailure, { once: true });
    document.head.appendChild(script);
  }

  function renderComparison() {
    const render = window.MAMO_QUANT_COMPARISON?.render;
    return typeof render === "function" && render() === true;
  }

  function ensureComparisonModule() {
    if (renderComparison()) {
      ensureRiskProfileModule();
      return;
    }
    const existing = document.querySelector(COMPARISON_SCRIPT_SELECTOR);
    if (existing) {
      existing.addEventListener("load", () => {
        if (!renderComparison()) {
          showComparisonLoadFailure();
          return;
        }
        ensureRiskProfileModule();
      }, { once: true });
      existing.addEventListener("error", showComparisonLoadFailure, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = COMPARISON_SCRIPT_SRC;
    script.async = true;
    script.dataset.mamoQuantAnalysisComparison = "1";
    script.addEventListener("load", () => {
      if (!renderComparison()) {
        showComparisonLoadFailure();
        return;
      }
      ensureRiskProfileModule();
    }, { once: true });
    script.addEventListener("error", showComparisonLoadFailure, { once: true });
    document.head.appendChild(script);
  }

  function renderCapital() {
    const render = window.MAMO_QUANT_CAPITAL?.render;
    return typeof render === "function" && render() === true;
  }

  function ensureCapitalModule() {
    if (renderCapital()) {
      ensureComparisonModule();
      return;
    }
    const existing = document.querySelector(CAPITAL_SCRIPT_SELECTOR);
    if (existing) {
      existing.addEventListener("load", () => {
        if (!renderCapital()) {
          showCapitalLoadFailure();
          return;
        }
        ensureComparisonModule();
      }, { once: true });
      existing.addEventListener("error", showCapitalLoadFailure, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = CAPITAL_SCRIPT_SRC;
    script.async = true;
    script.dataset.mamoQuantAnalysisCapital = "1";
    script.addEventListener("load", () => {
      if (!renderCapital()) {
        showCapitalLoadFailure();
        return;
      }
      ensureComparisonModule();
    }, { once: true });
    script.addEventListener("error", showCapitalLoadFailure, { once: true });
    document.head.appendChild(script);
  }

  function renderPerformance() {
    const render = window.MAMO_QUANT_ODDS_PERFORMANCE?.render;
    return typeof render === "function" && render() === true;
  }

  function ensurePerformanceModule() {
    if (renderPerformance()) {
      ensureCapitalModule();
      return;
    }
    const existing = document.querySelector(PERFORMANCE_SCRIPT_SELECTOR);
    if (existing) {
      existing.addEventListener("load", () => {
        if (!renderPerformance()) {
          showPerformanceLoadFailure();
          return;
        }
        ensureCapitalModule();
      }, { once: true });
      existing.addEventListener("error", showPerformanceLoadFailure, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = PERFORMANCE_SCRIPT_SRC;
    script.async = true;
    script.dataset.mamoQuantAnalysisOddsPerformance = "1";
    script.addEventListener("load", () => {
      if (!renderPerformance()) {
        showPerformanceLoadFailure();
        return;
      }
      ensureCapitalModule();
    }, { once: true });
    script.addEventListener("error", showPerformanceLoadFailure, { once: true });
    document.head.appendChild(script);
  }

  function renderBasic() {
    const render = window.MAMO_QUANT_ANALYSIS_BASIC?.render;
    return typeof render === "function" && render() === true;
  }

  function onBasicReady() {
    if (!renderBasic()) {
      showBasicLoadFailure();
      return;
    }
    ensurePerformanceModule();
  }

  function ensureBasicModule() {
    if (renderBasic()) {
      ensurePerformanceModule();
      return;
    }
    const existing = document.querySelector(BASIC_SCRIPT_SELECTOR);
    if (existing) {
      existing.addEventListener("load", onBasicReady, { once: true });
      existing.addEventListener("error", showBasicLoadFailure, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = BASIC_SCRIPT_SRC;
    script.async = true;
    script.dataset.mamoQuantAnalysisBasic = "1";
    script.addEventListener("load", onBasicReady, { once: true });
    script.addEventListener("error", showBasicLoadFailure, { once: true });
    document.head.appendChild(script);
  }

  function ensureScreen() {
    let section = document.getElementById(SCREEN_ID);
    if (!section) {
      section = document.createElement("section");
      section.id = SCREEN_ID;
      section.className = "screen";
      section.setAttribute("aria-labelledby", "mamoQuantAnalysisTitle");
      buildIntro(section);
      section.querySelector("h1")?.setAttribute("id", "mamoQuantAnalysisTitle");
      buildBasicSection(section);
      const anchor = document.getElementById("screens") || document.querySelector("main") || document.body;
      anchor.appendChild(section);
    }
    return section;
  }

  function activateScreen() {
    const target = ensureScreen();
    document.querySelectorAll(".screen").forEach((screen) => {
      screen.classList.toggle("active", screen === target);
    });
    document.querySelectorAll(".bottom-nav button, .bottom-nav .nav-item").forEach((item) => {
      item.classList.toggle("active", item.id === NAV_ID);
    });
    window.scrollTo({ top: 0, behavior: "auto" });
    ensureBasicModule();
  }

  function ensureNavigation() {
    if (document.getElementById(NAV_ID)) return;
    const nav = document.querySelector(".bottom-nav");
    if (!nav) return;
    const button = document.createElement("button");
    button.type = "button";
    button.id = NAV_ID;
    button.className = "nav-item";
    button.setAttribute("aria-label", "分析");
    const icon = document.createElement("span");
    icon.className = "nav-icon";
    icon.textContent = "▥";
    const label = document.createElement("span");
    label.className = "nav-label";
    label.textContent = "分析";
    button.append(icon, label);
    button.addEventListener("click", activateScreen);
    nav.appendChild(button);
  }

  function init() {
    ensureScreen();
    ensureNavigation();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
