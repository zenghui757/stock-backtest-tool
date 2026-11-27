/**
 * ============================================================
 * 马丁格尔面板：结果渲染与回测执行（martingale-result.js）
 * martingaleSetupResult(panel)：
 * - renderMartingaleResult：汇总字段 / 爆仓警示 / 操作明细表
 * - runMartingaleBacktest：读取参数并调用 runMartingale
 * ============================================================
 */
function martingaleSetupResult(panel) {
  const { pState, els, fmt } = panel;
  // ====== 收益率走势（(权益 − 预留) ÷ 总投入(建仓+补仓,不含预留) − 1） ======
  function drawRoiChart() {
    const points = [];
    const daily = pState.lastResult && pState.lastResult.dailyEquity
      ? pState.lastResult.dailyEquity
      : [];
    for (const d of daily) {
      if (d.base > 0 && Number.isFinite(d.equity)) {
        // 预留保证金本息(含理财收益),用于计算策略收益率(剔除预留)
        const reservedNow = d.reservedFund != null ? d.reservedFund : Math.max(0, (d.committed || d.base) - d.base);
        points.push({ date: d.date, roi: (d.equity - reservedNow) / d.base - 1 });
      }
    }
    if (panel.roi) panel.roi.setPoints(points, TEXT.chartWaiting);
  }
  panel.drawRoiChart = drawRoiChart;

  // ====== 投资身份（股息税） ======
  function getIdentityParams() {
    const active = panel.els.identityTabs.find((b) => b.classList.contains("is-active"));
    if (active && active.dataset.identity === "us") return { dividendTaxRate: 0.15 };
    return { dividendTaxRate: 0.1 };
  }

  // ====== 通用扩展结果（结论/年度表/恢复时间/起点模拟） ======
  function renderExtras() {
    const container = els.mgExtras;
    if (!container) return;
    const r = pState.lastResult;
    if (!r) {
      container.innerHTML = "";
      return;
    }
    const years = Math.max(
      (r.dailyEquity.length
        ? (r.dailyEquity.at(-1).date - r.dailyEquity[0].date) / MS_PER_DAY
        : 0) / DAYS_PER_YEAR,
      1 / 365
    );
    // 结论卡的"投入/最终/收益率"必须与收益率口径一致：
    // 收益率 = (期末权益 − 预留保证金) ÷ 自有初始投入 − 1
    // 因此"投入"取自有初始投入(不含预留)，"最终"取扣除预留后的权益，
    // 保证 最终÷投入 − 1 === 显示的收益率（套利利润不计入投入）
    const baseInvested = Number.isFinite(r.baseInvested)
      ? r.baseInvested
      : r.equityEnd - r.profit - (r.reserved || 0);
    // 结论卡"最终"取策略权益(剔除预留本息)，与策略收益率口径一致
    const netValue = r.tradingEquityEnd != null ? r.tradingEquityEnd : (r.equityEnd - (r.reserved || 0));
    renderCommonCards(container, {
      S: (zh, en) => (IS_EN ? en : zh),
      fmt: panel.fmt,
      invested: baseInvested,
      value: netValue,
      roi: r.totalRoi,
      equityCurve: (r.dailyEquity || []).map((d) => ({ date: d.date, value: d.equity })),
      startSim: pState.startSim,
      years,
    });
  }

  // ====== 回测 ======
  function renderMartingaleResult(result) {
    pState.lastResult = result || null;
    drawRoiChart();
    if (!result) return;
    const fields = {
      mgEndEquity: fmt(result.equityEnd),
      mgTotalPnl: fmt(result.profit),
      mgTotalRoi: formatPercent(result.totalRoi),
      mgTrades: String(result.trades),
      mgAdds: String(result.adds),
      mgCycles: String(result.cycles),
      mgLiqCount: result.liquidated ? "1" : "0",
      mgLiqDate: result.liquidated && result.liqDate ? fmtDateLocal(result.liqDate) : "—",
      mgLiqPrice: result.liquidated ? fmt(result.liqPrice, 4) : "—",
      mgLeverageUsed: `${result.leverage}×`,
      mgUnits: Number.isFinite(result.unitsEnd) ? result.unitsEnd.toFixed(4) : "—",
      mgMarginUsed: fmt(result.marginInUse),
      mgMaxMargin: fmt(result.maxMargin),
      mgMaxMarginPct: `${result.maxMarginPct.toFixed(2)}%`,
      mgFreeMargin: fmt(result.freeMargin),
      mgInterest: Number.isFinite(result.interestTotal) ? fmt(result.interestTotal || 0) : "—",
      mgReservedUsed: `${fmt(result.reservedFundEnd)}（${result.reservedPct.toFixed(2)}%）`,
      mgReservedInterest: Number.isFinite(result.reservedInterestTotal) ? fmt(result.reservedInterestTotal || 0) : "—",
      mgTotalRoiAll: formatPercent(result.totalRoiAll),
    };
    // 分红与回撤（权益曲线派生）
    if (Number.isFinite(result.dividendIncome) && result.dividendIncome > 0) {
      fields.mgDivIncome = `${fmt(result.dividendIncome)}（税后 ${fmt(Math.max(0, result.dividendIncome - (result.dividendTaxPaid || 0)))})`;
      fields.mgDivTax = `-${fmt(result.dividendTaxPaid || 0)}`;
    } else {
      fields.mgDivIncome = "—";
      fields.mgDivTax = "—";
    }
    const curve = (result.dailyEquity || []).map((d) => ({ date: d.date, value: d.equity }));
    const dd = maxDrawdownOf(curve);
    fields.mgMaxDd = dd.dd > 0 ? formatPercent(-dd.dd) : "0.00%（无回撤）";
    const rec = recoveryDays(curve);
    fields.mgRecover = rec === null ? "未恢复" : `${rec} 天`;
    // 通用扩展结果（结论/年度表/恢复时间/起点模拟）
    renderExtras();
    // 简洁卡片与详细表格共用同一组 [data-field]，全部同步更新
    panel.scope.querySelectorAll("[data-field]").forEach((el) => {
      const key = el.dataset.field;
      if (fields[key] != null) {
        el.textContent = fields[key];
        el.classList.remove("summary-negative", "summary-accent", "positive", "negative", "liq-value");
        // 爆仓相关数据标红
        if (result.liquidated && (key === "mgLiqDate" || key === "mgLiqPrice" || key === "mgLiqCount")) {
          el.classList.add("liq-value");
        }
        if (key === "mgEndEquity" || key === "mgTotalPnl" || key === "mgTotalRoi") {
          const val = key === "mgTotalRoi" ? result.totalRoi : key === "mgTotalPnl" ? result.profit : result.equityEnd;
          if (result.liquidated) el.classList.add("summary-negative");
          else if (val > 0) el.classList.add("positive");
          else if (val < 0) el.classList.add("negative");
        }
      }
    });
    // 爆仓相关行（强平日期/强平价）仅在真正爆仓时显示，避免误导
    panel.scope.querySelectorAll('[data-field="mgLiqDate"], [data-field="mgLiqPrice"]').forEach((el) => {
      const row = el.closest("tr, .summary-row");
      if (row) row.hidden = !result.liquidated;
    });
    // 结果说明：仅爆仓时追加「爆仓数据标红」
    if (els.mgResultLegend) {
      const base = (IS_EN ? I18N_HTML.en : I18N_HTML.zh).mgResultLegend;
      els.mgResultLegend.textContent = base + (result.liquidated ? (IS_EN ? "; liquidation data is highlighted in red" : "；爆仓数据标红") : "");
    }
    if (els.mgWarning) els.mgWarning.hidden = !result.liquidated;
    // 操作明细：爆仓时整栏警示红
    const mgEventsCard = els.mgEventsTable ? els.mgEventsTable.closest(".card") : null;
    if (mgEventsCard) mgEventsCard.classList.toggle("events-liq", result.liquidated);
    if (els.mgResultMsg) {
      els.mgResultMsg.textContent = result.exited
        ? IS_EN
          ? `Exited via TP/SL at ${fmtDateLocal(result.events.at(-1).date)}`
          : `已于 ${fmtDateLocal(result.events.at(-1).date)} 按止盈止损清仓退场`
        : result.liquidated
        ? IS_EN
          ? `Liquidated at ${fmtDateLocal(result.liqDate)} (price ${fmt(result.liqPrice, 4)})`
          : `已于 ${fmtDateLocal(result.liqDate)} 爆仓（价格 ${fmt(result.liqPrice, 4)}）`
        : IS_EN
        ? `${result.trades} trades, ${result.adds} adds.`
        : `共 ${result.trades} 次交易，${result.adds} 次加仓。`;
    }
    // 操作明细
    if (els.mgEventsTable) {
      if (!result.events.length) {
        els.mgEventsTable.innerHTML = `<div class="empty muted">${TEXT.tableEmpty}</div>`;
        return;
      }
      const typeLabel = (t) => {
        if (t === "open") return IS_EN ? "Open" : "开仓";
        if (t === "add") return IS_EN ? "Add" : "加仓";
        if (t === "tp") return IS_EN ? "Take profit" : "止盈";
        if (t === "liq") return IS_EN ? "Liquidated" : "强平";
        if (t === "exit") return IS_EN ? "Exit" : "止盈止损清仓";
        return IS_EN ? "Close" : "平仓";
      };
      const rowCls = (t) => {
        if (t === "open" || t === "add") return "row-open";
        if (t === "tp" || t === "exit") return "row-tp";
        if (t === "liq") return "liq-row";
        return "";
      };
      const rows = result.events
        .map((e, idx) => {
          const cls = rowCls(e.type);
          const pnlTxt = Number.isFinite(e.pnl) && e.pnl !== 0 ? formatCurrencyValue(e.pnl, 2, pState.currency) : "—";
          const noteTxt = e.note && e.note !== typeLabel(e.type) ? `（${e.note}）` : "";
          return `<tr${cls ? ` class="${cls}"` : ""}>
            <td>${idx + 1}</td>
            <td>${fmtDateLocal(e.date)}</td>
            <td>${typeLabel(e.type)}${noteTxt}</td>
            <td class="align-right">${fmt(e.price, 4)}</td>
            <td class="align-right">${e.amount ? fmt(e.amount) : "—"}</td>
            <td class="align-right">${pnlTxt}</td>
            <td class="align-right">${Number.isFinite(e.units) ? e.units.toFixed(4) : "—"}</td>
            <td class="align-right">${fmt(e.invested)}</td>
            <td class="align-right">${fmt(e.free)}</td>
            <td class="align-right">${fmt(e.reserved)}（${(e.reservedPct || 0).toFixed(2)}%）</td>
          </tr>`;
        })
        .join("");
      els.mgEventsTable.innerHTML = `<div class="table-scroll">
        <table class="dca-table">
          <thead><tr>
            <th>#</th>
            <th>${TEXT.tableDate}</th>
            <th>${IS_EN ? "Action" : "操作"}</th>
            <th class="align-right">${TEXT.tablePrice}</th>
            <th class="align-right">${IS_EN ? "Amount" : "金额"}</th>
            <th class="align-right">${IS_EN ? "P&L" : "盈亏"}</th>
            <th class="align-right">${IS_EN ? "Units" : "持有数量"}</th>
            <th class="align-right">${IS_EN ? "Margin Used" : "占用保证金"}</th>
            <th class="align-right">${IS_EN ? "Free Margin" : "剩余保证金"}</th>
            <th class="align-right">${IS_EN ? "Reserved" : "预留保证金"}</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
      // 应用拖动调整后的表格高度（内部滚动）
      const scroller = els.mgEventsTable.querySelector(".table-scroll");
      if (scroller) scroller.style.height = `${panel.mgEventsHeight}px`;
    }
    panel.kline.draw();
  }

  function runMartingaleBacktest() {
    try {
      if (!pState.series.length) {
        if (els.mgResultMsg) els.mgResultMsg.textContent = TEXT.loadHistoryFirst;
        return;
      }
      panel.clampRange(els.mgDrop, 0.2, 50);
      panel.clampRange(els.mgTp, 0.2, 1000);
      panel.clampRange(els.mgAddMult, 0.1, 10);
      panel.clampRange(els.mgGapMult, 0.1, 10);
      panel.clampRange(els.mgLeverage, 1, 10);
      // 按开始日期截取行情（默认以该日开盘价建仓）
      let series = pState.series;
      const sd = els.mgStartDate && els.mgStartDate.value;
      if (sd) {
        const t = parseLocalYMD(sd);
        series = series.filter((b) => b.date >= t);
      }
      if (series.length < 2) {
        if (els.mgResultMsg) {
          els.mgResultMsg.textContent = IS_EN
            ? "Start date is beyond the available data range."
            : "开始日期超出数据范围。";
        }
        return;
      }
      const result = runMartingale(series, {
        dropPct: readNumberValue(els.mgDrop),
        tpPct: readNumberValue(els.mgTp),
        initialAmount: Math.max(0, readNumberValue(els.mgInitial)),
        addBase: Math.max(0, readNumberValue(els.mgAddBase)),
        addMult: readNumberValue(els.mgAddMult) || 1,
        gapMult: readNumberValue(els.mgGapMult) || 1,
        maxAdds: Math.max(0, Math.min(100, Math.round(readNumberValue(els.mgMaxAdds)) || 0)),
        reinvest: !!els.mgReinvest && els.mgReinvest.checked,
        leverage: els.mgLeverageToggle && els.mgLeverageToggle.checked ? readNumberValue(els.mgLeverage) || 1 : 1,
        borrowRate: els.mgBorrowRate ? Math.max(0, readNumberValue(els.mgBorrowRate) || 0) : 0,
        reserved: Math.max(0, readNumberValue(els.mgReserved)),
        reservedRate: els.mgReservedRate ? readNumberValue(els.mgReservedRate) : 2,
        feeRate: Math.max(readNumberValue(els.mgFeeRate) || 0, 0) / 100,
        minFee: Math.max(readNumberValue(els.mgMinFee) || 0, 0),
        endDate: els.mgEndDate && els.mgEndDate.value ? els.mgEndDate.value : null,
        exitEnabled: !!els.mgExitToggle && els.mgExitToggle.checked,
        exitRoi: readNumberValue(els.mgExitRoi),
        exitHigh: Math.max(0, readNumberValue(els.mgExitHigh)),
        exitLow: Math.max(0, readNumberValue(els.mgExitLow)),
        dividends: pState.dividends,
        dividendTaxRate: getIdentityParams().dividendTaxRate,
      });
      // 记录收益率分母(自有初始投入)，供结论卡/扩展卡使用（不含预留与套利利润）
      pState.lastInvested = result.baseInvested;
      renderMartingaleResult(result);
      // 回测后自动运行随机起点稳健性模拟
      if (panel.runStartSimulation) setTimeout(() => { try { panel.runStartSimulation(); } catch (e) {} }, 30);
      if (typeof logSuccess === "function") logSuccess("马丁回测", (els.mgResultMsg ? els.mgResultMsg.textContent : "") || (IS_EN ? "Backtest done" : "回测完成"));
    } catch (e) {
      if (els.mgResultMsg) els.mgResultMsg.textContent = TEXT.resultCalcFailed(e.message);
      if (typeof logError === "function") logError("马丁回测", (e && e.message) || e);
    }
  }

  panel.renderMartingaleResult = renderMartingaleResult;
  panel.runMartingaleBacktest = runMartingaleBacktest;
  panel.getIdentityParams = getIdentityParams;
  panel.renderExtras = renderExtras;

  // ====== 随机起点稳健性模拟：回测后自动运行（无需按钮） ======
  function runStartSimulation() {
    let skipped = 0;
    const msgEl = els.mgResultMsg;
    try {
      if (!pState.series.length || !pState.lastResult) return;
      const prevMsg = msgEl ? msgEl.textContent : "";
      const cur = pState.lastResult;
      // 抽样范围 = 用户设定的回测区间(起/止),不使用整段历史
      const rangeStart = cur.start;
      const rangeEnd = cur.end;
      const rangeSpan = (rangeEnd - rangeStart) / MS_PER_DAY;
      let spanDays = Math.min(Math.round(rangeSpan) - 60, 365 * 3);
      spanDays = Math.max(120, spanDays);
      const maxStart = rangeEnd.getTime() - spanDays * MS_PER_DAY;
      const minStart = rangeStart.getTime() + 30 * MS_PER_DAY;
      if (msgEl) msgEl.textContent = IS_EN ? "Running robustness simulation…" : "正在自动计算随机起点稳健性…";
      const runs = [];
      if (maxStart > minStart) {
        const N = 12;
        for (let k = 0; k < N; k++) {
          const t = minStart + (maxStart - minStart) * (k / (N - 1));
          const sd = fmtDateLocal(new Date(t));
          try {
            const r = runMartingale(pState.series, {
              dropPct: readNumberValue(els.mgDrop),
              tpPct: readNumberValue(els.mgTp),
              initialAmount: Math.max(0, readNumberValue(els.mgInitial)),
              addBase: Math.max(0, readNumberValue(els.mgAddBase)),
              addMult: readNumberValue(els.mgAddMult) || 1,
              gapMult: readNumberValue(els.mgGapMult) || 1,
              maxAdds: Math.max(0, Math.min(100, Math.round(readNumberValue(els.mgMaxAdds)) || 0)),
              reinvest: !!els.mgReinvest && els.mgReinvest.checked,
              leverage: els.mgLeverageToggle && els.mgLeverageToggle.checked ? readNumberValue(els.mgLeverage) || 1 : 1,
              borrowRate: els.mgBorrowRate ? Math.max(0, readNumberValue(els.mgBorrowRate) || 0) : 0,
              reserved: Math.max(0, readNumberValue(els.mgReserved)),
              reservedRate: els.mgReservedRate ? readNumberValue(els.mgReservedRate) : 2,
              feeRate: Math.max(readNumberValue(els.mgFeeRate) || 0, 0) / 100,
              minFee: Math.max(readNumberValue(els.mgMinFee) || 0, 0),
              startDate: sd,
              endDate: fmtDateLocal(cur.end),
              exitEnabled: !!els.mgExitToggle && els.mgExitToggle.checked,
              exitRoi: readNumberValue(els.mgExitRoi),
              exitHigh: Math.max(0, readNumberValue(els.mgExitHigh)),
              exitLow: Math.max(0, readNumberValue(els.mgExitLow)),
              dividends: pState.dividends,
              dividendTaxRate: getIdentityParams().dividendTaxRate,
            });
            runs.push({ start: new Date(parseLocalYMD(sd)), roi: r.totalRoi, value: r.equityEnd });
          } catch (e) {
            skipped++;
          }
        }
      }
      if (runs.length) {
        let best = runs[0], worst = runs[0], sum = 0;
        for (const r of runs) {
          if (r.roi > best.roi) best = r;
          if (r.roi < worst.roi) worst = r;
          sum += r.roi;
        }
        pState.startSim = { n: runs.length, best, worst, avg: sum / runs.length };
      if (typeof logSuccess === "function") logSuccess("起点模拟", runs.length + (IS_EN ? " starts - best " : " 个起点 - 最佳 ") + formatPercent(best.roi) + (IS_EN ? ", worst " : "，最差 ") + formatPercent(worst.roi) + (IS_EN ? ", avg " : "，平均 ") + formatPercent(sum / runs.length));
      } else {
        pState.startSim = null;
      }
      renderExtras();
      if (runs.length) {
        if (msgEl) msgEl.textContent = prevMsg + (IS_EN ? " (auto-sim " + runs.length + " starts" + (skipped ? ", skipped " + skipped : "") + ")" : "（已自动模拟 " + runs.length + " 个起点" + (skipped ? "，跳过 " + skipped + " 次" : "") + "）");
      } else if (msgEl) {
        msgEl.textContent = (IS_EN ? "Robustness simulation failed: no valid start dates" : "起点模拟失败：没有可用的模拟起点") + (skipped ? (IS_EN ? " (skipped " + skipped + ")" : "（" + skipped + " 个起点被跳过）") : "");
        if (typeof logError === "function") logError("起点模拟", (IS_EN ? "No valid start dates" : "没有可用的模拟起点") + (skipped ? (IS_EN ? " (skipped " + skipped + ")" : "（" + skipped + " 个被跳过）") : ""));
      }
    } catch (err) {
      if (msgEl) msgEl.textContent = (IS_EN ? "Simulation error: " : "起点模拟出错：") + ((err && err.message) || err);
      if (typeof logError === "function") logError("起点模拟", (IS_EN ? "Simulation error: " : "模拟出错：") + ((err && err.message) || err));
    }
  }
  panel.runStartSimulation = runStartSimulation;

  // 投资身份切换：重跑回测使股息税生效
  els.identityTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      els.identityTabs.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      if (pState.series.length) panel.runMartingaleBacktest();
    });
  });
}
