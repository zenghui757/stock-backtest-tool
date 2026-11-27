/**
 * ============================================================
 * 网格面板：行情拉取 / 回测执行 / 结果渲染（grid-backtest.js）
 * gridSetupBacktest(panel)：
 * - loadSeries：拉取行情，重置基准价、预览与K线参考线
 * - drawGridKLine：K线上绘制基准/买卖触发/上下界参考线 + B/S/爆 标记
 * - runGridBacktest：读取参数并调用 runGrid（华泰网格逻辑）
 * - renderGridResult：汇总字段 / 简洁卡片 / 操作明细 / 收益率走势
 * ============================================================
 */
function gridSetupBacktest(panel) {
  const { pState, els, fmt } = panel;

  // ====== 参数读取 ======
  
  function gridParams() {
    const base = {
      investTotal: Math.max(0, readNumberValue(els.gridInvest)),
      reserved: Math.max(0, readNumberValue(els.gridReserved)),
      reservedRate: els.gridReservedRate ? readNumberValue(els.gridReservedRate) : 2,
      basePrice: 0, // 0 = 以开始日价为基准
      gridType: pState.gridType,
      buyThreshold: Math.max(0, readNumberValue(els.gridBuyThreshold)),
      sellThreshold: Math.max(0, readNumberValue(els.gridSellThreshold)),
      upperBound: Math.max(0, readNumberValue(els.gridUpperBound)),
      lowerBound: Math.max(0, readNumberValue(els.gridLowerBound)),
      tradeShares: Math.max(0, readNumberValue(els.gridTradeShares)),
      initialShares: Math.max(0, readNumberValue(els.gridInitialShares)),
      leverage: els.gridLeverageToggle && els.gridLeverageToggle.checked
        ? readNumberValue(els.gridLeverage) || 1
        : 1,
      borrowRate: els.gridBorrowRate ? Math.max(0, readNumberValue(els.gridBorrowRate) || 0) : 0,
      minQty: Math.max(1e-9, readNumberValue(els.gridMinQty) || 0.01),
      feeRate: Math.max(readNumberValue(els.gridFeeRate) || 0, 0) / 100,
      minFee: Math.max(readNumberValue(els.gridMinFee) || 0, 0),
      startDate: els.gridStartDate && els.gridStartDate.value ? els.gridStartDate.value : null,
      endDate: null,
      exitEnabled: !!els.gridExitToggle && els.gridExitToggle.checked,
      exitRoi: readNumberValue(els.gridExitRoi),
      exitHigh: Math.max(0, readNumberValue(els.gridExitHigh)),
      exitLow: Math.max(0, readNumberValue(els.gridExitLow)),
      dividends: pState.dividends,
      dividendTaxRate: panel.getIdentityParams ? panel.getIdentityParams().dividendTaxRate : 0.1,
    };
    return base;
  }

  // ====== 基准价与参考线预览（设置参数后直接画在K线图上） ======
  function basePriceOf() {
    if (!pState.series.length) return 0;
    const b = pState.series[0];
    return b.open > 0 ? b.open : b.close;
  }
  panel.basePriceOf = basePriceOf;
  function previewGridLines() {
    if (!pState.series.length) return;
    const base = basePriceOf();
    let dataMin = 0, dataMax = 0;
    if (pState.series.length) {
      dataMin = Math.min(...pState.series.map((s) => s.low));
      dataMax = Math.max(...pState.series.map((s) => s.high));
    }
    try {
      const pv = previewGrid(gridParams(), base, dataMin, dataMax);
      pState.previewLines = pv.lines;
      panel.updatePreview();
    } catch (e) {
      pState.previewLines = [];
      if (panel.clearPreview) panel.clearPreview();
    }
    panel.kline.draw();
  }
  panel.previewGridLines = previewGridLines;

  // ====== K线（参考线 + 买卖/爆仓标记） ======
  function drawGridKLine() {
    const showMarkers = els.klineShowPoints ? els.klineShowPoints.checked : true;
    // 按“日期 + 类型”聚合：同一天多次买卖只展示一个 B/S，不累加
    const markerMap = new Map();
    if (pState.lastResult && showMarkers) {
      for (const ev of pState.lastResult.events) {
        let mk = null;
        if (ev.type === "buy" && !ev.skipped) {
          mk = { label: "B", color: "#f59e0b" };
        } else if (ev.type === "sell" && !ev.skipped) {
          mk = { label: "S", color: "#3b82f6" };
        } else if (ev.type === "exit") {
          mk = { label: "清", color: "#8b5cf6" };
        } else if (ev.type === "liq") {
          mk = { label: "爆", color: "#ef4444", below: true, vline: true };
        }
        if (!mk) continue;
        const kind = ev.type === "liq" ? "liq" : mk.label;
        markerMap.set(`${ev.date.getTime()}-${kind}`, { date: ev.date, ...mk });
      }
    }
    const markers = Array.from(markerMap.values());
    renderKlineChart(
      els.klineCanvas,
      els.klineStatus,
      pState.series,
      pState.klineGran,
      [],
      markers,
      fmt,
      pState.klineView,
      pState.previewLines
    );
    if (els.klineStatus && pState.series.length) {
      els.klineStatus.textContent += IS_EN
        ? " · dashed = anchor/trigger/bounds"
        : " · 虚线 = 基准/触发价/上下界";
    }
    if (els.klineStatus && pState.lastResult && pState.lastResult.liquidated) {
      els.klineStatus.textContent += IS_EN ? " · 爆 = liquidated" : " · 爆 = 爆仓";
    }
  }

  function klineCandleCount() {
    if (!pState.series.length) return 0;
    const map = new Map();
    for (const s of pState.series) {
      if (!s || !s.date || !isFinite(s.close)) continue;
      const key = pState.klineGran === "week"
        ? new Date(s.date.getFullYear(), s.date.getMonth(), s.date.getDate() - ((s.date.getDay() + 6) % 7))
        : pState.klineGran === "year"
        ? new Date(s.date.getFullYear(), 0, 1)
        : new Date(s.date.getFullYear(), s.date.getMonth(), s.date.getDate());
      map.set(key.getTime(), true);
    }
    return map.size;
  }
  function klineZoom(scaleIn) {
    const total = klineCandleCount();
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
    pState.klineView =
      newStart <= 0 && newEnd >= total - 1 ? null : { start: newStart, end: newEnd };
    drawGridKLine();
  }
  function klinePan(direction) {
    const total = klineCandleCount();
    if (!total || !pState.klineView) return;
    const start = Math.max(0, Math.min(total - 1, pState.klineView.start));
    const end = Math.max(start, Math.min(total - 1, pState.klineView.end));
    const range = end - start + 1;
    const shift = Math.max(1, Math.floor(range * 0.25));
    let newStart = start + direction * shift;
    let newEnd = end + direction * shift;
    if (newStart < 0) {
      newStart = 0;
      newEnd = Math.min(total - 1, newStart + range - 1);
    }
    if (newEnd > total - 1) {
      newEnd = total - 1;
      newStart = Math.max(0, newEnd - range + 1);
    }
    pState.klineView =
      newStart <= 0 && newEnd >= total - 1 ? null : { start: newStart, end: newEnd };
    drawGridKLine();
  }
  panel.kline = { draw: drawGridKLine };
  panel.klineZoom = klineZoom;
  panel.klinePan = klinePan;
  panel.klineCandleCount = klineCandleCount;

  // ====== 纯K线（左侧栏：不进行任何标记勾勒） ======
  const pureCanvas = els.pureKlineChart;
  let pureView = null;
  function drawPureKline() {
    renderKlineChart(pureCanvas, null, pState.series, pState.klineGran, [], [], fmt, pureView, []);
  }
  function pureCandleCount() {
    return klineCandleCount();
  }
  if (pureCanvas) {
    attachKlineGestures(pureCanvas, {
      totalCount: () => pureCandleCount(),
      getView: () => (pureView ? { ...pureView } : null),
      setView: (v) => {
        pureView = v;
      },
      redraw: () => drawPureKline(),
    });
  }
  panel.pureKline = { draw: drawPureKline, reset: () => { pureView = null; } };

  // ====== 网格预览（实时） ======
  function renderLadder(pv) {
    if (panel.renderLadder) panel.renderLadder(pv);
  }
  function clearPreview() {
    if (panel.clearPreview) panel.clearPreview();
  }
  function updatePreview() {
    if (panel.updatePreview) panel.updatePreview();
  }
  panel.gridParams = gridParams;

  // ====== 行情拉取 ======
  async function loadSeries(options = {}) {
    const sym = panel.symbol.getSymbol();
    const asset = pState.currentAsset;
    panel.symbol.clearSuggestions();
    pState.series = [];
    pState.dividends = [];
    pState.lastResult = null;
    pState.klineView = null;
    pState.previewLines = [];
    panel.kline.draw();
    if (panel.pureKline) { panel.pureKline.reset(); panel.pureKline.draw(); }
    if (panel.roi) panel.roi.setPoints([], TEXT.chartWaiting);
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
        return;
      }
      pState.series = series;
      pState.dividends = Array.isArray(fetched.dividends) ? fetched.dividends : [];
      // 资产类型切换时重置最小交易份额为类型默认值
      if (pState._prevAsset !== asset) {
        pState._prevAsset = asset;
        pState.minQtyTouched = false;
      }
      const cfg = ASSET_CONFIG[asset];
      if (!pState.minQtyTouched && els.gridMinQty && cfg && Number.isFinite(cfg.minLot)) {
        els.gridMinQty.value = String(cfg.minLot);
      }
      if (els.gridStartDate) {
        els.gridStartDate.value = fmtDateLocal(series[0].date);
        updateDateDisplay(els.gridStartDate);
      }
      if (info) {
        panel.setPrice(info.price);
        panel.setQuoteSource(info);
        panel.setQuoteTimestamp(info.timestamp);
      } else {
        panel.setPrice(series.at(-1).close);
      }
      panel.setStatus(TEXT.statusLoadedData(rangeLabel));
      previewGridLines();
      panel.symbol.updateMetrics(series);
      if (panel.pureKline) panel.pureKline.draw();
    } catch (e) {
      panel.setStatus(TEXT.fetchFailed(friendlyError(e?.message)));
      panel.symbol.updateMetrics(null);
    }
  }
  panel.loadSeries = loadSeries;

  // ====== 回测 ======
  function runGridBacktest() {
    try {
      if (!pState.series.length) {
        if (els.gridResultMsg) els.gridResultMsg.textContent = TEXT.loadHistoryFirst;
        return;
      }
      // 校验：必须先选定开始日期（选定了才开始交易）
      if (!els.gridStartDate || !els.gridStartDate.value) {
        if (els.gridResultMsg) els.gridResultMsg.textContent = TEXT.gridNeedStartDate;
        return;
      }
      // 校验：上界必须大于下界
      const low = readNumberValue(els.gridLowerBound);
      const high = readNumberValue(els.gridUpperBound);
      if (low > 0 && high > 0 && !(low < high)) {
        if (els.gridResultMsg) els.gridResultMsg.textContent = TEXT.gridRangeInvalid;
        return;
      }
      const result = runGrid(pState.series, gridParams());
      pState.lastResult = result;
      if (result.gridType === "pct") {
        // 等比（滚动）：K线按最终成交锚展示当前挂单价线
        const a = result.anchor;
        const bt = result.buyThreshold || 0;
        const st = result.sellThreshold || 0;
        pState.previewLines = [
          { price: a * (1 - bt / 100), color: "rgba(34, 197, 94, 0.5)" },
          { price: a, color: "rgba(239, 68, 68, 0.6)" },
          { price: a * (1 + st / 100), color: "rgba(59, 130, 246, 0.5)" },
        ]
          .filter((l) => l.price > 0)
          .sort((x, y) => x.price - y.price);
      } else {
        pState.previewLines = result.gridLines || pState.previewLines;
      }
      renderGridResult(result);
      panel.kline.draw();
      // 回测后自动运行随机起点稳健性模拟
      if (panel.runStartSimulation) setTimeout(() => { try { panel.runStartSimulation(); } catch (e) {} }, 30);
      if (typeof logSuccess === "function") logSuccess("网格回测", (els.gridResultMsg ? els.gridResultMsg.textContent : "") || (IS_EN ? "Backtest done" : "回测完成"));
    } catch (e) {
      if (els.gridResultMsg) els.gridResultMsg.textContent = TEXT.resultCalcFailed(e.message);
      if (typeof logError === "function") logError("网格回测", (e && e.message) || e);
    }
  }
  panel.runGridBacktest = runGridBacktest;

  // ====== 结果渲染 ======
  function renderGridResult(result) {
    if (!result) return;
    const fields = {
      gridProfit: fmt(result.realizedProfit),
      gridRoi: formatPercent(result.roi),
      gridBuys: String(result.buyCount),
      gridSells: String(result.sellCount),
      gridSkips: String(result.skipCount),
      gridEquity: fmt(result.equityEnd),
      gridCash: fmt(result.cashEnd),
      gridUnits: Number.isFinite(result.unitsEnd) ? result.unitsEnd.toFixed(4) : "—",
      gridMargin: fmt(result.investedEnd),
      gridFree: fmt(result.freeMargin),
      gridFees: fmt(result.feesTotal || 0),
      gridInterest: Number.isFinite(result.interestTotal) ? fmt(result.interestTotal || 0) : "—",
      gridReservedEnd: result.reservedFundEnd != null ? fmt(result.reservedFundEnd) : "—",
      gridReservedInterest: Number.isFinite(result.reservedInterestTotal) ? fmt(result.reservedInterestTotal || 0) : "—",
      gridTotalRoiAll: formatPercent(result.totalRoiAll),
      gridAnchor: fmt(result.anchor, 4),
      gridLiqDate: result.liquidated && result.liqDate ? fmtDateLocal(result.liqDate) : "—",
      gridLiqPrice: result.liquidated ? fmt(result.liqPrice, 4) : "—",
    };
    if (Number.isFinite(result.dividendIncome) && result.dividendIncome > 0) {
      fields.gridDivIncome = `${fmt(result.dividendIncome)}（税后 ${fmt(Math.max(0, result.dividendIncome - (result.dividendTaxPaid || 0)))})`;
      fields.gridDivTax = `-${fmt(result.dividendTaxPaid || 0)}`;
    } else {
      fields.gridDivIncome = "—";
      fields.gridDivTax = "—";
    }
    const curve = (result.dailyEquity || []).map((d) => ({ date: d.date, value: d.equity }));
    const dd = maxDrawdownOf(curve);
    fields.gridMaxDd = dd.dd > 0 ? formatPercent(-dd.dd) : "0.00%（无回撤）";
    const rec = recoveryDays(curve);
    fields.gridRecover = rec === null ? "未恢复" : `${rec} 天`;
    panel.scope.querySelectorAll("[data-field]").forEach((el) => {
      const key = el.dataset.field;
      if (fields[key] != null) {
        el.textContent = fields[key];
        el.classList.remove("summary-negative", "summary-accent", "positive", "negative", "liq-value");
        if (result.liquidated && (key === "gridLiqDate" || key === "gridLiqPrice")) {
          el.classList.add("liq-value");
        }
        if (key === "gridProfit" || key === "gridRoi" || key === "gridEquity") {
          const val =
            key === "gridProfit" ? result.realizedProfit
            : key === "gridRoi" ? result.roi
            : result.equityEnd;
          if (result.liquidated) el.classList.add("summary-negative");
          else if (val > 0) el.classList.add("positive");
          else if (val < 0) el.classList.add("negative");
        }
      }
    });
    // 爆仓相关行仅在爆仓时显示
    panel.scope.querySelectorAll('[data-field="gridLiqDate"], [data-field="gridLiqPrice"]').forEach((el) => {
      const row = el.closest("tr, .summary-row");
      if (row) row.hidden = !result.liquidated;
    });
    if (els.gridWarning) els.gridWarning.hidden = !result.liquidated;
    if (els.gridResultMsg) {
      let extra = "";
      if (result.exited) {
        extra = IS_EN ? " · exited via TP/SL" : " · 已按止盈止损清仓退场";
      } else if (result.liquidated) {
        extra = IS_EN ? " · liquidated" : " · 已爆仓";
      }
      const bp = result.basePrice;
      const up = result.gridType === "pct" ? null : null;
      if (
        bp > 0 &&
        (result.gridType === "pct" ? up : true) &&
        ((pState.previewLines && pState.previewLines[0] && bp < pState.previewLines[0].price) ||
          (pState.previewLines && pState.previewLines.at(-1) && bp > pState.previewLines.at(-1).price))
      ) {
        extra = IS_EN ? " · base price is outside the bounds" : " · 基准价超出网格上下界，可能无成交";
      }
      els.gridResultMsg.textContent = TEXT.gridResultSummary(
        result.buyCount,
        result.sellCount,
        result.skipCount
      ) + extra;
    }
    renderGridEvents(result);
    renderGridRoi(result);
    if (panel.renderGridExtras) panel.renderGridExtras(result);
  }

  function renderGridEvents(result) {
    if (!els.gridEventsTable) return;
    if (!result.events.length) {
      els.gridEventsTable.innerHTML = `<div class="empty muted">${TEXT.tableEmpty}</div>`;
      return;
    }
    const typeLabel = (e) => {
      if (e.type === "buy") return IS_EN ? "Buy" : "买入";
      if (e.type === "sell") return IS_EN ? "Sell" : "卖出";
      if (e.type === "liq") return IS_EN ? "Liquidated" : "强平";
      if (e.type === "exit") return IS_EN ? "Exit" : "止盈止损清仓";
      return "";
    };
    const rows = result.events
      .map((e, idx) => {
        const cls = e.skipped ? " row-skip" : e.type === "sell" ? " row-tp" : e.type === "buy" ? " row-open" : e.type === "liq" ? " liq-row" : "";
        const pnlTxt =
          Number.isFinite(e.pnl) && e.pnl !== 0
            ? formatCurrencyValue(e.pnl, 2, pState.currency)
            : "—";
        const note = e.note || (e.skipped ? TEXT.gridSellSkipped : "");
        return `<tr${cls ? ` class="${cls}"` : ""}>
          <td>${idx + 1}</td>
          <td>${fmtDateLocal(e.date)}</td>
          <td>${typeLabel(e)}</td>
          <td class="align-right">${fmt(e.price, 4)}</td>
          <td class="align-right">${e.qty ? e.qty.toFixed(4) : "—"}</td>
          <td class="align-right">${e.amount ? fmt(e.amount) : "—"}</td>
          <td class="align-right">${e.fee ? fmt(e.fee) : "—"}</td>
          <td class="align-right">${pnlTxt}</td>
          <td class="align-right">${Number.isFinite(e.free) ? fmt(e.free) : "—"}</td>
          <td class="align-left">${note}</td>
        </tr>`;
      })
      .join("");
    els.gridEventsTable.innerHTML = `<div class="table-scroll">
      <table class="dca-table">
        <thead><tr>
          <th>#</th>
          <th>${TEXT.tableDate}</th>
          <th>${IS_EN ? "Action" : "操作"}</th>
          <th class="align-right">${TEXT.tablePrice}</th>
          <th class="align-right">${IS_EN ? "Qty" : "数量"}</th>
          <th class="align-right">${IS_EN ? "Amount" : "金额"}</th>
          <th class="align-right">${IS_EN ? "Fee" : "手续费"}</th>
          <th class="align-right">${IS_EN ? "P&L" : "盈亏"}</th>
          <th class="align-right">${IS_EN ? "Balance" : "余额"}</th>
          <th class="align-left">${IS_EN ? "Note" : "备注"}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  }

  function renderGridRoi(result) {
    const points = [];
    const daily = result.dailyEquity || [];
    for (const d of daily) {
      if (d.base > 0 && Number.isFinite(d.equity)) {
        points.push({ date: d.date, roi: d.equity / d.base - 1 });
      }
    }
    if (panel.roi) panel.roi.setPoints(points, TEXT.chartWaiting);
  }

  // 投资身份 / 随机开始日期测试 / K线标记开关 → grid-extras.js（gridSetupExtras）
  panel.renderGridResult = renderGridResult;
}

