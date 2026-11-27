/**
 * ============================================================
 * 网格引擎 - 借贷利息模块（interest.js）
 * 职责：按日计提借贷利息
 * 公式:借款本金 = 名义持仓价值 − 占用保证金 = units × price − invested
 *     日利息 = 借款本金 × 年化利率 ÷ 365
 * ============================================================
 */

/**
 * 计算当前借款本金
 * @returns {number} 借款本金,未持仓或非杠杆模式返回 0
 */
function borrowedPrincipal(pos, price) {
  if (pos.leverage <= 1 || pos.units <= 0) return 0;
  return pos.units * price - pos.invested;
}

/**
 * 计提当日利息,写入 events + 减少 cash + 累计到 interestTotal
 *
 * @param {object} ctx - { pos, bar, dailyRate, events, date }
 * @returns {number} 本次计提的利息金额(0 表示未计提)
 */
function chargeDailyInterest(ctx) {
  const { pos, bar, dailyRate, events, date } = ctx;
  if (dailyRate <= 0 || pos.units <= 0) return 0;
  const borrowed = pos.units * bar.close - pos.invested;
  if (borrowed <= 0) return 0;
  const interest = borrowed * dailyRate;
  pos.cash -= interest;
  events.push({
    type: "interest",
    date,
    price: bar.close,
    amount: borrowed,
    qty: 0,
    pnl: -interest,
    fee: interest,
    note: "借贷利息",
    equity: pos.cash + pos.remainingCost / pos.leverage + pos.units * bar.close - pos.remainingCost,
    invested: pos.invested,
    free: Math.max(0, pos.cash + pos.remainingCost / pos.leverage + pos.units * bar.close - pos.remainingCost - pos.invested),
  });
  return interest;
}

Deps.register("GridInterest", { borrowedPrincipal, chargeDailyInterest });
