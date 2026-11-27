/**
 * ============================================================
 * 定投回测：结果字段与风险/基准渲染（dca-summary.js）
 * 由 dca-backtest.js 的 computeRiskMetrics / renderBacktestSummary 抽离，
 * 将单文件行数控制在 500 以内。所有 [data-field] 选择器与结果渲染逻辑
 * 集中于此，dca-backtest.js 仅保留行情拉取与回测调度。
 * 依赖全局：maxDrawdownOf / longestLossDays / recoveryDays /
 * xirrFromCashflows / riskStats / formatPercent / readNumberValue /
 * fmtDateLocal / MS_PER_DAY / DAYS_PER_YEAR（见 utils.js / config.js）。
 * ============================================================
 */

// 结果字段（简洁卡片与详细表格共用，全部 [data-field] 元素同步更新）
function dcaBuildSummaryFields(panel) {
  return {
    roiPct: panel.scope.querySelectorAll('[data-field="roiPct"]'),
    profitValue: panel.scope.querySelectorAll('[data-field="profitValue"]'),
    cost: panel.scope.querySelectorAll('[data-field="cost"]'),
    value: panel.scope.querySelectorAll('[data-field="value"]'),
    cagr: panel.scope.querySelectorAll('[data-field="cagr"]'),
    buys: panel.scope.querySelectorAll('[data-field="buys"]'),
    units: panel.scope.querySelectorAll('[data-field="units"]'),
    initial: panel.scope.querySelectorAll('[data-field="initial"]'),
    fees: panel.scope.querySelectorAll('[data-field="fees"]'),
    maxDrawdown: panel.scope.querySelectorAll('[data-field="maxDrawdown"]'),
    xirr: panel.scope.querySelectorAll('[data-field="xirr"]'),
    lumpRoi: panel.scope.querySelectorAll('[data-field="lumpRoi"]'),
    cashRoi: panel.scope.querySelectorAll('[data-field="cashRoi"]'),
    realRoi: panel.scope.querySelectorAll('[data-field="realRoi"]'),
    lossDays: panel.scope.querySelectorAll('[data-field="lossDays"]'),
    recoverDays: panel.scope.querySelectorAll('[data-field="recoverDays"]'),
    vol: panel.scope.querySelectorAll('[data-field="vol"]'),
    sharpe: panel.scope.querySelectorAll('[data-field="sharpe"]'),
    sortino: panel.scope.querySelectorAll('[data-field="sortino"]'),
    annualFeeCost: panel.scope.querySelectorAll('[data-field="annualFeeCost"]'),
    realValue: panel.scope.querySelectorAll('[data-field="realValue"]'),
    heroCost: panel.scope.querySelectorAll('[data-field="heroCost"]'),
    heroValue: panel.scope.querySelectorAll('[data-field="heroValue"]'),
    heroProfit: panel.scope.querySelectorAll('[data-field="heroProfit"]'),
    heroXirr: panel.scope.querySelectorAll('[data-field="heroXirr"]'),
    heroDd: panel.scope.querySelectorAll('[data-field="heroDd"]'),
    heroBest: panel.scope.querySelectorAll('[data-field="heroBest"]'),
    heroWorst: panel.scope.querySelectorAll('[data-field="heroWorst"]'),
    heroRecover: panel.scope.querySelectorAll('[data-field="heroRecover"]'),
    divIncome: panel.scope.querySelectorAll('[data-field="divIncome"]'),
    divReinvestGain: panel.scope.querySelectorAll('[data-field="divReinvestGain"]'),
    divCash: panel.scope.querySelectorAll('[data-field="divCash"]'),
    capGain: panel.scope.querySelectorAll('[data-field="capGain"]'),
    feeImpact: panel.scope.querySelectorAll('[data-field="feeImpact"]'),
    mgmtImpact: panel.scope.querySelectorAll('[data-field="mgmtImpact"]'),
    taxImpact: panel.scope.querySelectorAll('[data-field="taxImpact"]'),
    fxImpact: panel.scope.querySelectorAll('[data-field="fxImpact"]'),
  };
}

function dcaSetFieldText(fields, key, text, classes = [], addCls) {
  (fields[key] || []).forEach((el) => {
    el.textContent = text;
    el.classList.remove(...classes);
    if (addCls) el.classList.add(addCls);
  });
}

function dcaClearSummaryFields(fields) {
  const classes = ["positive", "negative", "summary-negative", "summary-accent"];
  Object.values(fields).forEach((elsList) => {
    elsList.forEach((el) => {
      el.textContent = "—";
      el.classList.remove(...classes);
    });
  });
}

// ====== 风险与基准指标（最大回撤 / XIRR / 一次性买入 / 现金 / 通胀） ======
function dcaComputeRiskMetrics(panel) {
  const pState = panel.pState;
  const els = panel.els;
  const summary = pState.lastResult;
  const result = {
    maxDrawdown: "—", xirr: "—", lumpRoi: "—", cashRoi: "—", realRoi: "—",
    lossDays: "—", recoverDays: "—", vol: "—", sharpe: "—", sortino: "—",
    annualFeeCost: "—", realValue: "—",
    heroBest: "—", heroWorst: "—",
  };
  if (!summary || !summary.entries || !summary.entries.length || !pState.series.length) {
    return result;
  }
  // 最大回撤（持仓市值曲线）
  const dd = maxDrawdownOf(
    summary.entries.map((e) => ({ date: e.date, value: e.positionValue }))
  );
  if (dd.dd > 0) {
    const range = `${fmtDateLocal(dd.ddStart)} ~ ${fmtDateLocal(dd.ddEnd)}`;
    result.maxDrawdown = `${formatPercent(-dd.dd)}（${range}）`;
  } else {
    result.maxDrawdown = "0.00%（无回撤）";
  }
  // 最大连续亏损 + 回本时间
  result.lossDays = `${longestLossDays(summary.entries)} 天`;
  const rec = recoveryDays(summary.entries);
  result.recoverDays = rec === null ? "未恢复" : `${rec} 天`;
  // XIRR：每笔投入为负、期末资产为正
  const cf = [];
  const cd = [];
  for (const e of summary.entries) {
    cf.push(-e.amount);
    cd.push(e.date);
  }
  cf.push(summary.value);
  cd.push(pState.series.at(-1).date);
  const xirr = xirrFromCashflows(cf, cd);
  if (xirr !== null) result.xirr = formatPercent(xirr);
  // 一次性买入（首笔买入价）与现金基准
  const first = summary.entries[0];
  const endPrice = pState.series.at(-1).close;
  if (first && first.price > 0 && summary.cost > 0) {
    const lumpValue = (summary.cost / first.price) * endPrice;
    result.lumpRoi = formatPercent(lumpValue / summary.cost - 1);
  }
  result.cashRoi = "0.00%";
  // 实际收益率（扣通胀）与实际购买力
  const inflation = Math.max(0, readNumberValue(els.inflationInput)) / 100;
  if (xirr !== null && inflation > 0) {
    result.realRoi = formatPercent((1 + xirr) / (1 + inflation) - 1);
    const years = Math.max(
      (pState.series.at(-1).date - pState.series[0].date) / (MS_PER_DAY * DAYS_PER_YEAR),
      1 / 365
    );
    result.realValue = panel.fmt(summary.value / Math.pow(1 + inflation, years));
  }
  // 波动率 / 夏普 / Sortino（基于期间收益率）
  const daysPerPeriod = Math.max(1, (summary.end - summary.start) / MS_PER_DAY / Math.max(1, summary.entries.length - 1));
  const periodsPerYear = 365 / daysPerPeriod;
  const stats = riskStats(summary.entries, periodsPerYear);
  if (stats.vol != null) {
    result.vol = formatPercent(stats.vol);
    const rf = Math.max(0, readNumberValue(els.riskFreeInput)) / 100;
    // 夏普 = (年化收益 − 无风险利率) ÷ 年化波动率；原实现漏掉 ÷vol，只给出超额收益
    if (xirr !== null && stats.vol > 0) result.sharpe = ((xirr - rf) / stats.vol).toFixed(2);
    // 索提诺 = (年化收益 − 无风险利率) ÷ 年化下行标准差；原实现漏掉 ÷downSd
    if (xirr !== null && stats.downSd > 0) result.sortino = ((xirr - rf) / stats.downSd).toFixed(2);
  }
  // 年度管理/托管费（期末扣减额）
  if (Number.isFinite(summary.feeCost) && summary.feeCost > 0) {
    result.annualFeeCost = panel.fmt(summary.feeCost);
  }
  // 最佳 / 最差年份（按自然年分组，计算年初→年末市值增长率）
  const byYear = new Map();
  for (const e of summary.entries) {
    const y = e.date.getFullYear();
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(e);
  }
  let best = null;
  let worst = null;
  let prevYearEnd = null; // 上一年末市值，作为本年"年初基数"（持仓延续）
  for (const [y, list] of [...byYear.entries()].sort((a, b) => a[0] - b[0])) {
    if (list.length < 2) continue;
    const firstYear = list[0];
    const lastYear = list.at(-1);
    // 年初基数：非首年 = 上一年末市值（已含往年全部持仓，正确衡量跨年收益）；
    // 首年没有上一年，基数取首笔建仓后的市值（从建仓日算起），避免 base<=0 把首年整个跳过
    const base = prevYearEnd != null ? prevYearEnd : firstYear.positionValue;
    if (base <= 0) continue;
    const yr = lastYear.positionValue / base - 1;
    if (best === null || yr > best.yr) best = { y, yr };
    if (worst === null || yr < worst.yr) worst = { y, yr };
    prevYearEnd = lastYear.positionValue;
  }
  if (best) result.heroBest = `${best.y} ${formatPercent(best.yr)}`;
  if (worst) result.heroWorst = `${worst.y} ${formatPercent(worst.yr)}`;
  return result;
}

// ====== 结果渲染（简洁卡片 + 详细表格 + 总结卡） ======
function dcaRenderBacktestSummary(panel, fields, setFieldText, clearSummaryFields) {
  const pState = panel.pState;
  const els = panel.els;
  const summary = pState.lastResult;
  if (!summary) {
    clearSummaryFields();
    return;
  }
  const { roi, profit, cost, value, cagr, buys, units, initialAmount, sumFees } = summary;
  setFieldText("roiPct", formatPercent(roi), ["summary-negative", "summary-accent"], roi >= 0 ? "summary-accent" : "summary-negative");
  setFieldText("profitValue", panel.fmt(profit), ["summary-negative", "summary-accent"], profit > 0 ? "summary-accent" : profit < 0 ? "summary-negative" : "");
  setFieldText("cost", panel.fmt(cost), ["positive", "negative"]);
  setFieldText("value", panel.fmt(value), ["positive", "negative"]);
  setFieldText("initial", panel.fmt(initialAmount), ["positive", "negative"]);
  setFieldText("fees", panel.fmt(sumFees || 0), ["positive", "negative"]);
  const risk = dcaComputeRiskMetrics(panel);
  setFieldText("maxDrawdown", risk.maxDrawdown, []);
  setFieldText("xirr", risk.xirr, [], risk.xirr !== "—" && risk.xirr.startsWith("+") ? "positive" : "");
  setFieldText("lumpRoi", risk.lumpRoi, []);
  setFieldText("cashRoi", risk.cashRoi, []);
  setFieldText("realRoi", risk.realRoi, []);
  setFieldText("lossDays", risk.lossDays, []);
  setFieldText("recoverDays", risk.recoverDays, []);
  setFieldText("vol", risk.vol, []);
  setFieldText("sharpe", risk.sharpe, []);
  setFieldText("sortino", risk.sortino, []);
  setFieldText("annualFeeCost", risk.annualFeeCost, []);
  setFieldText("realValue", risk.realValue, []);
  // 分红与收益拆解（引擎多口径拆分）
  const s = summary.splits || {};
  const fmtSigned = (v) => (v === null || v === undefined ? "—" : `${v >= 0 ? "+" : ""}${panel.fmt(v)}`);
  const pctOf = (v, base) => (v === null || v === undefined || !base ? "" : `（${(v / base * 100).toFixed(1)}%）`);
  setFieldText("divIncome", summary.hasRaw && s.divGross != null ? `${fmtSigned(s.divGross)}${pctOf(s.divGross, cost)}` : "—");
  setFieldText("divReinvestGain", summary.hasRaw ? fmtSigned(s.divReinvestGain) : "—");
  setFieldText("divCash", summary.hasRaw && s.divGross != null ? fmtSigned(s.divGross) : "—");
  setFieldText("capGain", summary.hasRaw ? fmtSigned(s.capitalGain) : "—");
  setFieldText("feeImpact", fmtSigned(s.feeImpact));
  setFieldText("mgmtImpact", fmtSigned(s.mgmtImpact));
  setFieldText("taxImpact", summary.hasRaw ? fmtSigned(s.taxImpact) : "—");
  setFieldText("fxImpact", fmtSigned(s.fxImpact));
  // 总结卡（结果顶部）
  if (els.resultHero) {
    const setHero = (key, text, cls) => {
      const heroEls = panel.scope.querySelectorAll(`[data-field="${key}"]`);
      heroEls.forEach((el) => {
        if (el.closest(".result-hero")) {
          el.textContent = text;
          el.classList.remove("positive", "negative", "summary-accent", "summary-negative");
          if (cls) el.classList.add(cls);
        }
      });
    };
    setHero("heroCost", panel.fmt(cost));
    setHero("heroValue", panel.fmt(value), value >= cost ? "positive" : "negative");
    setHero("heroProfit", panel.fmt(profit), profit >= 0 ? "positive" : "negative");
    setHero("heroXirr", risk.xirr, risk.xirr !== "—" && risk.xirr.startsWith("+") ? "positive" : "");
    setHero("heroDd", risk.maxDrawdown.split("（")[0], "negative");
    setHero("heroBest", risk.heroBest);
    setHero("heroWorst", risk.heroWorst, "negative");
    setHero("heroRecover", risk.recoverDays, "negative");
    els.resultHero.hidden = false;
  }
  setFieldText("cagr", formatPercent(cagr), ["positive", "negative"], isFinite(cagr) ? (cagr > 0 ? "positive" : cagr < 0 ? "negative" : "") : "");
  setFieldText("buys", Number.isFinite(buys) ? String(buys) : "—", ["positive", "negative"]);
  setFieldText("units", Number.isFinite(units) ? units.toFixed(4) : "—", ["positive", "negative"]);
}
