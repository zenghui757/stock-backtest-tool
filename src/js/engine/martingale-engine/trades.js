/**
 * ============================================================
 * 马丁格尔引擎 - 交易模块（trades.js）
 * 职责：开仓/加仓/止盈的具体逻辑
 * ============================================================
 */

/**
 * 开仓:从 available 资金中扣除 amount,加杠杆后买入 amount × leverage ÷ price 份
 *
 * @param {object} pos - 账户状态
 * @param {object} ctx - { price, amount, date, cycleAddBoost }
 * @returns {object|null} 事件对象或 null(余额不足)
 */
function openPosition(pos, ctx) {
  const { price, amount, date, cycleAddBoost = 0 } = ctx;
  if (amount <= 0 || price <= 0) return null;
  // 可用资金 = 账户权益 − 预留保证金本息(预留只降爆仓风险,不用于买股)
  let amt = Math.max(0, Math.min(amount, pos.equity - pos.reservedFund));
  if (amt <= 0) return null;
  const notional = amt * pos.leverage;
  const fee = pos.feeOf(notional);
  pos.equity -= fee;
  pos.feesTotal += fee;
  pos.units = notional / price;
  pos.invested = amt;
  pos.avgCost = price;
  // 新周期：加仓次数/周期盈亏/复投加成/加仓间距(价差)全部回到基准值
  resetCycle(pos);
  pos.lastBuyPrice = price;
  pos.cycleAddBoost = cycleAddBoost;
  pos.positionOpen = true;
  pos.totalInvested += amt;
  pos.principalInvested += amt;
  return {
    type: "open",
    date, price, amount: amt, pnl: 0, fee,
    note: "开仓",
    units: pos.units, invested: pos.invested,
    free: Math.max(0, pos.equity - pos.invested),
    reserved: pos.reservedFund,
    reservedPct: pos.equity > 0 ? (pos.reservedFund / pos.equity) * 100 : 0,
  };
}

/**
 * 加仓:金额 = addBase × addMult^n + cycleAddBoost
 *
 * @param {object} pos - 账户状态
 * @param {object} ctx - { price, date }
 * @returns {object|null} 事件对象或 null(无可用保证金/超最大次数)
 */
function addPosition(pos, ctx) {
  const { price, date } = ctx;
  if (!pos.positionOpen || pos.units <= 0) return null;
  const liqP = pos.avgCost - pos.equity / pos.units;
  // 触发的加仓价格 = lastBuyPrice × (1 - lastGap)
  const addPrice = pos.lastBuyPrice * (1 - pos.lastGap);
  if (addPrice <= 0 || price > addPrice) return null;
  const n = pos.adds + 1;
  if (n > pos.maxAdds) return null;
  const amount = pos.addBase * Math.pow(pos.m, n) + pos.cycleAddBoost;
  if (amount <= 0) return null;
  // 可用加仓资金 = 账户权益 − 持仓保证金 − 预留保证金本息(预留不用于加仓)
  const available = pos.equity - pos.invested - pos.reservedFund;
  if (amount > available) return null;
  const notional = amount * pos.leverage;
  const fee = pos.feeOf(notional);
  pos.equity -= fee;
  pos.feesTotal += fee;
  const addUnits = notional / addPrice;
  pos.units += addUnits;
  pos.invested += amount;
  pos.avgCost = (pos.avgCost * (pos.units - addUnits) + addPrice * addUnits) / pos.units;
  pos.lastBuyPrice = addPrice;
  pos.lastGap = pos.lastGap * pos.gapMult; // gapMult 是 init 字段
  pos.adds = n;
  pos.totalInvested += amount;
  // 本金部分 = 下单金额 − 复投加成(套利利润不计入投入)
  pos.principalInvested += amount - (pos.cycleAddBoost || 0);
  // 复投加成在实际成交时才从待复投利润池扣减；
  // 未成交(未触发加仓或资金不足)的额度留在池中,后续周期继续复投
  if (pos.cycleAddBoost > 0) {
    pos.pendingProfit = Math.max(0, pos.pendingProfit - pos.cycleAddBoost);
  }
  return {
    type: "add",
    date, price: addPrice, amount, pnl: 0, fee,
    note: `第${n}次加仓`,
    units: pos.units, invested: pos.invested,
    free: Math.max(0, pos.equity - pos.invested),
    reserved: pos.reservedFund,
    reservedPct: pos.equity > 0 ? (pos.reservedFund / pos.equity) * 100 : 0,
  };
}

/**
 * 止盈平仓
 *
 * @returns {object|null} 事件对象
 */
function closeOnTP(pos, ctx) {
  const { date, price } = ctx;
  if (!pos.positionOpen || pos.units <= 0) return null;
  // 成交价由调用方传入（与触发判断共用同一个止盈价，避免两处公式不同步）
  const tp = price > 0 ? price : Deps.get("MartingalePosition").takeProfitPrice(pos);
  const fee = pos.feeOf(tp * pos.units);
  const pnl = (tp - pos.avgCost) * pos.units - fee;
  pos.realized += pnl;
  pos.equity += pnl;
  pos.feesTotal += fee;
  pos.pendingProfit += pnl;
  const ev = {
    type: "tp",
    date, price: tp, amount: 0, pnl, fee,
    note: "止盈",
    units: 0, invested: 0,
    free: Math.max(0, pos.equity),
    reserved: pos.reservedFund,
    reservedPct: pos.equity > 0 ? (pos.reservedFund / pos.equity) * 100 : 0,
  };
  pos.invested = 0;
  pos.units = 0;
  pos.positionOpen = false;
  return ev;
}

/**
 * 爆仓平仓(账户归零)
 */
function closeOnLiquidation(pos, ctx) {
  const { date, price } = ctx;
  pos.realized += -pos.equity;
  pos.equity = 0;
  pos.invested = 0;
  pos.units = 0;
  pos.positionOpen = false;
  return {
    type: "liq",
    date, price, amount: 0, pnl: -pos.equity,
    note: "爆仓", units: 0, invested: 0, free: 0,
    reserved: pos.reservedFund, reservedPct: 0,
  };
}

/**
 * 截止日期平仓(强制平仓)
 */
function closeOnEnd(pos, ctx) {
  const { date, price } = ctx;
  if (!pos.positionOpen || pos.units <= 0) return null;
  const fee = pos.feeOf(price * pos.units);
  const pnl = (price - pos.avgCost) * pos.units - fee;
  pos.realized += pnl;
  pos.equity += pnl;
  pos.feesTotal += fee;
  pos.pendingProfit += pnl;
  const ev = {
    type: "close",
    date, price, amount: 0, pnl, fee,
    note: "截止平仓", units: 0, invested: 0,
    free: Math.max(0, pos.equity),
    reserved: pos.reservedFund,
    reservedPct: pos.equity > 0 ? (pos.reservedFund / pos.equity) * 100 : 0,
  };
  pos.invested = 0;
  pos.units = 0;
  pos.positionOpen = false;
  return ev;
}

Deps.register("MartingaleTrades", { openPosition, addPosition, closeOnTP, closeOnLiquidation, closeOnEnd });
