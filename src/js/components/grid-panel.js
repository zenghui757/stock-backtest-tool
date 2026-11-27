/**
 * ============================================================
 * 网格交易面板工厂（grid-panel.js）
 * createGridPanel(scope, prefix)：组装标的选择（共享）、K线控制、
 * 回测与结果模块；绑定网格类型切换（差价/比例）、杠杆、最小份额、
 * 视图切换等事件。
 * 返回 { refreshCharts, onLangChange, onThemeOrColorChange }。
 * ============================================================
 */
function createGridPanel(scope, prefix) {
  const $ = (q) => scope.querySelector(q.replace(/^#/, `#${prefix}`));
  const $$ = (q) => Array.from(scope.querySelectorAll(q));

  const pState = {
    series: [],
    lastResult: null,
    currentAsset: "crypto", // 默认 ETH
    currentRangeKey: "5y",
    currency: { code: "CNY", fmt0: null, fmt2: null },
    source: readSourcePref("us") || SOURCE_DEFAULT.us,
    klineGran: "day",
    klineView: null,
    pureKlineView: null,
    gridType: "pct",
    previewLines: [],
    minQtyTouched: false,
  };

  const panel = { scope, prefix, $, $$, pState };
  panel.fmt = (v, d = 2) => formatCurrencyValue(v, d, pState.currency);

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
    metricBlocks: metricsContainer
      ? Array.from(metricsContainer.querySelectorAll(".metric"))
      : [],
    glossaryEl: $(`#glossary`),
    roiChart: $(`#roiChart`),
    roiStatus: $(`#roiStatus`),
    roiTooltip: $(`#roiTooltip`),
    gridTypeButtons: $$(".grid-type-tabs .chip"),
    gridBuyThreshold: $(`#gridBuyThreshold`),
    gridSellThreshold: $(`#gridSellThreshold`),
    gridBuyUnit: $(`#gridBuyUnit`),
    gridSellUnit: $(`#gridSellUnit`),
    gridUpperBound: $(`#gridUpperBound`),
    gridLowerBound: $(`#gridLowerBound`),
    gridTradeShares: $(`#gridTradeShares`),
    gridInitialShares: $(`#gridInitialShares`),
    gridInvest: $(`#gridInvest`),
    gridReserved: $(`#gridReserved`),
    gridMinQty: $(`#gridMinQty`),
    gridFeeRate: $(`#gridFeeRate`),
    gridMinFee: $(`#gridMinFee`),
    gridLeverageToggle: $(`#gridLeverageToggle`),
    gridLeverageWrap: $(`#gridLeverageWrap`),
    gridLeverage: $(`#gridLeverage`),
    gridBorrowBlock: $(`#gridBorrowBlock`),
    gridBorrowRate: $(`#gridBorrowRate`),
    gridExitToggle: $(`#gridExitToggle`),
    gridExitRoiField: $(`#gridExitRoiField`),
    gridExitHighField: $(`#gridExitHighField`),
    gridExitLowField: $(`#gridExitLowField`),
    gridExitRoi: $(`#gridExitRoi`),
    gridExitHigh: $(`#gridExitHigh`),
    gridExitLow: $(`#gridExitLow`),
    gridStartDate: $(`#gridStartDate`),
    gridRunBtn: $(`#gridRunBtn`),
    identityTabs: $$(".identity-tabs .identity-tab"),
    klineShowPoints: $(`#klineShowPoints`),
    gridExtras: $(`#gridExtras`),
    gridWarning: $(`#gridWarning`),
    gridResult: $(`#gridResult`),
    gridResultMsg: $(`#gridResultMsg`),
    gridEventsTable: $(`#gridEventsTable`),
    gridEventsToggle: $(`#gridEventsToggle`),
    gridResultSimple: $(`#gridResultSimple`),
    gridViewToggle: $(`#gridViewToggle`),
    pvBasePrice: $(`#pvBasePrice`),
    pvBuyTrigger: $(`#pvBuyTrigger`),
    pvSellTrigger: $(`#pvSellTrigger`),
    pvInitCost: $(`#pvInitCost`),
    pvOneCost: $(`#pvOneCost`),
    pvProfit: $(`#pvProfit`),
    pvMinInvest: $(`#pvMinInvest`),
    pvMinInvestLabel: $(`#pvMinInvestLabel`),
    pvMinInvest10: $(`#pvMinInvest10`),
    pvMinInvest50: $(`#pvMinInvest50`),
    pvMinInvest100: $(`#pvMinInvest100`),
    pvMaxReserved: $(`#pvMaxReserved`),
    pvMaxBuys: $(`#pvMaxBuys`),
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
  panel.setStatus = setStatus;
  panel.setQuoteSource = setQuoteSource;
  panel.setQuoteTimestamp = setQuoteTimestamp;
  panel.setPrice = setPrice;

  renderGlossary(panel.els.glossaryEl, "grid");
  scope.querySelectorAll(".date-picker").forEach((picker) => bindDatePicker(picker));
  setupStepButtons(scope);

  gridSetupBacktest(panel);
  gridSetupExtras(panel);
  panel.roi = createRoiChart(panel.els.roiChart, panel.els.roiStatus, panel.els.roiTooltip);
  panel.symbol = createSymbolSection(scope, prefix, {
    pState,
    loadSeries: (options) => panel.loadSeries(options),
    setStatus: (message) => panel.setStatus(message),
  });

  // ====== 费率预设（东方财富 / Binance 普通 / Binance VIP） ======
  const FEE_PRESETS = {
    em: { feeRate: 0.025, minFee: 5 }, // 东方财富：佣金万 2.5，最低 5 元
    binance: { feeRate: 0.1, minFee: 0.1 }, // Binance 普通（现货 VIP0）
    "binance-vip": { feeRate: 0.05, minFee: 0.1 }, // Binance VIP（现货较高等级）
  };
  scope.querySelectorAll("[data-fee-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = FEE_PRESETS[btn.dataset.feePreset];
      if (!p) return;
      if (panel.els.gridFeeRate) panel.els.gridFeeRate.value = String(p.feeRate);
      if (panel.els.gridMinFee) panel.els.gridMinFee.value = String(p.minFee);
      panel.updatePreview();
      panel.previewGridLines();
    });
  });

  // ====== 网格类型切换（差价 / 比例） ======
  function applyGridType(type) {
    pState.gridType = type === "pct" ? "pct" : "diff";
    panel.els.gridTypeButtons.forEach((b) => {
      b.classList.toggle("is-active", b.dataset.gridType === pState.gridType);
    });
    const unit = pState.gridType === "pct" ? "%" : "";
    if (panel.els.gridBuyUnit) panel.els.gridBuyUnit.textContent = unit;
    if (panel.els.gridSellUnit) panel.els.gridSellUnit.textContent = unit;
    panel.previewGridLines();
  }
  panel.applyGridType = applyGridType;
  panel.els.gridTypeButtons.forEach((btn) => {
    btn.addEventListener("click", () => applyGridType(btn.dataset.gridType));
  });

  // ====== 参数变化 → 刷新预览与参考线 ======
  [
    panel.els.gridBuyThreshold,
    panel.els.gridSellThreshold,
    panel.els.gridUpperBound,
    panel.els.gridLowerBound,
    panel.els.gridTradeShares,
    panel.els.gridInitialShares,
    panel.els.gridInvest,
    panel.els.gridReserved,
    panel.els.gridMinQty,
    panel.els.gridFeeRate,
    panel.els.gridMinFee,
  ].forEach((el) => {
    if (el) {
      el.addEventListener("input", () => {
        if (el === panel.els.gridMinQty) pState.minQtyTouched = true;
        panel.updatePreview();
        panel.previewGridLines();
      });
      el.addEventListener("change", () => {
        if (el === panel.els.gridMinQty) pState.minQtyTouched = true;
      });
    }
  });

  // ====== K线事件 ======
  const klineTabButtons = panel.els.klineTabButtons;
  klineTabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const gran = btn.dataset.gran || "day";
      if (gran === pState.klineGran) return;
      pState.klineGran = gran;
      pState.klineView = null;
      klineTabButtons.forEach((b) => {
        b.classList.toggle("is-active", b.dataset.gran === gran);
      });
      panel.kline.draw();
      if (panel.pureKline) { panel.pureKline.reset(); panel.pureKline.draw(); }
    });
  });
  const klineZoomInBtn = $(`#klineZoomIn`);
  const klineZoomOutBtn = $(`#klineZoomOut`);
  const klinePanLeftBtn = $(`#klinePanLeft`);
  const klinePanRightBtn = $(`#klinePanRight`);
  attachHoldRepeat(klineZoomInBtn, () => panel.klineZoom(true));
  attachHoldRepeat(klineZoomOutBtn, () => panel.klineZoom(false));
  attachHoldRepeat(klinePanLeftBtn, () => panel.klinePan(-1));
  attachHoldRepeat(klinePanRightBtn, () => panel.klinePan(1));
  const klineFullscreenBtn = $(`#klineFullscreen`);
  if (klineFullscreenBtn && panel.els.klineCanvas) {
    klineFullscreenBtn.addEventListener("click", () => {
      if (document.fullscreenElement === panel.els.klineCanvas) {
        document.exitFullscreen().catch(() => {});
      } else {
        panel.els.klineCanvas.requestFullscreen().catch(() => {});
      }
    });
    document.addEventListener("fullscreenchange", () => {
      if (
        document.fullscreenElement === panel.els.klineCanvas ||
        !document.fullscreenElement
      ) {
        panel.kline.draw();
      }
    });
  }
  // 画布手势：滚轮缩放 + 按住拖动平移（全屏模式同样生效）
  attachKlineGestures(panel.els.klineCanvas, {
    totalCount: () => panel.klineCandleCount(),
    getView: () => (pState.klineView ? { ...pState.klineView } : null),
    setView: (v) => {
      pState.klineView = v;
    },
    redraw: () => panel.kline.draw(),
  });

  // ====== 事件绑定 ======
  if (panel.els.gridRunBtn) {
    panel.els.gridRunBtn.addEventListener("click", () => panel.runGridBacktest());
  }
  if (panel.els.gridLeverageToggle && panel.els.gridLeverageWrap) {
    panel.els.gridLeverageToggle.addEventListener("change", () => {
      const on = panel.els.gridLeverageToggle.checked;
      panel.els.gridLeverageWrap.hidden = !on;
      if (panel.els.gridBorrowBlock) panel.els.gridBorrowBlock.hidden = !on;
      updateMinInvestLabel();
      panel.previewGridLines(); // 杠杆变化后刷新预览与参考线
    });
    // 初始化时按当前勾选状态同步借贷区可见性
    if (panel.els.gridBorrowBlock) {
      panel.els.gridBorrowBlock.hidden = !panel.els.gridLeverageToggle.checked;
    }
  }
  // 借贷年化利率预设（按平台一键填入）
  if (panel.els.gridBorrowRate) {
    setupBorrowRatePresets(scope, panel.els.gridBorrowRate);
  }
  // 止盈止损开关：显示/隐藏条件字段
  if (panel.els.gridExitToggle) {
    panel.els.gridExitToggle.addEventListener("change", () => {
      const on = panel.els.gridExitToggle.checked;
      if (panel.els.gridExitRoiField) panel.els.gridExitRoiField.hidden = !on;
      if (panel.els.gridExitHighField) panel.els.gridExitHighField.hidden = !on;
      if (panel.els.gridExitLowField) panel.els.gridExitLowField.hidden = !on;
    });
  }
  const gridLeverageClear = $(`#gridLeverageClear`);
  if (gridLeverageClear && panel.els.gridLeverage) {
    gridLeverageClear.addEventListener("click", () => {
      panel.els.gridLeverage.value = "3";
      panel.els.gridLeverage.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  if (panel.els.gridViewToggle && panel.els.gridResult && panel.els.gridResultSimple) {
    let gridDetailed = true;
    panel.els.gridViewToggle.addEventListener("click", () => {
      gridDetailed = !gridDetailed;
      panel.els.gridResult.hidden = !gridDetailed;
      panel.els.gridResultSimple.hidden = gridDetailed;
      panel.els.gridViewToggle.textContent = gridDetailed
        ? I18N_HTML[IS_EN ? "en" : "zh"].viewSimple
        : I18N_HTML[IS_EN ? "en" : "zh"].viewDetailed;
    });
  }
  if (panel.els.gridEventsToggle && panel.els.gridEventsTable) {
    panel.els.gridEventsToggle.addEventListener("click", () => {
      const collapsed = !panel.els.gridEventsTable.classList.contains("collapsed");
      panel.els.gridEventsTable.classList.toggle("collapsed", collapsed);
      panel.els.gridEventsToggle.textContent = I18N_HTML[IS_EN ? "en" : "zh"][
        collapsed ? "mgExpand" : "mgCollapse"
      ];
    });
  }

  panel.kline.draw();
  applyGridType(pState.gridType); // 初始化类型按钮与阈值单位（默认比例）
  // 左右栏宽度调整条（宽度持久化，拖动时重绘图表）
  attachSplitResizer(
    scope,
    "dca-split-w-grid",
    debounce(() => panel.refreshCharts(), 60)
  );
  panel.symbol.bindSymbolChips();
  panel.symbol.finalize(pState.currentAsset, false);


  // ====== 杠杆开关：最小投资金额 → 最小运行金额 ======
  function updateMinInvestLabel() {
    if (!panel.els.pvMinInvestLabel) return;
    const on = panel.els.gridLeverageToggle && panel.els.gridLeverageToggle.checked;
    panel.els.pvMinInvestLabel.textContent = IS_EN
      ? on ? "Min Run Funds" : "Minimum Investment"
      : on ? "最小运行金额" : "所需最小投资金额";
  }
  panel.updateMinInvestLabel = updateMinInvestLabel;

  // ====== 网格预览（实时渲染） ======
  function clearPreview(note) {
    if (!panel.els.pvBasePrice) return;
    [
      "pvBasePrice",
      "pvBuyTrigger",
      "pvSellTrigger",
      "pvInitCost",
      "pvOneCost",
      "pvProfit",
      "pvMinInvest",
      "pvMinInvest10",
      "pvMinInvest50",
      "pvMinInvest100",
      "pvMaxReserved",
      "pvMaxBuys",
    ].forEach((key) => {
      if (panel.els[key]) panel.els[key].textContent = "—";
    });
  }
  function updatePreview() {
    if (!panel.els.pvBasePrice) return;
    if (!pState.series.length) {
      clearPreview(IS_EN ? "Waiting for market data…" : "等待行情数据…");
      return;
    }
    const base = panel.basePriceOf ? panel.basePriceOf() : 0;
    let dataMin = 0, dataMax = 0;
    if (pState.series.length) {
      dataMin = Math.min(...pState.series.map((s) => s.low));
      dataMax = Math.max(...pState.series.map((s) => s.high));
    }
    try {
      const pv = previewGrid(panel.gridParams(), base, dataMin, dataMax);
      panel.els.pvBasePrice.textContent = panel.fmt(pv.basePrice, 4);
      panel.els.pvBuyTrigger.textContent = panel.fmt(pv.buyP, 4);
      panel.els.pvSellTrigger.textContent = panel.fmt(pv.sellP, 4);
      panel.els.pvInitCost.textContent = panel.fmt(pv.initCost);
      panel.els.pvOneCost.textContent = panel.fmt(pv.oneCost);
      panel.els.pvProfit.textContent = panel.fmt(pv.profitPerGrid, 4);
      panel.els.pvMinInvest.textContent = panel.fmt(pv.minInvest);
      panel.els.pvMinInvest10.textContent = panel.fmt(pv.minInvest10);
      panel.els.pvMinInvest50.textContent = panel.fmt(pv.minInvest50);
      panel.els.pvMinInvest100.textContent = panel.fmt(pv.minInvest100);
      panel.els.pvMaxReserved.textContent = panel.fmt(pv.maxInvest);
      panel.els.pvMaxBuys.textContent = String(pv.maxBuys);
    } catch (e) {
      clearPreview(IS_EN ? "Cannot compute preview with current params" : "当前参数无法计算预览");
    }
  }
  panel.clearPreview = clearPreview;
  panel.updatePreview = debounce(updatePreview, 200);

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
      renderGlossary(panel.els.glossaryEl, "grid");
      scope.querySelectorAll(".date-picker").forEach((picker) => {
        const input = picker.querySelector('input[type="date"]');
        const meta = datePickerMap.get(input);
        if (meta) {
          meta.placeholder = TEXT.datePlaceholder;
          updateDateDisplay(input);
        }
      });
      applyI18n(scope);
      updateMinInvestLabel();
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

