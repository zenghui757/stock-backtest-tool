/**
 * ============================================================
 * 网格面板扩展（grid-extras.js）
 * gridSetupExtras(panel)：投资身份（股息税）/ 通用扩展结果 /
 * K线交易标记开关 / 通用扩展结果卡（结论/年度表/回本时间）。
 * ============================================================
 */
function gridSetupExtras(panel) {
  const { pState, els } = panel;
  // ====== 投资身份（股息税） ======
  function getIdentityParams() {
    const active = els.identityTabs.find((b) => b.classList.contains("is-active"));
    if (active && active.dataset.identity === "us") return { dividendTaxRate: 0.15 };
    return { dividendTaxRate: 0.1 };
  }
  panel.getIdentityParams = getIdentityParams;

  // ====== 通用扩展结果（结论/年度表/恢复时间/起点模拟） ======
  function renderGridExtras(result) {
    const container = els.gridExtras;
    if (!container || !result) return;
    const years = Math.max(
      (result.dailyEquity.length
        ? (result.dailyEquity.at(-1).date - result.dailyEquity[0].date) / MS_PER_DAY
        : 0) / DAYS_PER_YEAR,
      1 / 365
    );
    renderCommonCards(container, {
      S: (zh, en) => (IS_EN ? en : zh),
      fmt: panel.fmt,
      invested: result.maxInvest != null ? result.maxInvest : result.investTotal,
      value: result.tradingEquityEnd != null ? result.tradingEquityEnd : result.equityEnd,
      roi: result.roi,
      equityCurve: (result.dailyEquity || []).map((d) => ({ date: d.date, value: d.equity })),
      startSim: pState.startSim,
      years,
    });
  }
  panel.renderGridExtras = renderGridExtras;

  // ====== 随机起点稳健性模拟：回测后自动运行（无需按钮） ======
  function runStartSimulation() {
    let skipped = 0;
    const msgEl = els.gridResultMsg;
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
            const params = panel.gridParams();
            params.startDate = sd;
            params.endDate = fmtDateLocal(cur.end);
            const r = runGrid(pState.series, params);
            runs.push({ start: new Date(parseLocalYMD(sd)), roi: r.roi, value: r.equityEnd });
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
      renderGridExtras(pState.lastResult);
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
      if (pState.series.length) panel.runGridBacktest();
    });
  });
  // K线交易标记开关
  if (els.klineShowPoints) {
    els.klineShowPoints.addEventListener("change", () => panel.kline.draw());
  }
}
