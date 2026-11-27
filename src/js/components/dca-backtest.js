/**
 * ============================================================
 * 定投面板：行情拉取与回测（dca-backtest.js）
 * dcaSetupBacktest(panel)：
 * - 结果字段同步（简洁卡片与详细表格共用 [data-field]）
 * - loadSeries：拉取行情并刷新全面板
 * - runBacktest：执行 runDCA 并渲染结果/明细/资金走势
 * - applyYearsPreset：预设回测时长
 * ============================================================
 */
function dcaSetupBacktest(panel) {
  const { pState, els } = panel;

  // 结果字段（简洁卡片与详细表格共用，全部 [data-field] 元素同步更新）
  const summaryFields = dcaBuildSummaryFields(panel);
  const setFieldText = (key, text, classes = [], addCls) =>
    dcaSetFieldText(summaryFields, key, text, classes, addCls);
  function clearSummaryFields() {
    dcaClearSummaryFields(summaryFields);
  }
  // 风险与基准指标、结果渲染（见 dca-summary.js）
  function renderBacktestSummary() {
    dcaRenderBacktestSummary(panel, summaryFields, setFieldText, clearSummaryFields);
  }

  // ====== 收益率走势（持有市值 ÷ 投入资金 − 1，逐日采样反映市场波动） ======
  function drawRoiChart() {
    const points = [];
    const entries = pState.lastResult ? pState.lastResult.entries : [];
    if (entries.length && pState.series.length) {
      const startT = entries[0].date.getTime();
      const endT = entries.at(-1).date.getTime();
      let units = 0;
      let cost = 0;
      let ei = 0;
      for (const bar of pState.series) {
        const t = bar.date.getTime();
        if (t < startT) continue;
        if (t > endT) break;
        // 买入日推进持仓与累计投入
        while (ei < entries.length && entries[ei].date.getTime() <= t) {
          units = entries[ei].cumulativeUnits;
          cost = entries[ei].cumulativeInvested;
          ei++;
        }
        if (cost > 0 && units > 0 && isFinite(bar.close)) {
          points.push({ date: bar.date, roi: (units * bar.close) / cost - 1 });
        }
      }
    }
    if (panel.roi) panel.roi.setPoints(points, TEXT.chartWaiting);
  }
  panel.drawRoiChart = drawRoiChart;

  // ====== 行情拉取与回测 ======
  async function loadSeries(options = {}) {
    const { autoRun = false } = options;
    const sym = panel.symbol.getSymbol();
    const asset = pState.currentAsset;
    panel.symbol.clearSuggestions();
    pState.tableExpanded = false;
    panel.setTableEntries([]);
    panel.renderTable();
    panel.chart.setData([]);
    panel.setChartStatus(TEXT.chartWaiting);
    pState.series = [];
    pState.rawSeries = null;
    pState.dividends = [];
    pState.lastResult = null;
    pState.klineBuyDates = [];
    pState.klineView = null;
    panel.kline.draw();
    drawRoiChart();
    renderBacktestSummary();
    if (!sym) {
      panel.setStatus(TEXT.statusSelectSymbol);
      panel.setResultMessage(TEXT.statusSelectSymbolToRun);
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
        panel.setTableEntries([]);
        panel.renderTable();
        panel.chart.setData([]);
        panel.setChartStatus(TEXT.chartNoValidData);
        pState.klineBuyDates = [];
        panel.kline.draw();
        return;
      }
      pState.series = series;
      pState.rawSeries = fetched.rawSeries || null;
      pState.dividends = Array.isArray(fetched.dividends) ? fetched.dividends : [];
      pState.klineBuyDates = [];
      panel.kline.draw();
      if (info) {
        panel.setPrice(info.price);
        panel.setQuoteSource(info);
        panel.setQuoteTimestamp(info.timestamp);
      } else {
        panel.setPrice(series.at(-1).close);
      }
      if (els.startDateInput) {
        els.startDateInput.value = fmtDateLocal(series[0].date);
        updateDateDisplay(els.startDateInput);
      }
      if (els.endDateInput) {
        els.endDateInput.value = fmtDateLocal(series.at(-1).date);
        updateDateDisplay(els.endDateInput);
      }
      panel.setStatus(TEXT.statusLoadedData(rangeLabel));
      panel.symbol.updateMetrics(series);
      panel.setChartStatus(TEXT.chartPointsWaiting(series.length));
      if (autoRun) {
        panel.setResultMessage(TEXT.autoBacktest);
        await panel.runBacktest();
      } else {
        panel.setResultMessage(TEXT.statusDataReady);
      }
    } catch (e) {
      panel.setStatus(TEXT.fetchFailed(friendlyError(e?.message)));
      panel.symbol.updateMetrics(null);
      panel.setTableEntries([]);
      panel.renderTable();
      panel.chart.setData([]);
      panel.setChartStatus(TEXT.chartFetchFailed);
      panel.setResultMessage(TEXT.fetchFailedResult);
      pState.klineBuyDates = [];
      panel.kline.draw();
    }
  }

  // ====== 投资身份（股息税 / 换汇成本） ======
  function getIdentityParams() {
    const active = panel.els.identityTabs.find((b) => b.classList.contains("is-active"));
    if (active && active.dataset.identity === "us") return { dividendTaxRate: 0.15, fxCostRate: 0 };
    return { dividendTaxRate: 0.1, fxCostRate: 0.003 };
  }

  async function runBacktest() {
    try {
      if (!pState.series.length) {
        panel.setResultMessage(TEXT.loadHistoryFirst);
        return;
      }
      const cashPer = Math.max(readNumberValue(els.cashPerInput) || 0, 0);
      const rawStepDays = readNumberValue(els.stepDaysInput);
      const stepDays = rawStepDays > 0 ? Math.round(rawStepDays) || 1 : 7;
      const initialCash = Math.max(readNumberValue(els.initialCashInput) || 0, 0);
      const feeRate = Math.max(readNumberValue(els.feeRateInput) || 0, 0) / 100;
      const minFee = Math.max(readNumberValue(els.minFeeInput) || 0, 0);
      const annualFee =
        (Math.max(readNumberValue(els.mgmtFeeInput) || 0, 0) +
          Math.max(readNumberValue(els.custodyFeeInput) || 0, 0)) / 100;
      const buyDay = Math.max(0, Math.min(28, Math.round(readNumberValue(els.buyDayInput) || 0)));
      const start = els.startDateInput?.value;
      const end = els.endDateInput?.value;
      const identity = getIdentityParams();
      const baseOpts = {
        rawSeries: pState.rawSeries,
        dividends: pState.dividends,
        dividendTaxRate: identity.dividendTaxRate,
      };
      const full = runDCA(
        pState.series, cashPer, stepDays, start, end, initialCash,
        feeRate, minFee, annualFee, buyDay, baseOpts
      );
      // 费用拆分：无管理费口径 + 无费无管理口径（分红/未复投相同，直接取 full 的结果）
      const noMgmt = annualFee > 0
        ? runDCA(pState.series, cashPer, stepDays, start, end, initialCash, feeRate, minFee, 0, buyDay, baseOpts)
        : full;
      const noFee = feeRate > 0 || minFee > 0 || annualFee > 0
        ? runDCA(pState.series, cashPer, stepDays, start, end, initialCash, 0, 0, 0, buyDay, baseOpts)
        : full;
      const cost = full.cost;
      const divGross = full.dividendGross || 0;
      const noReinvest = full.noReinvestValue;
      const capitalGain = noReinvest !== null ? noReinvest - cost - divGross : null;
      const divReinvestGain = noReinvest !== null ? noFee.value - noReinvest : null;
      const feeImpact = noFee !== full ? noMgmt.value - noFee.value : 0;
      const mgmtImpact = noMgmt !== full ? full.value - noMgmt.value : 0;
      const taxImpact = full.dividendNet != null ? full.dividendNet - divGross : 0;
      const fxImpact = identity.fxCostRate > 0 ? -cost * identity.fxCostRate : 0;
      // 拆分数据供结果显示与拆解使用
      full.splits = {
        capitalGain, divGross, divReinvestGain, feeImpact, mgmtImpact,
        taxImpact, fxImpact, noReinvestValue: noReinvest,
      };
      pState.lastResult = full;
      pState.klineBuyDates = full.entries.map((e) => e.date);
      panel.kline.draw();
      renderBacktestSummary();
      panel.renderExtras();
      drawRoiChart(); // 收益率走势图
      // 资金走势图数据增强：一次性买入基准曲线
      const firstPrice = full.entries.length ? full.entries[0].price : 0;
      const chartData = full.entries.map((e) => ({
        ...e,
        lumpValue: firstPrice > 0 ? (e.cumulativeInvested / firstPrice) * e.price : 0,
        cashValue: e.cumulativeInvested,
      }));
      pState.tableExpanded = false;
      panel.setTableEntries(full.entries);
      panel.renderTable();
      if (chartData.length) {
        panel.chart.setData(chartData);
        panel.setChartStatus(TEXT.chartDrawnSummary(full.entries.length));
      } else {
        panel.chart.setData([]);
        panel.setChartStatus(TEXT.chartNoDcaNodes);
      }
      panel.setResultMessage(
        TEXT.resultRangeSummary(fmtDateLocal(full.start), fmtDateLocal(full.end), full.buys)
      );
      if (typeof logSuccess === "function") logSuccess("定投回测", (els.resultMessageEl ? els.resultMessageEl.textContent : "") || (IS_EN ? "Backtest done" : "回测完成"));

      panel.chart.render();
      // 回测后自动运行随机起点稳健性模拟
      if (panel.runSimulation) setTimeout(() => { try { panel.runSimulation(); } catch (e) {} }, 30);
    } catch (e) {
      pState.lastResult = null;
      pState.klineBuyDates = [];
      panel.kline.draw();
      renderBacktestSummary();
      panel.renderExtras();
      drawRoiChart();
      panel.setResultMessage(TEXT.resultCalcFailed(e.message));
      if (typeof logError === "function") logError("定投回测", (e && e.message) || e);
      pState.tableExpanded = false;
      panel.setTableEntries([]);
      panel.renderTable();
      panel.chart.setData([]);
      panel.setChartStatus(TEXT.chartNoValidBacktest);
    }
  }

  // 预设时长（近1/3/5年）：自动设置开始日期并立即回测
  function applyYearsPreset(years) {
    if (!pState.series.length) {
      panel.setResultMessage(TEXT.loadHistoryFirst);
      return;
    }
    const endVal = els.endDateInput?.value || fmtDateLocal(pState.series.at(-1).date);
    const endDate = parseLocalYMD(endVal);
    const startDate = new Date(endDate.getFullYear() - years, endDate.getMonth(), endDate.getDate());
    if (els.startDateInput) {
      els.startDateInput.value = fmtDateLocal(startDate);
      updateDateDisplay(els.startDateInput);
    }
    els.presetButtons.forEach((b) => b.classList.toggle("is-active", b.dataset.years === String(years)));
    panel.runBacktest();
  }

  // 年度收益表 / 投资结论 / 开始日期模拟 → dca-extras.js（dcaSetupExtras）
  // 初始状态
  panel.setTableEntries([]);
  panel.renderTable();
  panel.chart.setData([]);
  panel.setChartStatus(TEXT.chartWaiting);

  panel.renderBacktestSummary = renderBacktestSummary;
  panel.loadSeries = loadSeries;
  panel.runBacktest = runBacktest;
  panel.applyYearsPreset = applyYearsPreset;
  panel.getIdentityParams = getIdentityParams;
  panel.renderExtras = () => {
    if (panel.extras) panel.extras.render();
  };
  if (els.inflationInput) {
    els.inflationInput.addEventListener("change", () => renderBacktestSummary());
    els.inflationInput.addEventListener("input", () => renderBacktestSummary());
  }
  // 投资身份切换：重跑回测使股息税生效
  els.identityTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      els.identityTabs.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      if (pState.series.length) panel.runBacktest();
    });
  });
}

