/**
 * ============================================================
 * 马丁格尔回测引擎 - 调度器（martingale-engine.js）
 * 原本 395 行的单文件被拆成 3 个职责子模块：
 *   - position.js  账户状态
 *   - trades.js    开仓/加仓/止盈/爆仓/截止平仓
 *   - interest.js  借贷利息
 * 本文件只负责主循环 + 调度,代码量减少到 ~150 行
 * ============================================================
 */
function runMartingale(series, params) {
  if (!series.length) throw new Error("没有价格数据");

  // 从 Deps 拉取子模块(便于测试时 mock)
  const Position = Deps.get("MartingalePosition");
  const Trades = Deps.get("MartingaleTrades");
  const Interest = Deps.get("MartingaleInterest");

  const drop = Math.min(50, Math.max(0.2, Number(params.dropPct) || 1)) / 100;
  const tp = Math.min(1000, Math.max(0.2, Number(params.tpPct) || 1.5)) / 100;
  const initialAmount = Math.max(0, Number(params.initialAmount) || 0);
  const addBase = Math.max(0, Number(params.addBase) || 0);
  const m = Math.min(10, Math.max(0.1, Number(params.addMult) || 1));
  const x = Math.min(10, Math.max(0.1, Number(params.gapMult) || 1));
  const maxAdds = Math.max(0, Math.min(100, Math.round(Number(params.maxAdds) ?? 8)));
  // 复投阈值 = 最小投资份额(加仓基数) × 挂单数量(最大加仓次数) × 标的数量(单标的=1)
  const reinvestThreshold = Math.max(0, addBase) * Math.max(1, maxAdds) * 1;
  const leverage = Math.min(10, Math.max(1, Number(params.leverage) || 1));
  const reserved = Math.max(0, Number(params.reserved) || 0);
  // 预留保证金年化利率(默认 2%,放在快捷理财)；按回归年每日复利
  const reservedRate = Number.isFinite(Number(params.reservedRate))
    ? Math.max(0, Number(params.reservedRate))
    : 2;
  const reservedDailyRate = reservedRate > 0 && reserved > 0 ? reservedRate / 100 / DAYS_PER_YEAR : 0;
  const reinvest = !!params.reinvest;
  const feeRate = Math.max(0, Number(params.feeRate) || 0);
  const minFee = Math.max(0, Number(params.minFee) || 0);
  const feeOf = (notional) => Math.max(minFee, notional * feeRate);
  const borrowRate = Math.max(0, Number(params.borrowRate) || 0);
  const dailyRate = borrowRate > 0 && leverage > 1 ? borrowRate / 100 / DAYS_PER_YEAR : 0;
  const exitEnabled = !!params.exitEnabled;
  const exitRoi = Number(params.exitRoi) || 0;
  const exitHigh = Number(params.exitHigh) || 0;
  const exitLow = Number(params.exitLow) || 0;

  let seriesFiltered = series;
  // 与 grid-engine 一致:支持按 startDate 截取起点(随机起点模拟依赖此逻辑)
  const startDate = params.startDate ? parseLocalYMD(String(params.startDate)) : null;
  if (startDate) seriesFiltered = seriesFiltered.filter((b) => b.date >= startDate);
  const endDate = params.endDate ? parseLocalYMD(String(params.endDate)) : null;
  if (endDate) seriesFiltered = seriesFiltered.filter((b) => b.date <= endDate);
  if (seriesFiltered.length < 2) throw new Error("区间内数据不足");

  const divs = Array.isArray(params.dividends) ? params.dividends : [];
  const divMap = divs.length ? new Map(divs.map((d) => [d.date.getTime(), Number(d.amount) || 0])) : null;
  const taxR = Math.min(1, Math.max(0, Number(params.dividendTaxRate) || 0));

  // 创建账户
  const pos = Position.create({
    initialAmount, reserved, addBase, addMult: m, maxAdds, leverage, feeOf,
    dropPct: params.dropPct, tpPct: params.tpPct,
  });
  pos.gapMult = x;
  pos.tpPct = tp;

  let liquidated = false;
  let liqPrice = null, liqDate = null;
  const events = [];
  const dailyEquity = [];

  for (let i = 0; i < seriesFiltered.length; i++) {
    const bar = seriesFiltered[i];
    if (liquidated) break;
    const floatPnl = Position.unrealizedAt(pos, bar.close);
    const curEquity = pos.equity + floatPnl;
    const baseFunds = pos.ladderBudget + pos.reserved;
    // 止盈止损阈值按显示的总体收益率口径:
    // 总体收益率(策略) = (当前权益 − 预留保证金本息) ÷ 预设总投入 − 1
    // 预留保证金推低爆仓线,亏损吃掉本金后继续下探可跌破 -100%(如 -200%)
    const curRoi = pos.ladderBudget > 0 ? (curEquity - pos.reservedFund) / pos.ladderBudget - 1 : 0;

    // 整体止盈止损
    if (exitEnabled && pos.positionOpen) {
      const hitPrice = (exitHigh > 0 && bar.high >= exitHigh) || (exitLow > 0 && bar.low <= exitLow);
      const hitRoi = exitRoi !== 0 && (exitRoi > 0 ? curRoi * 100 >= exitRoi : curRoi * 100 <= exitRoi);
      if (hitPrice || hitRoi) {
        const ev = {
          type: "exit", date: bar.date, price: bar.close, amount: 0,
          pnl: (bar.close - pos.avgCost) * pos.units,
          note: "止盈止损清仓", units: 0, invested: 0,
          free: Math.max(0, pos.equity),
          reserved, reservedPct: pos.equity > 0 ? (pos.reservedFund / pos.equity) * 100 : 0,
        };
        pos.realized += ev.pnl;
        pos.equity += ev.pnl;
        events.push(ev);
        pos.positionOpen = false;
        pos.units = 0;
        pos.invested = 0;
        // 补一条清仓后的权益快照,让收益曲线与最终收益率一致
        dailyEquity.push({ date: bar.date, equity: pos.equity, invested: 0, units: 0, base: pos.ladderBudget, committed: pos.ladderBudget + pos.reserved, reservedFund: pos.reservedFund, principal: pos.principalInvested, initial: pos.initialAmount });
        break;
      }
    }

    // 预留保证金计息：独立资金池放在快捷理财,按 reservedRate 每日复利。
    // 与是否持仓无关(无论有没有建仓,理财利息每天照常计入),也不计入策略收益率分母。
    if (reservedDailyRate > 0) {
      const ri = pos.reservedFund * reservedDailyRate;
      pos.reservedFund += ri;
      pos.reservedInterestTotal += ri;
      pos.equity += ri;
    }

    if (!pos.positionOpen) {
      // 开新周期
      if (initialAmount > 0 && bar.open > 0) {
        let cycleAddBoost = 0;
        // 只"预约"复投额度,不在开仓时扣减 pendingProfit：
        // 若本周期加仓次数不足 maxAdds,未投出的部分留在池中供后续周期继续复投
        // (实际扣减发生在 addPosition 成交时)
        if (reinvest && pos.pendingProfit > reinvestThreshold) {
          cycleAddBoost = maxAdds > 0 ? reinvestThreshold / maxAdds : 0;
        }
        pos.cycleAddBoost = cycleAddBoost;
        const ev = Trades.openPosition(pos, { price: bar.open, amount: initialAmount, date: bar.date, cycleAddBoost });
        if (ev) {
          events.push(ev);
          Position.trackMargin(pos);
          dailyEquity.push({ date: bar.date, equity: pos.equity, invested: pos.invested, units: pos.units, base: pos.ladderBudget, committed: pos.ladderBudget + pos.reserved, reservedFund: pos.reservedFund, principal: pos.principalInvested, initial: pos.initialAmount });
        }
      }
      continue;
    }

    // 持仓中:爆仓检查
    const liqP = Position.liqPriceOf(pos);
    if (liqP > 0 && bar.low <= liqP) {
      liqPrice = liqP;
      liqDate = bar.date;
      events.push(Trades.closeOnLiquidation(pos, { date: bar.date, price: liqP }));
      liquidated = true;
      // 爆仓账户归零:补一条 0 权益快照,让收益曲线收尾到 -100%
      dailyEquity.push({ date: bar.date, equity: 0, invested: 0, units: 0, base: pos.ladderBudget, committed: pos.ladderBudget + pos.reserved, reservedFund: pos.reservedFund, principal: pos.principalInvested, initial: pos.initialAmount });
      break;
    }

    // 加仓
    const addEv = Trades.addPosition(pos, { price: bar.low, date: bar.date });
    if (addEv) {
      events.push(addEv);
      Position.trackMargin(pos);
    }

    // 止盈：当日最高价触及止盈价即按止盈价成交。
    // 止盈价统一由 Position.takeProfitPrice 给出（按占用保证金的收益率，已含杠杆换算）
    const tpPrice = Position.takeProfitPrice(pos);
    const tpEv = bar.high >= tpPrice ? Trades.closeOnTP(pos, { date: bar.date, price: tpPrice }) : null;
    if (tpEv) events.push(tpEv);

    // 借贷利息
    const intEv = Interest.chargeDailyInterest(pos, { date: bar.date, price: bar.close, dailyRate });
    if (intEv) events.push(intEv);

    // 每日快照
    const floatNow = Position.unrealizedAt(pos, bar.close);
    dailyEquity.push({
      date: bar.date,
      equity: pos.equity + floatNow,
      invested: pos.invested, units: pos.units, base: pos.ladderBudget,
      committed: pos.ladderBudget + pos.reserved, reservedFund: pos.reservedFund, principal: pos.principalInvested, initial: pos.initialAmount,
    });
    if (divMap && pos.units > 0) {
      const amt = divMap.get(bar.date.getTime());
      if (amt) {
        pos.dividendIncome += pos.units * amt;
        pos.dividendTaxPaid += pos.units * amt * taxR;
      }
    }
  }

  // 期末处理
  let unrealized = 0;
  if (pos.positionOpen && pos.units > 0 && seriesFiltered.length) {
    const last = seriesFiltered.at(-1);
    if (endDate) {
      const ev = Trades.closeOnEnd(pos, { date: last.date, price: last.close });
      if (ev) events.push(ev);
    } else {
      unrealized = (last.close - pos.avgCost) * pos.units;
      pos.equity += unrealized;
    }
  }

  const baseFunds = pos.ladderBudget + pos.reserved;
  const profit = pos.equity - baseFunds;   // 账户总盈亏(含预留保证金理财收益)
  // 策略总体收益率 = (期末权益 − 预留保证金本息) ÷ 预设总投入(自有初始投入,不含预留) − 1
  // 预留保证金只降爆仓风险、不买股,其理财收益单独列示,不计入策略收益率分母
  const roi = pos.ladderBudget > 0 ? (pos.equity - pos.reservedFund) / pos.ladderBudget - 1 : 0;
  // 账户总收益率 = 账户总盈亏 ÷ (预设总投入 + 预留保证金),反映全部初始资金的综合回报
  const totalRoiAll = baseFunds > 0 ? (pos.equity - baseFunds) / baseFunds : 0;
  const tradingEquityEnd = pos.equity - pos.reservedFund;
  const trades = events.filter((e) => e.type === "open" || e.type === "add").length;
  return {
    events, liquidated, exited: events.some((e) => e.type === "exit"),
    liqPrice, liqDate,
    equityEnd: pos.equity, unrealized,
    unitsEnd: pos.positionOpen ? pos.units : 0,
    marginInUse: pos.positionOpen ? pos.invested : 0,
    freeMargin: Math.max(0, pos.equity - (pos.positionOpen ? pos.invested : 0)),
    reservedPct: pos.equity > 0 ? (pos.reservedFund / pos.equity) * 100 : 0,
    maxMargin: pos.peakMargin, maxMarginPct: pos.peakMarginPct,
    profit, roi, totalRoi: roi,
    // 收益率分母：自有初始投入(建仓 + 全部加仓预算)，固定不变
    // 不含预留保证金、也不含套利/复投利润 —— 利润永远不会被算进本金
    baseInvested: pos.ladderBudget,
    principalInvested: pos.principalInvested,
    tradingEquityEnd,
    totalRoiAll,
    reservedFundEnd: pos.reservedFund,
    reservedInterestTotal: pos.reservedInterestTotal,
    reservedRate,
    trades, adds: events.filter((e) => e.type === "add").length,
    cycles: events.filter((e) => e.type === "tp").length,
    totalInvested: pos.totalInvested, leverage, reserved,
    start: seriesFiltered[0].date, end: seriesFiltered[seriesFiltered.length - 1].date,
    feesTotal: pos.feesTotal, dailyEquity,
    dividendIncome: pos.dividendIncome, dividendTaxPaid: pos.dividendTaxPaid,
    interestTotal: pos.interestTotal,
  };
}
