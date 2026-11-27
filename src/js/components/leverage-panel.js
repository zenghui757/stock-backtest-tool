/**
 * ============================================================
 * 杠杆模拟器面板（leverage-panel.js）
 * createLeveragePanel(scope, prefix)：组装符号选择 + 杠杆参数 + 双K线对比 +
 * 结果指标。复用 createSymbolSection 加载真实行情；按日重置计算杠杆虚拟标的
 * （含年费按日计提复利）；输出期末净值/收益率/标的收益率/最大回撤/年费损耗/超额收益。
 * 返回 { refreshCharts, onLangChange, onThemeOrColorChange }。
 * ============================================================
 */
function createLeveragePanel(scope, prefix) {
  const $ = (q) => scope.querySelector(q.replace(/^#/, `#${prefix}`));
  const $$ = (q) => Array.from(scope.querySelectorAll(q));

  const pState = {
    series: [],
    levSeries: [],
    currentAsset: "us",
    currentRangeKey: "5y",
    source: "tencent",
    klineGran: "day",
    klineView: null,
    lastResult: null,
  };

  const panel = { scope, prefix, $, $$, pState };
  panel.fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : "—");

  panel.els = {
    symbolInput: $(`#symbolInput`),
    symbolOptions: $(`#symbolOptions`),
    suggestPanel: $(`#fundSuggest`),
    assetTabButtons: $$(".asset-tab"),
    rangeTabButtons: $$(".range-tab"),
    metricsContainer: $(`#metrics`),
    sourceSelect: $(`#sourceSelect`),
    apiStatus: $(`#apiStatus`),
    leverageInput: $(`#leverage`),
    directionInput: $(`#direction`),
    annualFeeInput: $(`#annualFee`),
    runBtn: $(`#runBtn`),
    underlyingCanvas: $(`#underlyingKline`),
    underlyingStatus: $(`#underlyingStatus`),
    leveragedCanvas: $(`#leveragedKline`),
    leveragedStatus: $(`#leveragedStatus`),
    resultMessageEl: $(`#resultMessage`),
    klineTabButtons: $$(".kline-tab"),
    glossaryEl: $(`#glossary`),
  };

  // ====== 通用辅助 ======
  function setStatus(message) {
    if (!panel.els.apiStatus) return;
    if (message === undefined) return;
    panel.els.apiStatus.textContent = message;
    panel.els.apiStatus.hidden = !message;
  }
  function setResultMessage(message) {
    if (!panel.els.resultMessageEl) return;
    panel.els.resultMessageEl.textContent = message || "";
  }
  panel.setStatus = setStatus;
  panel.setResultMessage = setResultMessage;

  // ====== 杠杆虚拟标的计算（每日重置 + 年费按日复利） ======
  function computeLeveraged(feeOverride) {
    const lev = Number(panel.els.leverageInput?.value) || 3;
    const dir = panel.els.directionInput?.value === "short" ? -1 : 1;
    const fee = feeOverride == null
      ? Math.max(0, readNumberValue(panel.els.annualFeeInput) || 0)
      : feeOverride;
    const feeFactor = fee > 0 ? 1 - (fee / 100) / 365 : 1;
    const mult = lev * dir;
    const src = pState.series;
    if (!src || src.length < 2) return [];
    const out = [];
    let prev = src[0].close;
    out.push({ date: src[0].date, open: prev, high: prev, low: prev, close: prev });
    for (let i = 1; i < src.length; i++) {
      const b = src[i - 1].close;
      const rO = (src[i].open - b) / b;
      const rH = (src[i].high - b) / b;
      const rL = (src[i].low - b) / b;
      const rC = (src[i].close - b) / b;
      const o = prev * (1 + mult * rO) * feeFactor;
      const h = prev * (1 + mult * rH) * feeFactor;
      const l = prev * (1 + mult * rL) * feeFactor;
      const c = prev * (1 + mult * rC) * feeFactor;
      const aH = Math.max(o, c, h);
      const aL = Math.min(o, c, l);
      out.push({ date: src[i].date, open: o, high: aH, low: aL, close: c });
      prev = c;
    }
    return out;
  }
  function buildLeveraged() {
    pState.levSeries = computeLeveraged(null);
  }

  // ====== K线绘制（双图共用周期/视口） ======
  function candleCount() {
    return pState.series.length;
  }
  function drawUnderlying() {
    renderKlineChart(
      panel.els.underlyingCanvas, panel.els.underlyingStatus,
      pState.series, pState.klineGran, [], [], panel.fmt, pState.klineView
    );
  }
  function drawLeveraged() {
    renderKlineChart(
      panel.els.leveragedCanvas, panel.els.leveragedStatus,
      pState.levSeries, pState.klineGran, [], [], panel.fmt, pState.klineView
    );
  }
  function drawBoth() {
    drawUnderlying();
    drawLeveraged();
  }

  function klineZoom(scaleIn) {
    const total = candleCount();
    if (!total) return;
    let start = 0;
    let end = total - 1;
    if (pState.klineView) {
      start = Math.max(0, Math.min(total - 1, pState.klineView.start));
      end = Math.max(start, Math.min(total - 1, pState.klineView.end));
    }
    const range = end - start + 1;
    const newRange = scaleIn
      ? Math.max(8, Math.floor(range * 0.6))
      : Math.min(total, Math.ceil(range / 0.6));
    const center = start + (range - 1) / 2;
    let newStart = Math.round(center - (newRange - 1) / 2);
    newStart = Math.max(0, Math.min(total - newRange, newStart));
    const newEnd = newStart + newRange - 1;
    pState.klineView = newStart <= 0 && newEnd >= total - 1 ? null : { start: newStart, end: newEnd };
    drawBoth();
  }
  function klinePan(direction) {
    const total = candleCount();
    if (!total || !pState.klineView) return;
    const start = Math.max(0, Math.min(total - 1, pState.klineView.start));
    const end = Math.max(start, Math.min(total - 1, pState.klineView.end));
    const range = end - start + 1;
    const shift = Math.max(1, Math.floor(range * 0.25));
    let newStart = start + direction * shift;
    let newEnd = end + direction * shift;
    if (newStart < 0) { newStart = 0; newEnd = Math.min(total - 1, newStart + range - 1); }
    if (newEnd > total - 1) { newEnd = total - 1; newStart = Math.max(0, newEnd - range + 1); }
    pState.klineView = newStart <= 0 && newEnd >= total - 1 ? null : { start: newStart, end: newEnd };
    drawBoth();
  }

  // 工具栏：周期切换
  panel.els.klineTabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const gran = btn.dataset.gran || "day";
      if (gran === pState.klineGran) return;
      pState.klineGran = gran;
      pState.klineView = null;
      panel.els.klineTabButtons.forEach((b) => b.classList.toggle("is-active", b.dataset.gran === gran));
      drawBoth();
    });
  });
  const zoomInBtn = $(`#klineZoomIn`);
  const zoomOutBtn = $(`#klineZoomOut`);
  const panLeftBtn = $(`#klinePanLeft`);
  const panRightBtn = $(`#klinePanRight`);
  if (zoomInBtn) attachHoldRepeat(zoomInBtn, () => klineZoom(true));
  if (zoomOutBtn) attachHoldRepeat(zoomOutBtn, () => klineZoom(false));
  if (panLeftBtn) attachHoldRepeat(panLeftBtn, () => klinePan(-1));
  if (panRightBtn) attachHoldRepeat(panRightBtn, () => klinePan(1));

  // 全屏：逐图
  function bindFullscreen(btn, canvas) {
    if (!btn || !canvas) return;
    btn.addEventListener("click", () => {
      if (document.fullscreenElement === canvas) document.exitFullscreen().catch(() => {});
      else canvas.requestFullscreen().catch(() => {});
    });
    document.addEventListener("fullscreenchange", () => {
      if (document.fullscreenElement === canvas || !document.fullscreenElement) drawBoth();
    });
  }
  bindFullscreen($(`#underlyingFullscreen`), panel.els.underlyingCanvas);
  bindFullscreen($(`#leveragedFullscreen`), panel.els.leveragedCanvas);

  // 画布手势（滚轮缩放 + 拖动平移），双图共享视口状态
  attachKlineGestures(panel.els.underlyingCanvas, {
    totalCount: candleCount,
    getView: () => (pState.klineView ? { ...pState.klineView } : null),
    setView: (v) => { pState.klineView = v; },
    redraw: drawBoth,
  });
  attachKlineGestures(panel.els.leveragedCanvas, {
    totalCount: candleCount,
    getView: () => (pState.klineView ? { ...pState.klineView } : null),
    setView: (v) => { pState.klineView = v; },
    redraw: drawBoth,
  });

  // ====== 结果指标 ======
  function maxDrawdownOfValues(values) {
    let peak = -Infinity;
    let mdd = 0;
    for (const v of values) {
      if (v > peak) peak = v;
      const dd = peak > 0 ? (peak - v) / peak : 0;
      if (dd > mdd) mdd = dd;
    }
    return mdd;
  }
  function setField(key, text, cls) {
    panel.scope.querySelectorAll(`[data-field="${key}"]`).forEach((el) => {
      el.textContent = text;
      el.classList.remove("positive", "negative");
      if (cls) el.classList.add(cls);
    });
  }
  function runSim() {
    if (!pState.series.length) {
      setResultMessage(IS_EN ? "Load market data first." : "请先加载行情");
      return;
    }
    buildLeveraged();
    const src = pState.series;
    const lev = pState.levSeries;
    if (!lev.length) { drawLeveraged(); return; }
    const start = src[0].close, end = src[src.length - 1].close;
    const lStart = lev[0].close, lEnd = lev[lev.length - 1].close;
    const underRet = end / start - 1;
    const retWith = lEnd / lStart - 1;
    const noFee = computeLeveraged(0);
    const retNoFee = noFee.length ? noFee[noFee.length - 1].close / noFee[0].close - 1 : retWith;
    const dd = maxDrawdownOfValues(lev.map((c) => c.close));
    const feeDrag = retNoFee - retWith;
    const excess = retWith - underRet;
    setField("lvEndIndex", (lEnd / lStart * 100).toFixed(2), lEnd >= lStart ? "positive" : "negative");
    setField("lvReturn", formatPercent(retWith), retWith >= 0 ? "positive" : "negative");
    setField("lvUnderReturn", formatPercent(underRet), underRet >= 0 ? "positive" : "negative");
    setField("lvMaxDD", dd > 0 ? formatPercent(-dd) : "0.00%", "negative");
    setField("lvFeeDrag", (feeDrag >= 0 ? "+" : "") + (feeDrag * 100).toFixed(2) + "%", "negative");
    setField("lvExcess", (excess >= 0 ? "+" : "") + (excess * 100).toFixed(2) + "%", excess >= 0 ? "positive" : "negative");
    if (typeof logSuccess === "function") logSuccess("杠杆模拟", IS_EN ? "Simulation done" : "模拟完成");
    drawLeveraged();
  }
  panel.runSim = runSim;

  // ====== 行情加载 ======
  async function loadSeries(options = {}) {
    const { autoRun = false } = options;
    const sym = panel.symbol.getSymbol();
    panel.symbol.clearSuggestions();
    pState.series = [];
    pState.levSeries = [];
    pState.lastResult = null;
    pState.klineView = null;
    drawBoth();
    setFieldReset();
    if (!sym) {
      setStatus(TEXT.statusSelectSymbol);
      panel.symbol.updateMetrics(null);
      setResultMessage(TEXT.statusSelectSymbolToRun || (IS_EN ? "Select a symbol to run." : "请选择标的后模拟"));
      return;
    }
    const rangeCfg = RANGE_CONFIG[pState.currentRangeKey] || RANGE_CONFIG["5y"];
    const rangeLabel = rangeCfg.label[IS_EN ? "en" : "zh"];
    try {
      setStatus(TEXT.fetchingRange(rangeLabel));
      const [info, fetched] = await Promise.all([
        panel.symbol.loadQuoteInfo(sym, pState.currentAsset),
        fetchSeries(sym, pState.currentAsset, rangeCfg.count, rangeCfg.months, pState.source),
      ]);
      const { name, series } = fetched;
      if (info && info.name) panel.symbol.setSymbolDisplay(sym, info.name);
      else if (name) panel.symbol.setSymbolDisplay(sym, name);
      else panel.symbol.ensureSymbolValue(sym);
      if (!series.length) {
        setStatus(TEXT.noHistory);
        panel.symbol.updateMetrics(null);
        drawBoth();
        return;
      }
      pState.series = series;
      panel.symbol.updateMetrics(series);
      setStatus(TEXT.statusLoadedData(rangeLabel));
      buildLeveraged();
      drawBoth();
      if (autoRun) {
        runSim();
        setResultMessage(TEXT.statusDataReady);
      } else {
        setResultMessage(TEXT.statusDataReady);
      }
    } catch (e) {
      setStatus(TEXT.fetchFailed(friendlyError(e && e.message)));
      panel.symbol.updateMetrics(null);
      drawBoth();
      setResultMessage(TEXT.fetchFailedResult || (IS_EN ? "Fetch failed." : "拉取失败"));
    }
  }
  function setFieldReset() {
    ["lvEndIndex", "lvReturn", "lvUnderReturn", "lvMaxDD", "lvFeeDrag", "lvExcess"].forEach((k) =>
      setField(k, "—", "")
    );
  }
  panel.loadSeries = loadSeries;

  // ====== 组装符号区 ======
  setupStepButtons(scope);
  panel.symbol = createSymbolSection(scope, prefix, {
    pState,
    loadSeries: (options) => panel.loadSeries(options),
    setStatus: (message) => setStatus(message),
  });

  // ====== 事件绑定 ======
  if (panel.els.runBtn) {
    panel.els.runBtn.addEventListener("click", () => {
      if (pState.series.length) runSim();
      else panel.loadSeries({ autoRun: true });
    });
  }
  [panel.els.leverageInput, panel.els.directionInput, panel.els.annualFeeInput].forEach((el) => {
    if (!el) return;
    el.addEventListener("change", () => {
      if (pState.series.length) { buildLeveraged(); runSim(); }
    });
    el.addEventListener("input", () => {
      if (pState.series.length) { buildLeveraged(); runSim(); }
    });
  });

  // 初始：自动加载默认标的并模拟
  panel.symbol.finalize(pState.currentAsset, true);
  if (typeof renderGlossary === "function" && panel.els.glossaryEl) {
    renderGlossary(panel.els.glossaryEl, "leverage");
  }

  return {
    refreshCharts() { drawBoth(); },
    onLangChange() {
      applyI18n(scope);
      if (typeof renderGlossary === "function" && panel.els.glossaryEl) {
        renderGlossary(panel.els.glossaryEl, "leverage");
      }
      drawBoth();
    },
    onThemeOrColorChange() { drawBoth(); },
  };
}
