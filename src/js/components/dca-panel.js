/**
 * ============================================================
 * 定投面板工厂（dca-panel.js）
 * createDcaPanel(scope, prefix)：组装各功能模块
 * （图表 / 表格 / K线 / 回测 / 标的选择），绑定运行与视图切换事件。
 * 返回 { refreshCharts, onLangChange, onThemeOrColorChange }。
 * ============================================================
 */
function createDcaPanel(scope, prefix) {
  const $ = (q) => scope.querySelector(q.replace(/^#/, `#${prefix}`));
  const $$ = (q) => Array.from(scope.querySelectorAll(q));

  // ====== 面板状态 ======
  const pState = {
    series: [],
    lastResult: null,
    currentAsset: "us",
    currentRangeKey: "5y",
    currency: { code: "CNY", fmt0: null, fmt2: null },
    source: readSourcePref("us") || SOURCE_DEFAULT.us,
    klineGran: "day",
    klineBuyDates: [],
    klineView: null,
    chartStatusMessage: TEXT.chartWaiting,
    tableExpanded: false,
    tableEntries: [],
    tableSortKey: "date",
    tableSortDir: 1,
  };

  const panel = { scope, prefix, $, $$, pState };
  panel.fmt = (v, d = 2) => formatCurrencyValue(v, d, pState.currency);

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
    resultSummary: $(`#resultSummary`),
    resultMessageEl: $(`#resultMessage`),
    klineCanvas: $(`#klineChart`),
    klineStatus: $(`#klineStatus`),
    klineTabButtons: $$(".kline-tab"),
    chartCanvas: $(`#resultChart`),
    chartStatus: $(`#chartStatus`),
    chartLegend: $(`#chartLegend`),
    chartTooltip: $(`#chartTooltip`),
    roiChart: $(`#roiChart`),
    roiStatus: $(`#roiStatus`),
    roiTooltip: $(`#roiTooltip`),
    tableContainer: $(`#tableContainer`),
    tableToggle: $(`#tableToggle`),
    metricsContainer: $(`#metrics`),
    initialCashInput: $(`#initialCash`),
    cashPerInput: $(`#cashPer`),
    stepDaysInput: $(`#stepDays`),
    feeRateInput: $(`#feeRate`),
    minFeeInput: $(`#minFee`),
    inflationInput: $(`#inflation`),
    mgmtFeeInput: $(`#mgmtFee`),
    custodyFeeInput: $(`#custodyFee`),
    riskFreeInput: $(`#riskFree`),
    buyDayInput: $(`#buyDay`),
    resultHero: $(`#resultHero`),
    startDateInput: $(`#startDate`),
    endDateInput: $(`#endDate`),
    sourceSelect: $(`#sourceSelect`),
    runBtn: $(`#runBtn`),
    identityTabs: $$(".identity-tabs .identity-tab"),
    dcaViewToggle: $(`#dcaViewToggle`),
    resultExpandToggle: $(`#resultExpandToggle`),
    resultSummarySimple: $(`#resultSummarySimple`),
    dcaExtras: $(`#dcaExtras`),
    klineShowPoints: $(`#klineShowPoints`),
    presetButtons: $$(".dca-preset-tabs .chip"),
    glossaryEl: $(`#glossary`),
  };

  // ====== 通用 ======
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
  function setChartStatus(text, persist = true) {
    if (persist) {
      pState.chartStatusMessage = text || "";
    }
    if (panel.els.chartStatus) {
      panel.els.chartStatus.textContent = text || "";
    }
  }
  function setTableEntries(entries) {
    pState.tableEntries = Array.isArray(entries) ? entries.slice() : [];
  }
  panel.setStatus = setStatus;
  panel.setResultMessage = setResultMessage;
  panel.setQuoteSource = setQuoteSource;
  panel.setQuoteTimestamp = setQuoteTimestamp;
  panel.setPrice = setPrice;
  panel.setChartStatus = setChartStatus;
  panel.setTableEntries = setTableEntries;

  // ====== 组装模块 ======
  renderGlossary(panel.els.glossaryEl, "dca");
  scope.querySelectorAll(".date-picker").forEach((picker) => bindDatePicker(picker));
  setupStepButtons(scope);
  setupFeePresets(scope, panel.els.feeRateInput, panel.els.minFeeInput);

  dcaSetupChart(panel);
  dcaSetupTable(panel);
  dcaSetupKline(panel);
  dcaSetupBacktest(panel);
  dcaSetupExtras(panel);
  panel.roi = createRoiChart(panel.els.roiChart, panel.els.roiStatus, panel.els.roiTooltip);
  panel.symbol = createSymbolSection(scope, prefix, {
    pState,
    loadSeries: (options) => panel.loadSeries(options),
    setStatus: (message) => panel.setStatus(message),
  });

  // ====== 事件绑定 ======
  if (panel.els.runBtn) panel.els.runBtn.addEventListener("click", () => panel.runBacktest());
  // 预设时长（近1/3/5年）：自动设置开始日期并立即回测
  panel.els.presetButtons.forEach((btn) =>
    btn.addEventListener("click", () => panel.applyYearsPreset(Number(btn.dataset.years)))
  );
  // 结果表展开/收起（默认折叠，仅显示核心指标）
  let resultExpanded = false;
  if (panel.els.resultExpandToggle && panel.els.resultSummary) {
    const syncExpandBtn = () => {
      panel.els.resultExpandToggle.textContent = resultExpanded
        ? TEXT.tableCollapse
        : TEXT.tableExpandAllWithCount(
            panel.els.resultSummary.querySelectorAll("tr.is-extra").length + 6
          );
    };
    panel.els.resultExpandToggle.addEventListener("click", () => {
      resultExpanded = !resultExpanded;
      panel.els.resultSummary.classList.toggle("collapsed", !resultExpanded);
      syncExpandBtn();
    });
    panel.syncResultExpand = syncExpandBtn;
  }
  // 结果视图切换：简洁卡片 / 详细表格（默认详细表格）
  if (panel.els.dcaViewToggle && panel.els.resultSummary && panel.els.resultSummarySimple) {
    let dcaDetailed = true;
    panel.els.dcaViewToggle.addEventListener("click", () => {
      dcaDetailed = !dcaDetailed;
      panel.els.resultSummary.hidden = !dcaDetailed;
      panel.els.resultSummarySimple.hidden = dcaDetailed;
      panel.els.dcaViewToggle.textContent = dcaDetailed
        ? I18N_HTML[IS_EN ? "en" : "zh"].viewSimple
        : I18N_HTML[IS_EN ? "en" : "zh"].viewDetailed;
    });
  }

  panel.kline.draw();
  panel.symbol.bindSymbolChips();
  panel.symbol.finalize(pState.currentAsset, true);

  // ====== 对外接口 ======
  return {
    refreshCharts() {
      panel.chart.render();
      panel.kline.draw();
      if (panel.roi) panel.roi.redraw();
    },
    onLangChange() {
      panel.els.symbolInput.placeholder = getAssetPlaceholder(pState.currentAsset);
      panel.symbol.renderSourceOptions(pState.currentAsset);
      renderGlossary(panel.els.glossaryEl, "dca");
      scope.querySelectorAll(".date-picker").forEach((picker) => {
        const input = picker.querySelector('input[type="date"]');
        const meta = datePickerMap.get(input);
        if (meta) {
          meta.placeholder = TEXT.datePlaceholder;
          updateDateDisplay(input);
        }
      });
      panel.chart.onLangChange();
      applyI18n(scope);
      if (panel.syncResultExpand) panel.syncResultExpand();
      panel.chart.render();
      panel.kline.draw();
      if (panel.roi) panel.roi.redraw();
      panel.renderTable();
      if (pState.series.length) {
        panel.setStatus(
          TEXT.statusLoadedData(
            (RANGE_CONFIG[pState.currentRangeKey] || RANGE_CONFIG["5y"]).label[IS_EN ? "en" : "zh"]
          )
        );
      }
    },
    onThemeOrColorChange() {
      panel.chart.render();
      panel.kline.draw();
      if (panel.roi) panel.roi.redraw();
    },
  };
}
