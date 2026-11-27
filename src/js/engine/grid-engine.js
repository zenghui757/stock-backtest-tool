/**
 * ============================================================
 * 网格回测引擎 - 调度器（grid-engine.js）
 * 原本 526 行的单文件被拆成 4 个职责单一的子模块：
 *   - position.js     账户状态
 *   - trades.js       买卖 + LIFO 配对
 *   - liquidation.js  爆仓检测
 *   - interest.js     借贷利息
 * 本文件只负责主循环和挂单价计算,代码量减少到 ~150 行
 * ============================================================
 */
const DEFAULT_MIN_QTY = 0.01;

/**
 * 计算挂单价(差价:固定等差 / 比例:滚动基准)
 */
function buildGridLines(params, basePrice, dataMin, dataMax) {
  const gridType = params.gridType === "pct" ? "pct" : "diff";
  const buyT = Math.max(0, Number(params.buyThreshold) || 0);
  const sellT = Math.max(0, Number(params.sellThreshold) || 0);
  const upper = Number(params.upperBound) || 0;
  const lower = Number(params.lowerBound) || 0;
  const buyLines = [];
  const sellLines = [];
  if (gridType === "pct") {
    const bp = basePrice * (1 - buyT / 100);
    const sp = basePrice * (1 + sellT / 100);
    if (bp > 0) buyLines.push(bp);
    if (sp > 0) sellLines.push(sp);
  } else {
    const LIMIT = 500;
    for (let k = 1; k <= LIMIT; k++) {
      const bp = basePrice - k * buyT;
      if (!(bp > 0)) break;
      if (lower > 0 && bp < lower * 0.9) break;
      if (lower <= 0 && bp < dataMin * 0.9) break;
      buyLines.push(bp);
    }
    for (let k = 1; k <= LIMIT; k++) {
      const sp = basePrice + k * sellT;
      if (upper > 0 && sp > upper * 1.1) break;
      if (upper <= 0 && sp > dataMax * 1.1) break;
      sellLines.push(sp);
    }
  }
  const lines = [];
  if (lower > 0) lines.push({ price: lower, color: "rgba(234, 179, 8, 0.55)" });
  for (const p of buyLines) lines.push({ price: p, color: "rgba(34, 197, 94, 0.5)" });
  lines.push({ price: basePrice, color: "rgba(239, 68, 68, 0.6)" });
  for (const p of sellLines) lines.push({ price: p, color: "rgba(59, 130, 246, 0.5)" });
  if (upper > 0) lines.push({ price: upper, color: "rgba(234, 179, 8, 0.55)" });
  lines.sort((a, b) => a.price - b.price);
  return { lines, buyLines, sellLines };
}

/**
 * 网格预览:挂单价 / 建仓金额 / 单笔金额 / 单笔利润 / 所需资金 / 预计买入次数
 * 返回 { gridType, basePrice, buyP, sellP, initCost, oneCost, profitPerGrid,
 *        minInvest, minInvest10, minInvest50, minInvest100, maxInvest, maxBuys,
 *        lines, buyLines, sellLines }
 */
function previewGrid(params, base, dataMin, dataMax) {
  const gridType = params.gridType === "pct" ? "pct" : "diff";
  const buyT = Math.max(0, Number(params.buyThreshold) || 0);
  const sellT = Math.max(0, Number(params.sellThreshold) || 0);
  const investTotal = Math.max(0, Number(params.investTotal) || 0);
  const reserved = Math.max(0, Number(params.reserved) || 0);
  const maxInvest = Math.max(0, investTotal - reserved);
  const tradeShares = Math.max(0, Number(params.tradeShares) || 0);
  const initialShares = Math.max(0, Number(params.initialShares) || 0);
  const leverage = Math.max(1, Number(params.leverage) || 1);
  const feeRate = Math.max(0, Number(params.feeRate) || 0);
  const minFee = Math.max(0, Number(params.minFee) || 0);
  const feeOf = (notional) => Math.max(minFee, notional * feeRate);
  const basePrice = Number(base) > 0 ? Number(base) : 0;
  const dMin = Number.isFinite(dataMin) ? dataMin : 0;
  const dMax = Number.isFinite(dataMax) ? dataMax : 0;

  let buyP = 0, sellP = 0;
  if (gridType === "pct") {
    buyP = basePrice * (1 - buyT / 100);
    sellP = basePrice * (1 + sellT / 100);
  } else {
    buyP = basePrice - buyT;
    sellP = basePrice + sellT;
  }

  const initCost = initialShares * basePrice + feeOf(initialShares * leverage * basePrice);
  const oneCost = tradeShares * basePrice + feeOf(tradeShares * leverage * basePrice);

  const buyFee = feeOf(Math.max(0, buyP) * tradeShares * leverage);
  const sellFee = feeOf(Math.max(0, sellP) * tradeShares * leverage);
  const profitPerGrid = Math.max(0, sellP - buyP) * tradeShares - buyFee - sellFee;

  const gl = buildGridLines(params, basePrice, dMin, dMax);

  const buyCost = (p) => p * tradeShares + feeOf(p * tradeShares * leverage);
  let minInvest = initCost;
  for (const p of gl.buyLines) minInvest += buyCost(p);
  const minN = (n) => {
    let s = initCost;
    for (const p of gl.buyLines.slice(0, n)) s += buyCost(p);
    return s;
  };
  const minInvest10 = minN(10);
  const minInvest50 = minN(50);
  const minInvest100 = minN(100);

  let maxBuys = 0;
  if (buyP > 0) {
    if (gridType === "diff" && gl.buyLines.length) {
      let cash = maxInvest - initCost;
      const nearest = gl.buyLines.slice().reverse();
      for (const p of nearest) {
        const c = buyCost(p);
        if (cash < c) break;
        cash -= c;
        maxBuys++;
      }
    } else {
      const per = buyCost(buyP);
      if (per > 0) maxBuys = Math.max(0, Math.floor((maxInvest - initCost) / per));
    }
  }

  return {
    gridType, basePrice, buyP, sellP,
    initCost, oneCost, profitPerGrid,
    minInvest, minInvest10, minInvest50, minInvest100,
    maxInvest, maxBuys,
    lines: gl.lines, buyLines: gl.buyLines, sellLines: gl.sellLines,
  };
}


/**
 * 主回测函数:调度 position / trades / liquidation / interest 四个子模块
 */
function runGrid(series, params) {
  if (!series.length) throw new Error("没有价格数据");
  let data = series;
  const endDate = params.endDate ? parseLocalYMD(String(params.endDate)) : null;
  if (endDate) data = data.filter((b) => b.date <= endDate);
  const startDate = params.startDate ? parseLocalYMD(String(params.startDate)) : null;
  if (startDate) data = data.filter((b) => b.date >= startDate);
  if (data.length < 2) throw new Error("区间内数据不足");

  // 从 Deps 拉取子模块(便于测试时 mock)
  const Position = Deps.get("GridPosition");
  const Trades = Deps.get("GridTrades");
  const Liquidation = Deps.get("GridLiquidation");
  const Interest = Deps.get("GridInterest");

  const investTotal = Math.max(0, Number(params.investTotal) || 0);
  if (!(investTotal > 0)) throw new Error("投入资金无效");
  const reserved = Math.max(0, Number(params.reserved) || 0);
  const maxInvest = Math.max(0, investTotal - reserved);
  // 预留保证金年化利率(默认 2%,放在快捷理财)；按回归年每日复利
  const reservedRate = Number.isFinite(Number(params.reservedRate))
    ? Math.max(0, Number(params.reservedRate))
    : 2;
  const reservedDailyRate = reservedRate > 0 && reserved > 0 ? reservedRate / 100 / DAYS_PER_YEAR : 0;

  const exitEnabled = !!params.exitEnabled;
  const exitRoi = Number(params.exitRoi) || 0;
  const exitHigh = Number(params.exitHigh) || 0;
  const exitLow = Number(params.exitLow) || 0;
  const basePrice = Number(params.basePrice) > 0
    ? Number(params.basePrice)
    : data[0].open > 0 ? data[0].open : data[0].close;
  const gridType = params.gridType === "pct" ? "pct" : "diff";
  const buyThreshold = Math.max(0, Number(params.buyThreshold) || 0);
  const sellThreshold = Math.max(0, Number(params.sellThreshold) || 0);
  if (!(buyThreshold > 0 || sellThreshold > 0)) throw new Error("买卖阈值需大于 0");
  const upperBound = Math.max(0, Number(params.upperBound) || 0);
  const lowerBound = Math.max(0, Number(params.lowerBound) || 0);
  if (upperBound > 0 && lowerBound > 0 && !(lowerBound < upperBound)) {
    throw new Error(TEXT.gridRangeInvalid);
  }
  const tradeShares = Math.max(0, Number(params.tradeShares) || 0);
  const minQty = Math.max(1e-9, Number(params.minQty) || DEFAULT_MIN_QTY);
  if (!(tradeShares >= minQty)) throw new Error(`单次交易份额需 ≥ ${minQty}`);
  const initialShares = Math.max(0, Number(params.initialShares) || 0);
  const leverage = Math.min(10, Math.max(1, Number(params.leverage) || 1));
  const feeRate = Math.max(0, Number(params.feeRate) || 0);
  const minFee = Math.max(0, Number(params.minFee) || 0);
  const feeOf = (notional) => Math.max(minFee, notional * feeRate);
  const borrowRate = Math.max(0, Number(params.borrowRate) || 0);
  const dailyRate = borrowRate > 0 && leverage > 1 ? borrowRate / 100 / DAYS_PER_YEAR : 0;

  // 分红累计
  const divs = Array.isArray(params.dividends) ? params.dividends : [];
  const divMap = divs.length
    ? new Map(divs.map((d) => [d.date.getTime(), Number(d.amount) || 0]))
    : null;
  const taxR = Math.min(1, Math.max(0, Number(params.dividendTaxRate) || 0));

  // 挂单价
  const dataMin = Math.min(...data.map((b) => b.low));
  const dataMax = Math.max(...data.map((b) => b.high));
  const gLines = buildGridLines(params, basePrice, dataMin, dataMax);
  if (!gLines.buyLines.length && !gLines.sellLines.length) throw new Error(TEXT.gridNoLines);
  if (basePrice > 0 && upperBound > 0 && basePrice > upperBound) throw new Error(TEXT.gridBaseOutside);
  if (lowerBound > 0 && basePrice < lowerBound) throw new Error(TEXT.gridBaseOutside);

  // 创建账户状态
  const pos = Position.create({ leverage, initialShares, basePrice, feeOf });
  pos.leverage = leverage;
  // 预留保证金：独立资金池,不参与买入(现金只放 maxInvest),只降低爆仓风险,按 reservedRate 计息
  pos.reservedFund = reserved;
  pos.reservedInterestTotal = 0;
  pos.reservedFloor = 0; // 现金已不含预留,买入无需再扣预留下限
  const oneNotional = tradeShares * leverage * basePrice;
  const oneFee = feeOf(oneNotional);
  const initCost = pos.initNotional / leverage + pos.initFee;
  if (initCost > maxInvest) throw new Error("投入资金不足以完成建仓");
  const oneCost = oneNotional / leverage + oneFee;
  if (initCost + oneCost > maxInvest) throw new Error(TEXT.gridMinInvestFailed((initCost + oneCost).toFixed(2)));
  // 现金 = 实际用于网格的资金(不含预留保证金)
  pos.cash = maxInvest - initCost;
  pos.feesTotal = pos.initFee;

  let buyCount = 0, sellCount = 0, skipCount = 0;
  let liquidated = false;
  let liqPrice = null, liqDate = null;
  let interestTotal = 0;
  const events = [];
  const dailyEquity = [];
  const fifo = Trades.batchCost && [];
  if (pos.units > 0) Trades.pushBuy(fifo, basePrice, pos.units);
  let anchor = basePrice;
  let bi = 0, si = 0;
  const dUnits = tradeShares * leverage;

  for (let i = 0; i < data.length; i++) {
    const bar = data[i];
    if (!bar || !isFinite(bar.close)) continue;
    if (liquidated) break;
    // 预留保证金计息：独立资金池按 reservedRate 每日复利(只增不减,不用于买入)
    // 放在循环最前,确保无论是否成交/是否越界,理财利息每天都计入
    if (reservedDailyRate > 0) {
      const ri = pos.reservedFund * reservedDailyRate;
      pos.reservedFund += ri;
      pos.reservedInterestTotal += ri;
    }
    const price = bar.close;
    const equityNow = Position.equityAt(pos, price);

    // 止盈止损
    if (exitEnabled) {
      const curRoi = investTotal > 0 ? equityNow / investTotal - 1 : 0;
      const hitPrice = (exitHigh > 0 && bar.high >= exitHigh) || (exitLow > 0 && bar.low <= exitLow);
      const hitRoi = exitRoi !== 0 && (exitRoi > 0 ? curRoi * 100 >= exitRoi : curRoi * 100 <= exitRoi);
      if (hitPrice || hitRoi) {
        if (pos.units > 0 && pos.avgCost > 0) {
          let costBasis = 0;
          for (const b of fifo) costBasis += b.units * b.price;
          const fee = feeOf(pos.units * price);
          const pnl = pos.units * price - fee - costBasis;
          pos.realized += pnl;
          pos.cash += costBasis / leverage + pnl;
          pos.feesTotal += fee;
          pos.remainingCost = 0;
          pos.invested = 0;
          pos.units = 0;
          events.push({ type: "exit", date: bar.date, price, amount: 0, qty: 0, pnl, fee, note: "止盈止损清仓", equity: pos.cash, invested: 0, free: pos.cash });
        }
        break;
      }
    }

    // 爆仓检测(委托给 liquidation 模块)
    const liqEvent = Liquidation.check({ pos, bar, equityNow, date: bar.date });
    if (liqEvent) {
      liqPrice = liqEvent.price;
      liqDate = liqEvent.date;
      liquidated = true;
      events.push({ type: "liq", date: bar.date, price: liqEvent.price, amount: 0, qty: 0, pnl: liqEvent.pnl, note: "爆仓", fee: 0, equity: 0, invested: 0, free: 0 });
      dailyEquity.push({ date: bar.date, equity: 0, cash: 0, units: 0, base: investTotal });
      break;
    }

    // 上下界外
    const outOfBounds = (upperBound > 0 && bar.high > upperBound) || (lowerBound > 0 && bar.low < lowerBound);
    if (outOfBounds) {
      dailyEquity.push({ date: bar.date, equity: equityNow, cash: pos.cash, units: pos.units, base: investTotal });
      if (divMap && pos.units > 0) {
        const amt = divMap.get(bar.date.getTime());
        if (amt) {
          pos.dividendIncome = (pos.dividendIncome || 0) + pos.units * amt;
          pos.dividendTaxPaid = (pos.dividendTaxPaid || 0) + pos.units * amt * taxR;
        }
      }
      continue;
    }

    // 买卖信号
    if (gridType === "diff") {
      while (si < gLines.sellLines.length && bar.high >= gLines.sellLines[si]) {
        const r = Trades.doSell({ pos, price: gLines.sellLines[si], dUnits, leverage, fifo, events, date: bar.date, equityNow });
        if (r.executed) sellCount++; if (r.skipped) skipCount++;
        si++;
      }
      while (bi < gLines.buyLines.length && bar.low <= gLines.buyLines[bi]) {
        const r = Trades.doBuy({ pos, price: gLines.buyLines[bi], dUnits, leverage, events, date: bar.date, equityNow });
        if (r.executed) { buyCount++; Trades.pushBuy(fifo, gLines.buyLines[bi], dUnits); }
        if (r.skipped) skipCount++;
        bi++;
      }
    } else {
      while (bar.high >= anchor * (1 + sellThreshold / 100)) {
        anchor = anchor * (1 + sellThreshold / 100);
        const r = Trades.doSell({ pos, price: anchor, dUnits, leverage, fifo, events, date: bar.date, equityNow });
        if (r.executed) sellCount++; if (r.skipped) skipCount++;
      }
      while (bar.low <= anchor * (1 - buyThreshold / 100)) {
        anchor = anchor * (1 - buyThreshold / 100);
        const r = Trades.doBuy({ pos, price: anchor, dUnits, leverage, events, date: bar.date, equityNow });
        if (r.executed) { buyCount++; Trades.pushBuy(fifo, anchor, dUnits); }
        if (r.skipped) skipCount++;
      }
    }

    // 借贷利息(委托给 interest 模块)
    const interest = Interest.chargeDailyInterest({ pos, bar, dailyRate, events, date: bar.date });
    interestTotal += interest;

    dailyEquity.push({ date: bar.date, equity: equityNow, cash: pos.cash, units: pos.units, base: investTotal });
    if (divMap && pos.units > 0) {
      const amt = divMap.get(bar.date.getTime());
      if (amt) {
        pos.dividendIncome = (pos.dividendIncome || 0) + pos.units * amt;
        pos.dividendTaxPaid = (pos.dividendTaxPaid || 0) + pos.units * amt * taxR;
      }
    }
  }

  // 期末估值
  const lastPrice = data.at(-1).close;
  const unrealized = liquidated ? 0 : pos.units * lastPrice - pos.remainingCost;
  // 策略期末权益(不含预留保证金本息)
  const tradingEquityEnd = liquidated ? 0 : pos.cash + pos.invested + unrealized;
  // 账户总权益 = 策略权益 + 预留保证金本息(预留计入权益,降低爆仓风险)
  const equityEnd = liquidated ? 0 : tradingEquityEnd + pos.reservedFund;
  // 策略收益率 = 策略权益 ÷ 实际投入(maxInvest,不含预留) − 1
  // 预留保证金只降爆仓风险、不买股,其理财收益单独列示(不计入策略收益率分母)
  const profit = tradingEquityEnd - maxInvest;
  const roi = maxInvest > 0 ? tradingEquityEnd / maxInvest - 1 : 0;
  // 账户总收益率 = 账户总盈亏 ÷ 投入资金(含预留)
  const totalRoiAll = investTotal > 0 ? (equityEnd - investTotal) / investTotal : 0;
  return {
    gridType, basePrice, anchor, buyThreshold, sellThreshold,
    gridLines: gLines.lines,
    investTotal, reserved, maxInvest, leverage,
    feesTotal: pos.feesTotal,
    exited: events.some((e) => e.type === "exit"),
    buyCount, sellCount, skipCount,
    realizedProfit: pos.realized,
    unrealized, equityEnd, tradingEquityEnd, profit, roi, totalRoiAll,
    reservedFundEnd: pos.reservedFund,
    reservedInterestTotal: pos.reservedInterestTotal,
    reservedRate,
    liquidated, liqPrice, liqDate,
    unitsEnd: liquidated ? 0 : pos.units,
    avgCostEnd: liquidated ? 0 : pos.avgCost,
    cashEnd: liquidated ? 0 : pos.cash,
    investedEnd: liquidated ? 0 : pos.invested,
    freeMargin: liquidated ? 0 : Math.max(0, pos.cash + unrealized - pos.invested),
    events, dailyEquity,
    start: data[0].date, end: data[data.length - 1].date,
    dividendIncome: pos.dividendIncome || 0,
    dividendTaxPaid: pos.dividendTaxPaid || 0,
    interestTotal,
  };
}
