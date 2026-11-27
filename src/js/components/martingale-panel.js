/**
 * ============================================================
 * 马丁格尔面板工厂（martingale-panel.js）
 * createMartingalePanel(scope, prefix)：组装 K线 / 结果 / 标的选择
 * 模块，绑定策略参数事件（预设总投入、杠杆开关、操作明细
 * 展开/收起与拖动调高）。
 * 返回 { refreshCharts, onLangChange, onThemeOrColorChange }。
 * ============================================================
 */
function createMartingalePanel(scope, prefix) {
  const $ = (q) => scope.querySelector(q.replace(/^#/, `#${prefix}`));
  const $$ = (q) => Array.from(scope.querySelectorAll(q));

  const pState = {
    series: [],
    currentAsset: "us",
    currentRangeKey: "5y",
    currency: { code: "CNY", fmt0: null, fmt2: null },
    source: readSourcePref("us") || SOURCE_DEFAULT.us,
    klineGran: "day",
    klineView: null,
    pureKlineView: null,
    lastResult: null,
  };

  const panel = { scope, prefix, $, $$, pState };
  panel.fmt = (v, d = 2) => formatCurrencyValue(v, d, pState.currency);
  panel.mgEventsHeight = 400; // 操作明细表格默认显示高度（可拖动调整）

  const metricsContainer = $(`#metrics`);
  panel.els = {
    symbolInput: $(`#symbolInput`),
    symbolOptions: $(`#symbolOptions`),
    suggestPanel: $(`#fundSuggest`),
    symbolChips: scope.querySelector(".symbol-row .chips"),
    assetTabButtons: $$(".asset-tab"),
    rangeTabButtons: $$(".range-tab"),
    priceNowEl: $(`#priceNow`),
    priceSrcEl: $(`#priceSource`),
    quoteTimestampEl: $(`#quoteTimestamp`),
    apiStatus: $(`#apiStatus`),
    sourceSelect: $(`#sourceSelect`),
    klineCanvas: $(`#klineChart`),
    klineStatus: $(`#klineStatus`),
    klineTabButtons: $$(".kline-tab"),
    pureKlineChart: $(`#pureKlineChart`),
    roiChart: $(`#roiChart`),
    roiStatus: $(`#roiStatus`),
    roiTooltip: $(`#roiTooltip`),
    metricBlocks: metricsContainer
      ? Array.from(metricsContainer.querySelectorAll(".metric"))
      : [],
    glossaryEl: $(`#glossary`),
    mgDrop: $(`#mgDrop`),
    mgTp: $(`#mgTp`),
    mgInitial: $(`#mgInitial`),
    mgAddBase: $(`#mgAddBase`),
    mgAddMult: $(`#mgAddMult`),
    mgGapMult: $(`#mgGapMult`),
    mgMaxAdds: $(`#mgMaxAdds`),
    mgMinFundsValue: $(`#mgMinFundsValue`),
    mgReserved: $(`#mgReserved`),
    mgFeeRate: $(`#mgFeeRate`),
    mgMinFee: $(`#mgMinFee`),
    mgStartDate: $(`#mgStartDate`),
    mgEndDate: $(`#mgEndDate`),
    mgReinvest: $(`#mgReinvest`),
    mgLeverageToggle: $(`#mgLeverageToggle`),
    mgLeverageWrap: $(`#mgLeverageWrap`),
    mgLeverage: $(`#mgLeverage`),
    mgBorrowBlock: $(`#mgBorrowBlock`),
    mgBorrowRate: $(`#mgBorrowRate`),
    mgExitToggle: $(`#mgExitToggle`),
    mgExitRoiField: $(`#mgExitRoiField`),
    mgExitHighField: $(`#mgExitHighField`),
    mgExitLowField: $(`#mgExitLowField`),
    mgExitRoi: $(`#mgExitRoi`),
    mgExitHigh: $(`#mgExitHigh`),
    mgExitLow: $(`#mgExitLow`),
    mgRunBtn: $(`#mgRunBtn`),
    mgWarning: $(`#mgWarning`),
    mgResultLegend: $(`#mgResultLegend`),
    mgResult: $(`#mgResult`),
    mgResultMsg: $(`#mgResultMsg`),
    mgEventsTable: $(`#mgEventsTable`),
    mgExtras: $(`#mgExtras`),
    identityTabs: $$(".identity-tabs .identity-tab"),
    klineShowPoints: $(`#klineShowPoints`),
    mgEventsToggle: $(`#mgEventsToggle`),
    mgEventsResizer: $(`#mgEventsResizer`),
    mgOptObjective: $(`#mgOptObjective`),
    mgOptTrials: $(`#mgOptTrials`),
    mgOptRun: $(`#mgOptRun`),
    mgOptApply: $(`#mgOptApply`),
    mgOptStatus: $(`#mgOptStatus`),
    mgOptBest: $(`#mgOptBest`),
    mgOptImportance: $(`#mgOptImportance`),
    mgOptTable: $(`#mgOptTable`),
    mgOptDropMin: $(`#mgOptDropMin`), mgOptDropMax: $(`#mgOptDropMax`), mgOptDropStep: $(`#mgOptDropStep`),
    mgOptTpMin: $(`#mgOptTpMin`), mgOptTpMax: $(`#mgOptTpMax`), mgOptTpStep: $(`#mgOptTpStep`),
    mgOptInitialMin: $(`#mgOptInitialMin`), mgOptInitialMax: $(`#mgOptInitialMax`), mgOptInitialStep: $(`#mgOptInitialStep`),
    mgOptAddBaseMin: $(`#mgOptAddBaseMin`), mgOptAddBaseMax: $(`#mgOptAddBaseMax`), mgOptAddBaseStep: $(`#mgOptAddBaseStep`),
    mgOptAddMultMin: $(`#mgOptAddMultMin`), mgOptAddMultMax: $(`#mgOptAddMultMax`), mgOptAddMultStep: $(`#mgOptAddMultStep`),
    mgOptGapMultMin: $(`#mgOptGapMultMin`), mgOptGapMultMax: $(`#mgOptGapMultMax`), mgOptGapMultStep: $(`#mgOptGapMultStep`),
    mgOptMaxAddsMin: $(`#mgOptMaxAddsMin`), mgOptMaxAddsMax: $(`#mgOptMaxAddsMax`), mgOptMaxAddsStep: $(`#mgOptMaxAddsStep`),
  };

  // ====== 通用 ======
  function setStatus(message) {
    if (!panel.els.apiStatus) return;
    if (message === undefined) return;
    panel.els.apiStatus.textContent = message;
    panel.els.apiStatus.hidden = !message;
  }
  function setQuoteSource(info) {
    if (!panel.els.priceSrcEl) return;
    if (info && info.name) {
      panel.els.priceSrcEl.textContent = info.name;
      panel.els.priceSrcEl.hidden = false;
    } else {
      panel.els.priceSrcEl.textContent = "";
      panel.els.priceSrcEl.hidden = true;
    }
  }
  function setQuoteTimestamp(ts) {
    if (!panel.els.quoteTimestampEl) return;
    panel.els.quoteTimestampEl.textContent = ts ? String(ts) : "";
    panel.els.quoteTimestampEl.hidden = !ts;
  }
  function setPrice(value, digits = 4) {
    if (!panel.els.priceNowEl) return;
    panel.els.priceNowEl.textContent = Number.isFinite(value) ? panel.fmt(value, digits) : "—";
  }
  function clampRange(input, min, max) {
    if (!input) return;
    let v = Number(input.value);
    if (!Number.isFinite(v)) return;
    if (v < min) input.value = String(min);
    else if (v > max) input.value = String(max);
  }
  panel.setStatus = setStatus;
  panel.setQuoteSource = setQuoteSource;
  panel.setQuoteTimestamp = setQuoteTimestamp;
  panel.setPrice = setPrice;
  panel.clampRange = clampRange;

  renderGlossary(panel.els.glossaryEl, "martingale");
  scope.querySelectorAll(".date-picker").forEach((picker) => bindDatePicker(picker));
  setupStepButtons(scope);
  setupFeePresets(scope, panel.els.mgFeeRate, panel.els.mgMinFee);

  martingaleSetupKline(panel);
  martingaleSetupResult(panel);
  martingaleSetupOptimize(panel);
  panel.roi = createRoiChart(panel.els.roiChart, panel.els.roiStatus, panel.els.roiTooltip);
  panel.symbol = createSymbolSection(scope, prefix, {
    pState,
    loadSeries: (options) => panel.loadSeries(options),
    setStatus: (message) => panel.setStatus(message),
  });

  // ====== 行情拉取 ======
  async function loadSeries(options = {}) {
    const { autoRun = false } = options;
    const sym = panel.symbol.getSymbol();
    const asset = pState.currentAsset;
    panel.symbol.clearSuggestions();
    pState.series = [];
    pState.dividends = [];
    pState.klineView = null;
    panel.kline.draw();
    if (panel.pureKline) { panel.pureKline.reset(); panel.pureKline.draw(); }
    if (panel.drawRoiChart) panel.drawRoiChart();
    if (!sym) {
      panel.setStatus(TEXT.statusSelectSymbol);
      panel.symbol.updateMetrics(null);
      return;
    }
    const rangeCfg = RANGE_CONFIG[pState.currentRangeKey] || RANGE_CONFIG["5y"];
    const rangeLabel = rangeCfg.label[IS_EN ? "en" : "zh"];
    try {
      panel.setStatus(TEXT.fetchingRange(rangeLabel));
      panel.setQuoteSource(null);
      panel.setQuoteTimestamp(null);
      panel.setPrice(Number.NaN);
      const [info, fetched] = await Promise.all([
        panel.symbol.loadQuoteInfo(sym, asset),
        fetchSeries(sym, asset, rangeCfg.count, rangeCfg.months, pState.source),
      ]);
      const { name, series } = fetched;
      if (info && info.name) {
        panel.symbol.setSymbolDisplay(sym, info.name);
      } else if (name) {
        panel.symbol.setSymbolDisplay(sym, name);
      } else {
        panel.symbol.ensureSymbolValue(sym);
      }
      if (!series.length) {
        panel.setStatus(TEXT.noHistory);
        panel.symbol.updateMetrics(null);
        panel.kline.draw();
        return;
      }
      pState.series = series;
      pState.dividends = Array.isArray(fetched.dividends) ? fetched.dividends : [];
      panel.kline.draw();
      if (info) {
        panel.setPrice(info.price);
        panel.setQuoteSource(info);
        panel.setQuoteTimestamp(info.timestamp);
      } else {
        panel.setPrice(series.at(-1).close);
      }
      if (panel.els.mgStartDate) {
        panel.els.mgStartDate.value = fmtDateLocal(series[0].date);
        updateDateDisplay(panel.els.mgStartDate);
      }
      panel.setStatus(TEXT.statusLoadedData(rangeLabel));
      panel.symbol.updateMetrics(series);
      if (panel.pureKline) panel.pureKline.draw();
    } catch (e) {
      panel.setStatus(TEXT.fetchFailed(friendlyError(e?.message)));
      panel.symbol.updateMetrics(null);
      panel.kline.draw();
    }
  }
  panel.loadSeries = loadSeries;

  // ====== 预设总投入（实时计算） ======
  function computeMinFunds() {
    const initial = Math.max(0, readNumberValue(panel.els.mgInitial));
    const addBase = Math.max(0, readNumberValue(panel.els.mgAddBase));
    const m = Math.max(0.1, Math.min(10, readNumberValue(panel.els.mgAddMult) || 1));
    const maxAdds = Math.max(0, Math.min(100, Math.round(readNumberValue(panel.els.mgMaxAdds)) || 0));
    // 预设总投入 = 建仓金额 + Σ(补仓金额 × 加仓倍数^n)(含倍率,不含预留)
    let total = initial;
    for (let n = 1; n <= maxAdds; n++) {
      total += addBase * Math.pow(m, n);
    }
    return total;
  }
  function updateMinFunds() {
    if (panel.els.mgMinFundsValue) {
      panel.els.mgMinFundsValue.textContent = panel.fmt(computeMinFunds());
    }
  }
  [panel.els.mgInitial, panel.els.mgAddBase, panel.els.mgAddMult, panel.els.mgMaxAdds].forEach((el) => {
    if (el) {
      el.addEventListener("input", updateMinFunds);
      el.addEventListener("change", updateMinFunds);
    }
  });
  updateMinFunds();

  // ====== 事件绑定 ======
  if (panel.els.mgRunBtn) panel.els.mgRunBtn.addEventListener("click", () => panel.runMartingaleBacktest());
  // 结果视图切换：简洁卡片 / 详细表格（默认详细表格）
  const mgViewToggle = $(`#mgViewToggle`);
  const mgResultSimple = $(`#mgResultSimple`);
  if (mgViewToggle && panel.els.mgResult && mgResultSimple) {
    let mgDetailed = true;
    mgViewToggle.addEventListener("click", () => {
      mgDetailed = !mgDetailed;
      panel.els.mgResult.hidden = !mgDetailed;
      mgResultSimple.hidden = mgDetailed;
      mgViewToggle.textContent = mgDetailed
        ? I18N_HTML[IS_EN ? "en" : "zh"].viewSimple
        : I18N_HTML[IS_EN ? "en" : "zh"].viewDetailed;
    });
  }
  if (panel.els.mgEventsToggle && panel.els.mgEventsTable) {
    panel.els.mgEventsToggle.addEventListener("click", () => {
      const collapsed = !panel.els.mgEventsTable.classList.contains("collapsed");
      panel.els.mgEventsTable.classList.toggle("collapsed", collapsed);
      if (panel.els.mgEventsResizer) panel.els.mgEventsResizer.hidden = collapsed;
      panel.els.mgEventsToggle.textContent = I18N_HTML[IS_EN ? "en" : "zh"][collapsed ? "mgExpand" : "mgCollapse"];
    });
  }
  // 操作明细拖动调整高度
  if (panel.els.mgEventsResizer && panel.els.mgEventsTable) {
    let drag = null;
    panel.els.mgEventsResizer.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const scroller = panel.els.mgEventsTable.querySelector(".table-scroll");
      drag = {
        y: e.clientY,
        h: scroller ? scroller.getBoundingClientRect().height : panel.mgEventsHeight,
      };
      panel.els.mgEventsResizer.classList.add("dragging");
    });
    document.addEventListener("mousemove", (e) => {
      if (!drag) return;
      const h = Math.min(700, Math.max(120, drag.h + (e.clientY - drag.y)));
      panel.mgEventsHeight = h;
      const scroller = panel.els.mgEventsTable.querySelector(".table-scroll");
      if (scroller) scroller.style.height = `${h}px`;
    });
    document.addEventListener("mouseup", () => {
      if (!drag) return;
      drag = null;
      panel.els.mgEventsResizer.classList.remove("dragging");
    });
  }
  if (panel.els.mgLeverageToggle && panel.els.mgLeverageWrap) {
    panel.els.mgLeverageToggle.addEventListener("change", () => {
      const on = panel.els.mgLeverageToggle.checked;
      panel.els.mgLeverageWrap.hidden = !on;
      if (panel.els.mgBorrowBlock) panel.els.mgBorrowBlock.hidden = !on;
    });
    // 初始化时按当前勾选状态同步借贷区可见性
    if (panel.els.mgBorrowBlock) {
      panel.els.mgBorrowBlock.hidden = !panel.els.mgLeverageToggle.checked;
    }
  }
  // 借贷年化利率预设（按平台一键填入）
  if (panel.els.mgBorrowRate) {
    setupBorrowRatePresets(scope, panel.els.mgBorrowRate);
  }
  const mgLeverageClear = $(`#mgLeverageClear`);
  if (mgLeverageClear && panel.els.mgLeverage) {
    mgLeverageClear.addEventListener("click", () => {
      panel.els.mgLeverage.value = "3"; // 重置为默认杠杆
      panel.els.mgLeverage.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  // 止盈止损开关：显示/隐藏条件字段
  if (panel.els.mgExitToggle) {
    panel.els.mgExitToggle.addEventListener("change", () => {
      const on = panel.els.mgExitToggle.checked;
      if (panel.els.mgExitRoiField) panel.els.mgExitRoiField.hidden = !on;
      if (panel.els.mgExitHighField) panel.els.mgExitHighField.hidden = !on;
      if (panel.els.mgExitLowField) panel.els.mgExitLowField.hidden = !on;
    });
  }

  panel.kline.draw();
  // 左右栏宽度调整条（宽度持久化，拖动时重绘图表）
  attachSplitResizer(
    scope,
    "dca-split-w-mg",
    debounce(() => panel.refreshCharts(), 60)
  );
  panel.symbol.bindSymbolChips();
  panel.symbol.finalize(pState.currentAsset, false);

  // ====== 对外接口 ======
  return {
    refreshCharts() {
      panel.kline.draw();
      if (panel.pureKline) panel.pureKline.draw();
      if (panel.roi) panel.roi.redraw();
    },
    onLangChange() {
      panel.els.symbolInput.placeholder = getAssetPlaceholder(pState.currentAsset);
      panel.symbol.renderSourceOptions(pState.currentAsset);
      renderGlossary(panel.els.glossaryEl, "martingale");
      scope.querySelectorAll(".date-picker").forEach((picker) => {
        const input = picker.querySelector('input[type="date"]');
        const meta = datePickerMap.get(input);
        if (meta) {
          meta.placeholder = TEXT.datePlaceholder;
          updateDateDisplay(input);
        }
      });
      applyI18n(scope);
      panel.kline.draw();
      if (panel.pureKline) panel.pureKline.draw();
      if (panel.roi) panel.roi.redraw();
    },
    onThemeOrColorChange() {
      panel.kline.draw();
      if (panel.pureKline) panel.pureKline.draw();
      if (panel.roi) panel.roi.redraw();
    },
  };
}

