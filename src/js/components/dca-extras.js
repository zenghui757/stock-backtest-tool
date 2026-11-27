/**
 * ============================================================
 * 定投面板扩展结果（dca-extras.js）
 * dcaSetupExtras(panel)：投资结论自动总结 / 年度收益表 /
 * 投资结论自动总结 / 年度收益表。
 * 依赖 panel.getIdentityParams()（dca-backtest.js 提供）。
 * ============================================================
 */
function dcaSetupExtras(panel) {
  const { pState, els } = panel;
  // ====== 年度收益表 ======
  function yearReturns() {
    const summary = pState.lastResult;
    if (!summary || !summary.entries) return [];
    const byYear = new Map();
    for (const e of summary.entries) {
      const y = e.date.getFullYear();
      if (!byYear.has(y)) byYear.set(y, []);
      byYear.get(y).push(e);
    }
    const rows = [];
    for (const [y, list] of byYear) {
      if (list.length < 2) continue;
      const first = list[0];
      const last = list.at(-1);
      // 年初已有市值 = 当年第一笔投入前的市值
      const startValue = first.positionValue - first.amount;
      // 年内投入总和
      let yearContrib = 0;
      for (const e of list) yearContrib += e.amount;
      // 年内参与资金 = 年初市值 + 年内投入(分母必须包含投入,否则收益率虚高)
      const capital = startValue + yearContrib;
      if (capital <= 0) continue;
      rows.push({ year: y, ret: last.positionValue / capital - 1 });
    }
    return rows;
  }

  // ====== 风险等级 ======
  function riskLevel(xirr, dd) {
    if (xirr == null || !isFinite(xirr)) return null;
    if (dd >= 0.25 || xirr < 0.02) return IS_EN ? "high" : "高风险";
    if (dd >= 0.1 || xirr < 0.05) return IS_EN ? "medium" : "中等";
    return IS_EN ? "low" : "低";
  }

  // ====== 投资结论 + 年度表 + 起点模拟渲染 ======
  function render() {
    const extraEl = els.dcaExtras;
    if (!extraEl) return;
    const summary = pState.lastResult;
    if (!summary) {
      extraEl.innerHTML = "";
      return;
    }
    const parts = [];
    const S = (zh, en) => (IS_EN ? en : zh);
    // 投资结论
    const cf = [];
    const cd = [];
    for (const e of summary.entries) {
      cf.push(-e.amount);
      cd.push(e.date);
    }
    cf.push(summary.value);
    cd.push(pState.series.at(-1).date);
    const xirrV = xirrFromCashflows(cf, cd);
    const ddObj = maxDrawdownOf(summary.entries.map((e) => ({ date: e.date, value: e.positionValue })));
    const level = riskLevel(xirrV, ddObj.dd);
    const years = Math.max((summary.end - summary.start) / (MS_PER_DAY * DAYS_PER_YEAR), 1 / 365);
    const suitable =
      level === S("高风险", "high")
        ? S("风险承受力高的积极型投资者", "aggressive investors with high risk tolerance")
        : level === S("中等", "medium")
        ? S("中长期投资、能承受阶段性波动的投资者", "medium/long-term investors who can tolerate interim volatility")
        : S("稳健型投资者", "conservative investors");
    parts.push(`<div class="conclusion-card">
      <div class="card-section-title"><div class="title-main"><h3>${S("投资结论", "Investment Conclusion")}</h3></div></div>
      <p class="conclusion-text">${S("过去", "Over the past")} ${years.toFixed(1)} ${S("年定投：投入", "years of DCA: invested")} ${panel.fmt(summary.cost)}，${S("最终", "final")} ${panel.fmt(summary.value)}（${formatPercent(summary.roi)}），${S("年化", "annualized")} ${xirrV != null ? formatPercent(xirrV) : "—"}。${S("最大回撤", "Max drawdown")} ${formatPercent(-ddObj.dd)}。${S("风险等级", "Risk level")}：<b>${level}</b>。${S("适合", "Suitable for")}：${suitable}。</p>
    </div>`);
    // 年度收益表
    const yrRows = yearReturns();
    if (yrRows.length) {
      parts.push(`<div class="year-table-card">
        <div class="card-section-title"><div class="title-main"><h3>${S("年度收益表", "Annual Returns")}</h3></div></div>
        <div class="table-scroll"><table class="dca-table year-table">
          <thead><tr><th>${S("年份", "Year")}</th><th class="align-right">${S("收益", "Return")}</th></tr></thead>
          <tbody>${yrRows.map((r) => `<tr><td>${r.year}</td><td class="align-right ${r.ret >= 0 ? "positive" : "negative"}">${formatPercent(r.ret)}</td></tr>`).join("")}</tbody>
        </table></div>
      </div>`);
    }
    // 开始日期模拟结果（回测后自动生成）
    if (pState.startSim) {
      const sim = pState.startSim;
      const rowHtml = (label, item) =>
        `${label}：<b class="${item.roi >= 0 ? "positive" : "negative"}">${formatPercent(item.roi)}</b>（${S("开始于", "start")} ${fmtDateLocal(item.start)}）`;
      parts.push(`<div class="sim-card">
        <div class="card-section-title"><div class="title-main"><h3>${S("开始日期模拟", "Start Date Simulation")}</h3></div></div>
        <p class="sim-summary">${S("以", "Using")} ${sim.n} ${S("个不同开始日期跑相同参数回测", "different start dates with the same parameters")}：</p>
        <div class="sim-results">
          <div class="sim-row">${rowHtml(S("最佳开始", "Best start"), sim.best)}</div>
          <div class="sim-row">${rowHtml(S("最差开始", "Worst start"), sim.worst)}</div>
          <div class="sim-row">${S("平均", "Average")}：<b>${formatPercent(sim.avg)}</b></div>
          <div class="sim-row muted">${S("当前设置", "Current setup")}：${formatPercent(summary.roi)}</div>
        </div>
      </div>`);
    }
    extraEl.innerHTML = parts.join("");
  }

  // ====== 随机起点稳健性模拟：回测后自动运行（无需按钮） ======
  function runSimulation() {
    let skipped = 0;
    const msgEl = els.resultMessageEl;
    try {
      if (!pState.series.length || !pState.lastResult) return;
      const prevMsg = msgEl ? msgEl.textContent : "";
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
      const identity =
        typeof panel.getIdentityParams === "function"
          ? panel.getIdentityParams()
          : { dividendTaxRate: 0.1, fxCostRate: 0.003 };
      const baseOpts = {
        rawSeries: pState.rawSeries,
        dividends: pState.dividends,
        dividendTaxRate: identity.dividendTaxRate,
      };
      const cur = pState.lastResult;
      // 抽样范围 = 用户设定的回测区间(起/止),不使用整段历史
      const rangeStart = cur.start;
      const rangeEnd = cur.end;
      const rangeSpan = (rangeEnd - rangeStart) / MS_PER_DAY;
      let spanDays = Math.min(Math.round(rangeSpan) - 60, 365 * 3);
      spanDays = Math.max(120, spanDays);
      const maxStart = rangeEnd.getTime() - spanDays * MS_PER_DAY;
      const minStart = rangeStart.getTime() + 30 * MS_PER_DAY;
      if (maxStart <= minStart) {
        pState.startSim = null;
        render();
        if (msgEl) msgEl.textContent = (IS_EN ? "Robustness simulation failed: no valid start dates" : "起点模拟失败：没有可用的模拟起点");
        if (typeof logError === "function") logError("起点模拟", (IS_EN ? "No valid start dates" : "没有可用的模拟起点"));
        return;
      }
      const N = 16;
      if (msgEl) msgEl.textContent = IS_EN ? "Running robustness simulation…" : "正在自动计算随机起点稳健性…";
      const runs = [];
      for (let k = 0; k < N; k++) {
        const t = minStart + (maxStart - minStart) * (k / (N - 1));
        const startYMD = fmtDateLocal(new Date(t));
        try {
          const r = runDCA(
            pState.series, cashPer, stepDays, startYMD, fmtDateLocal(cur.end), initialCash,
            feeRate, minFee, annualFee, buyDay, baseOpts
          );
          runs.push({ start: r.start, roi: r.roi, value: r.value });
        } catch (e) {
          skipped++;
        }
      }
      if (!runs.length) {
        pState.startSim = null;
        render();
        if (msgEl) msgEl.textContent = (IS_EN ? "Robustness simulation failed: no valid start dates" : "起点模拟失败：没有可用的模拟起点") + (skipped ? (IS_EN ? " (skipped " + skipped + ")" : "（" + skipped + " 个起点被跳过）") : "");
        if (typeof logError === "function") logError("起点模拟", (IS_EN ? "No valid start dates" : "没有可用的模拟起点") + (skipped ? (IS_EN ? " (skipped " + skipped + ")" : "（" + skipped + " 个被跳过）") : ""));
        return;
      }
      let best = runs[0], worst = runs[0], sum = 0;
      for (const r of runs) {
        if (r.roi > best.roi) best = r;
        if (r.roi < worst.roi) worst = r;
        sum += r.roi;
      }
      pState.startSim = { n: runs.length, best, worst, avg: sum / runs.length };
      if (typeof logSuccess === "function") logSuccess("起点模拟", runs.length + (IS_EN ? " starts - best " : " 个起点 - 最佳 ") + formatPercent(best.roi) + (IS_EN ? ", worst " : "，最差 ") + formatPercent(worst.roi) + (IS_EN ? ", avg " : "，平均 ") + formatPercent(sum / runs.length));
      render();
      if (msgEl) msgEl.textContent = prevMsg + (IS_EN ? " (auto-sim " + runs.length + " starts" + (skipped ? ", skipped " + skipped : "") + ")" : "（已自动模拟 " + runs.length + " 个起点" + (skipped ? "，跳过 " + skipped + " 次" : "") + "）");
    } catch (err) {
      if (msgEl) msgEl.textContent = (IS_EN ? "Simulation error: " : "起点模拟出错：") + ((err && err.message) || err);
      if (typeof logError === "function") logError("起点模拟", (IS_EN ? "Simulation error: " : "模拟出错：") + ((err && err.message) || err));
    }
  }
  panel.runSimulation = runSimulation;
  panel.extras = { render, runSimulation };
}
