/**
 * ============================================================
 * 网格引擎 - 交易模块（trades.js）
 * 职责：买入/卖出的具体逻辑,LIFO 配对成本计算
 * 不包含爆仓/利息/分红(那些在专门模块里)
 * ============================================================
 */

/**
 * 创建 LIFO 批次队列(后买先卖)
 */
function createFifoQueue() {
  return [];
}

/**
 * 买入:占用保证金 = 名义金额 ÷ 杠杆 + 手续费
 * 现金不足则跳过(返回 skipped=true)
 *
 * @param {object} ctx - { pos, price, dUnits, leverage, events, date, equityNow, skippedMsg }
 * @returns {object} { executed: bool, skipped: bool, pnl, fee }
 */
function doGridBuy(ctx) {
  const { pos, price, dUnits, leverage, events, date, equityNow, skippedMsg } = ctx;
  const notional = dUnits * price;
  const fee = pos.feeOf(notional);
  const need = notional / leverage + fee;
  // 可用现金 = 现金 − 预留保证金下限：预留部分"不参与买入"
  const availableCash = pos.cash - (pos.reservedFloor || 0);
  if (need > availableCash) {
    events.push({
      type: "buy",
      date,
      price,
      amount: 0, qty: 0, pnl: 0, fee: 0,
      note: skippedMsg || "现金不足,跳过买入",
      skipped: true,
      equity: equityNow,
      invested: pos.remainingCost / leverage,
      free: Math.max(0, equityNow - pos.remainingCost / leverage),
    });
    return { executed: false, skipped: true, pnl: 0, fee: 0 };
  }
  pos.cash -= need;
  pos.avgCost = pos.units + dUnits > 0
    ? (pos.avgCost * pos.units + notional) / (pos.units + dUnits)
    : price;
  pos.units += dUnits;
  pos.remainingCost += notional;
  pos.invested = pos.remainingCost / leverage;
  events.push({
    type: "buy",
    date,
    price,
    amount: notional,
    qty: dUnits,
    pnl: 0,
    fee,
    note: "",
    equity: pos.cash + pos.remainingCost / leverage + pos.units * price - pos.remainingCost,
    invested: pos.invested,
    free: Math.max(0, pos.cash + pos.remainingCost / leverage + pos.units * price - pos.remainingCost - pos.invested),
  });
  return { executed: true, skipped: false, pnl: 0, fee };
}

/**
 * 卖出:LIFO 配对成本,回收 = 配对成本 ÷ 杠杆 + 套利利润
 * 持仓不足则跳过
 *
 * @param {object} ctx - { pos, price, dUnits, leverage, fifo, events, date, equityNow, skippedMsg }
 * @returns {object} { executed, skipped, pnl, fee }
 */
function doGridSell(ctx) {
  const { pos, price, dUnits, leverage, fifo, events, date, equityNow, skippedMsg } = ctx;
  if (pos.units < dUnits - 1e-12) {
    events.push({
      type: "sell",
      date,
      price,
      amount: 0, qty: 0, pnl: 0, fee: 0,
      note: skippedMsg || "仓位不足,跳过卖出",
      skipped: true,
      equity: equityNow,
      invested: pos.remainingCost / leverage,
      free: Math.max(0, equityNow - pos.remainingCost / leverage),
    });
    return { executed: false, skipped: true, pnl: 0, fee: 0 };
  }
  const notional = dUnits * price;
  const fee = pos.feeOf(notional);
  const costBasis = batchCost(fifo, dUnits);
  const pnl = notional - fee - costBasis;
  pos.realized += pnl;
  pos.cash += costBasis / leverage + pnl;
  pos.remainingCost -= costBasis;
  pos.units -= dUnits;
  pos.invested = pos.remainingCost / leverage;
  events.push({
    type: "sell",
    date,
    price,
    amount: notional,
    qty: dUnits,
    pnl,
    fee,
    note: "",
    equity: pos.cash + pos.remainingCost / leverage + pos.units * price - pos.remainingCost,
    invested: pos.invested,
    free: Math.max(0, pos.cash + pos.remainingCost / leverage + pos.units * price - pos.remainingCost - pos.invested),
  });
  return { executed: true, skipped: false, pnl, fee };
}

/**
 * LIFO 配对:从最新买入批次开始扣减,返回配对成本
 */
function batchCost(fifo, shares) {
  let cost = 0;
  let remaining = shares;
  while (remaining > 1e-12 && fifo.length) {
    const b = fifo[fifo.length - 1];
    const take = Math.min(b.units, remaining);
    cost += take * b.price;
    b.units -= take;
    remaining -= take;
    if (b.units <= 1e-12) fifo.pop();
  }
  return cost;
}

/**
 * 追加买入批次(配对队列)
 */
function pushBuy(fifo, price, units) {
  fifo.push({ price, units });
}

Deps.register("GridTrades", { doBuy: doGridBuy, doSell: doGridSell, batchCost, pushBuy });
