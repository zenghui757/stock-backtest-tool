/**
 * ============================================================
 * 网格面板工厂 v2（grid-panel-refactored.js）
 * 演示如何用 BasePanel 消除重复代码:
 *   - 通用状态管理(series/dividends/currency)继承自 BasePanel
 *   - 通用方法(setStatus/setPrice/setQuoteSource)继承自 BasePanel
 *   - 通用绑定(分栏/步进器/日期)继承自 BasePanel
 *   - 费率/借贷预设从 Deps 注入,不再硬编码
 *   - 本文件只剩"网格面板特有"的逻辑
 * ============================================================
 */
class GridPanel extends BasePanel {
  constructor(scope, prefix) {
    super(scope, prefix);

    // 网格特有状态
    this.pState = {
      ...this.state,
      lastResult: null,
      currentAsset: "crypto",
      currentRangeKey: "5y",
      gridType: "pct",
      previewLines: [],
      minQtyTouched: false,
    };

    // 网格特有元素引用(只在 grid 面板用到的)
    this.els = {
      ...this._baseElements(),
      gridTypeButtons: this.$$(".grid-type-tabs .chip"),
      gridBuyThreshold: this.$("#gridBuyThreshold"),
      gridSellThreshold: this.$("#gridSellThreshold"),
      gridBuyUnit: this.$("#gridBuyUnit"),
      gridSellUnit: this.$("#gridSellUnit"),
      gridUpperBound: this.$("#gridUpperBound"),
      gridLowerBound: this.$("#gridLowerBound"),
      gridTradeShares: this.$("#gridTradeShares"),
      gridInitialShares: this.$("#gridInitialShares"),
      gridInvest: this.$("#gridInvest"),
      gridReserved: this.$("#gridReserved"),
      gridMinQty: this.$("#gridMinQty"),
      gridFeeRate: this.$("#gridFeeRate"),
      gridMinFee: this.$("#gridMinFee"),
      gridLeverageToggle: this.$("#gridLeverageToggle"),
      gridLeverageWrap: this.$("#gridLeverageWrap"),
      gridLeverage: this.$("#gridLeverage"),
      gridBorrowBlock: this.$("#gridBorrowBlock"),
      gridBorrowRate: this.$("#gridBorrowRate"),
      gridExitToggle: this.$("#gridExitToggle"),
      gridExitRoiField: this.$("#gridExitRoiField"),
      gridExitHighField: this.$("#gridExitHighField"),
      gridExitLowField: this.$("#gridExitLowField"),
      gridExitRoi: this.$("#gridExitRoi"),
      gridExitHigh: this.$("#gridExitHigh"),
      gridExitLow: this.$("#gridExitLow"),
      gridStartDate: this.$("#gridStartDate"),
      gridRunBtn: this.$("#gridRunBtn"),
      gridExtras: this.$("#gridExtras"),
      gridWarning: this.$("#gridWarning"),
      gridResult: this.$("#gridResult"),
      gridResultMsg: this.$("#gridResultMsg"),
      gridEventsTable: this.$("#gridEventsTable"),
      gridEventsToggle: this.$("#gridEventsToggle"),
      gridResultSimple: this.$("#gridResultSimple"),
      gridViewToggle: this.$("#gridViewToggle"),
    };

    // 调用子模块(原 gridSetupBacktest / gridSetupExtras 等)
    gridSetupBacktest(this);
    gridSetupExtras(this);
    this.roi = createRoiChart(this.els.roiChart, this.els.roiStatus, this.els.roiTooltip);
    this.symbol = createSymbolSection(this.scope, this.prefix, {
      pState: this.pState,
      loadSeries: (options) => this.loadSeries(options),
      setStatus: (m) => this.setStatus(m),
    });

    this.setupGridSpecificBindings();
    this.kline = this.symbol.kline; // 假设 symbol 模块暴露 kline
    this.pureKline = this.symbol.pureKline;
    this.applyGridType(this.pState.gridType);
    this.updateMinInvestLabel();
    this.symbol.bindSymbolChips();
    this.symbol.finalize(this.pState.currentAsset, false);
  }

  /** 提取基础元素引用(基类已经定义了部分,这里补全 grid 用到的) */
  _baseElements() {
    return {
      symbolInput: this.$("#symbolInput"),
      symbolOptions: this.$("#symbolOptions"),
      suggestPanel: this.$("#fundSuggest"),
      symbolChips: this.scope.querySelector(".symbol-row .chips"),
      assetTabButtons: this.$$(".asset-tab"),
      rangeTabButtons: this.$$(".range-tab"),
      priceNowEl: this.$("#priceNow"),
      priceSrcEl: this.$("#priceSource"),
      quoteTimestampEl: this.$("#quoteTimestamp"),
      apiStatus: this.$("#apiStatus"),
      sourceSelect: this.$("#sourceSelect"),
      klineCanvas: this.$("#klineChart"),
      klineStatus: this.$("#klineStatus"),
      klineTabButtons: this.$$(".kline-tab"),
      pureKlineChart: this.$("#pureKlineChart"),
      roiChart: this.$("#roiChart"),
      roiStatus: this.$("#roiStatus"),
      roiTooltip: this.$("#roiTooltip"),
      glossaryEl: this.$("#glossary"),
      identityTabs: this.$$(".identity-tabs .identity-tab"),
      klineShowPoints: this.$("#klineShowPoints"),
      pvBasePrice: this.$("#pvBasePrice"),
      pvBuyTrigger: this.$("#pvBuyTrigger"),
      pvSellTrigger: this.$("#pvSellTrigger"),
      pvInitCost: this.$("#pvInitCost"),
      pvOneCost: this.$("#pvOneCost"),
      pvProfit: this.$("#pvProfit"),
      pvMinInvest: this.$("#pvMinInvest"),
      pvMinInvestLabel: this.$("#pvMinInvestLabel"),
      pvMinInvest10: this.$("#pvMinInvest10"),
      pvMinInvest50: this.$("#pvMinInvest50"),
      pvMinInvest100: this.$("#pvMinInvest100"),
      pvMaxReserved: this.$("#pvMaxReserved"),
      pvMaxBuys: this.$("#pvMaxBuys"),
      pvLadderNote: this.$("#pvLadderNote"),
      pvSellLadder: this.$("#pvSellLadder"),
      pvBuyLadder: this.$("#pvBuyLadder"),
    };
  }

  /** 网格面板特有的绑定(费率预设、借贷预设、杠杆开关、止盈止损) */
  setupGridSpecificBindings() {
    // 借贷利率预设(从 Deps 注入)
    if (this.els.gridBorrowRate) {
      setupBorrowRatePresets(this.scope, this.els.gridBorrowRate);
    }

    // 杠杆开关:切换时显示/隐藏借贷区
    if (this.els.gridLeverageToggle && this.els.gridLeverageWrap) {
      this.els.gridLeverageToggle.addEventListener("change", () => {
        const on = this.els.gridLeverageToggle.checked;
        this.els.gridLeverageWrap.hidden = !on;
        if (this.els.gridBorrowBlock) this.els.gridBorrowBlock.hidden = !on;
        this.updateMinInvestLabel();
        this.previewGridLines?.();
      });
      if (this.els.gridBorrowBlock) {
        this.els.gridBorrowBlock.hidden = !this.els.gridLeverageToggle.checked;
      }
    }

    // 止盈止损开关
    if (this.els.gridExitToggle) {
      this.els.gridExitToggle.addEventListener("change", () => {
        const on = this.els.gridExitToggle.checked;
        if (this.els.gridExitRoiField) this.els.gridExitRoiField.hidden = !on;
        if (this.els.gridExitHighField) this.els.gridExitHighField.hidden = !on;
        if (this.els.gridExitLowField) this.els.gridExitLowField.hidden = !on;
      });
    }

    // 重置杠杆按钮
    const clear = this.$("#gridLeverageClear");
    if (clear && this.els.gridLeverage) {
      clear.addEventListener("click", () => {
        this.els.gridLeverage.value = "3";
        this.els.gridLeverage.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }

    // 回测按钮
    if (this.els.gridRunBtn) {
      this.els.gridRunBtn.addEventListener("click", () => this.runGridBacktest?.());
    }
  }

  /** 最小投资金额标签(杠杆模式下显示"最小运行金额") */
  updateMinInvestLabel() {
    if (!this.els.pvMinInvestLabel) return;
    const on = this.els.gridLeverageToggle && this.els.gridLeverageToggle.checked;
    this.els.pvMinInvestLabel.textContent = IS_EN
      ? (on ? "Min Run Funds" : "Minimum Investment")
      : (on ? "最小运行金额" : "所需最小投资金额");
  }

  // ===== 子模块的方法由 gridSetupBacktest/Extras 在调用时挂到 this =====
  runGridBacktest() { /* 由 gridSetupBacktest 注入 */ }
  previewGridLines() { /* 由 gridSetupBacktest 注入 */ }
  loadSeries() { /* 由 symbol 模块注入 */ }
  refreshCharts() {
    this.kline?.draw?.();
    this.pureKline?.draw?.();
    this.roi?.redraw?.();
  }
}

/** 创建面板实例 */
function createGridPanel(scope, prefix) {
  return new GridPanel(scope, prefix);
}
