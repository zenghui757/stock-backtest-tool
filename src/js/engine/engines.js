/**
 * ============================================================
 * 回测引擎（engines.js）
 * runDCA：定期定额回测（建仓 + 周期定投 + 期末估值）。
 * 支持手续费、年度管理/托管费（期末按持仓积分扣减）、
 * 每月固定定投日（dayOfMonth，0 = 按天数间隔）。
 * ============================================================
 */
function runDCA(
  series,
  cashPer = 100,
  stepDays = 7,
  start = null,
  end = null,
  initialAmount = 0,
  feeRate = 0,
  minFee = 0,
  annualFeeRate = 0,
  dayOfMonth = 0,
  options = {}
) {
  if (!series.length) throw new Error("没有价格数据");
  const shouldSkipWeekend = false; // 数据源已按交易日返回，无需周末归一
  const baseSeries = shouldSkipWeekend ? normalizeWeekendSeries(series) : series;
  const sDateRaw = start ? parseLocalYMD(start) : series[0].date;
  const eDateRaw = end ? parseLocalYMD(end) : series.at(-1).date;
  const sDate = shouldSkipWeekend ? shiftWeekendToMonday(sDateRaw) : sDateRaw;
  const eDate = shouldSkipWeekend ? shiftWeekendToFriday(eDateRaw) : eDateRaw;

  // 过滤到区间内的数据（含端点）
  const data = baseSeries.filter((d) => {
    if (d.date < sDate || d.date > eDate) return false;
    if (shouldSkipWeekend && isWeekend(d.date)) return false;
    return true;
  });
  if (data.length < 2) throw new Error("区间内数据不足");

  const feeR = Math.max(0, Number(feeRate) || 0);
  const feeMin = Math.max(0, Number(minFee) || 0);
  const feeOf = (amount) => Math.max(feeMin, amount * feeR);
  const unitsOf = (amount, price) => (amount - feeOf(amount)) / price;
  const annualFee = Math.max(0, Number(annualFeeRate) || 0); // 管理费+托管费（年化小数）
  const dom = Math.max(0, Math.min(28, Math.round(Number(dayOfMonth) || 0)));
  // 下一期定投日：每月固定日 或 按天数间隔
  const nextContributionDate = (from) => {
    if (dom > 0) {
      return new Date(from.getFullYear(), from.getMonth() + 1, dom);
    }
    const d = new Date(from);
    d.setDate(d.getDate() + Number(stepDays));
    return d;
  };

  let units = 0,
    cost = 0,
    buys = 0,
    sumFees = 0;
  let lastBuyPrice = null;
  const entries = [];
  let i = 0;
  const initial = Math.max(0, Number(initialAmount) || 0);
  // 建仓：以区间首日收盘价一次性买入
  if (initial > 0) {
    const first = data[0];
    const firstPrice = first.close;
    if (!(firstPrice > 0)) throw new Error("首日价格无效，无法建仓");
    const fee = feeOf(initial);
    const buyUnits = unitsOf(initial, firstPrice);
    units += buyUnits;
    cost += initial;
    sumFees += fee;
    buys++;
    lastBuyPrice = firstPrice;
    const positionValue = units * firstPrice;
    entries.push({
      date: first.date,
      amount: initial,
      price: firstPrice,
      unitsBought: buyUnits,
      cumulativeUnits: units,
      positionValue,
      cumulativeInvested: cost,
      profit: positionValue - cost,
      roi: cost > 0 ? (positionValue - cost) / cost : 0,
      fee,
      isInitial: true,
    });
    let nextDate = nextContributionDate(first.date);
    if (shouldSkipWeekend) nextDate = shiftWeekendToMonday(nextDate);
    i = 1;
    while (i < data.length && data[i].date < nextDate) i++;
  }
  // 周期定投：从建仓日（或首日）起，按定投规则买入一次
  while (i < data.length) {
    const p = data[i].close;
    if (p > 0) {
      const fee = feeOf(cashPer);
      const buyUnits = unitsOf(cashPer, p);
      const invested = cost + cashPer;
      const nextUnits = units + buyUnits;
      const positionValue = nextUnits * p;
      entries.push({
        date: data[i].date,
        amount: cashPer,
        price: p,
        unitsBought: buyUnits,
        cumulativeUnits: nextUnits,
        positionValue,
        cumulativeInvested: invested,
        profit: positionValue - invested,
        roi: invested > 0 ? (positionValue - invested) / invested : 0,
        fee,
      });
      units = nextUnits;
      cost = invested;
      sumFees += fee;
      buys++;
      lastBuyPrice = p;
    }
    // 向后找第一个日期 >= 下一期定投日的索引
    let nextDate = nextContributionDate(data[i].date);
    if (shouldSkipWeekend) nextDate = shiftWeekendToMonday(nextDate);
    let j = i + 1;
    while (j < data.length && data[j].date < nextDate) j++;
    i = j;
    if (i === 0) break;
  }

  // 期末估值与指标
  const lastPrice = data.at(-1).close;
  let value = units * lastPrice;

  // ====== 分红拆分（未复投口径）：不复权价买入 + 分红现金 ======
  // rawSeries：不复权序列；dividends：每股分红 [{date, amount}]
  let noReinvestValue = null;
  let dividendGross = 0;
  let dividendNet = 0;
  const raw = options && options.rawSeries;
  const divs = (options && options.dividends) || [];
  const taxRate = Math.max(0, Math.min(1, Number((options && options.dividendTaxRate) || 0)));
  if (raw && raw.length && entries.length) {
    const rawByDate = new Map();
    for (const r of raw) rawByDate.set(r.date.getTime(), r);
    const buyRecords = [];
    let unitsR = 0;
    for (const e of entries) {
      let r = rawByDate.get(e.date.getTime());
      let t = e.date.getTime();
      while (!r && t >= raw[0].date.getTime()) {
        t -= MS_PER_DAY;
        r = rawByDate.get(t);
      }
      if (!r || !(r.close > 0)) continue;
      const fee = Math.max(feeMin, e.amount * feeR);
      const buyUnits = (e.amount - fee) / r.close;
      unitsR += buyUnits;
      buyRecords.push({ t: e.date.getTime(), u: buyUnits });
    }
    // 分红现金：除息日按已买入份额累计（税前口径，税差由面板单独展示）
    const firstT = data[0].date.getTime();
    const lastT = data.at(-1).date.getTime();
    for (const d of divs) {
      const dt = d.date.getTime();
      if (dt < firstT || dt > lastT) continue;
      let held = 0;
      for (const b of buyRecords) if (b.t <= dt) held += b.u;
      dividendGross += held * d.amount;
      dividendNet += held * d.amount * (1 - taxRate);
    }
    const endRaw = rawByDate.get(lastT);
    const endPrice = endRaw ? endRaw.close : raw.at(-1).close;
    noReinvestValue = unitsR * endPrice + dividendGross;
  }

  // 年度管理/托管费：按持仓市值随时间的积分扣减（日费率 = 年费率 ÷ 365）
  let feeCost = 0;
  if (annualFee > 0 && entries.length) {
    const dailyFee = annualFee / 365;
    let integral = 0;
    let prevDate = entries[0].date;
    let prevValue = entries[0].positionValue;
    for (let k = 1; k < entries.length; k++) {
      const days = (entries[k].date - prevDate) / MS_PER_DAY;
      integral += prevValue * days;
      prevDate = entries[k].date;
      prevValue = entries[k].positionValue;
    }
    const daysLast = (data.at(-1).date - prevDate) / MS_PER_DAY;
    integral += prevValue * daysLast;
    feeCost = integral * dailyFee;
    value = Math.max(0, value - feeCost);
  }

  const profit = value - cost;
  const roi = cost > 0 ? profit / cost : 0;

  // CAGR：按区间首末收盘价的年化复合增长率
  const firstClose = data[0].close;
  const days = (data.at(-1).date - data[0].date) / (1000 * 3600 * 24);
  const years = Math.max(days / 365, 1 / 365);
  const cagr = Math.pow(lastPrice / firstClose, 1 / years) - 1;

  return {
    buys,
    units,
    cost,
    value,
    profit,
    roi,
    cagr,
    sumFees,
    feeCost,
    start: data[0].date,
    end: data.at(-1).date,
    initialAmount: initial,
    periodicAmount: cashPer,
    stepDays: Number(stepDays),
    dayOfMonth: dom,
    entries,
    // 分红拆分相关
    hasRaw: !!raw,
    dividendCount: divs.filter((d) => d.date >= data[0].date && d.date <= data.at(-1).date).length,
    dividendGross,
    dividendNet,
    noReinvestValue,
  };
}

