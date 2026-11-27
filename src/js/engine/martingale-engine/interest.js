/**
 * ============================================================
 * 马丁格尔引擎 - 借贷利息模块（interest.js）
 * 职责：按日计提借贷利息(持仓期间)
 * ============================================================
 */

/**
 * 借款本金 = 名义持仓价值 − 占用保证金
 */
function borrowedPrincipal(pos, price) {
  if (!pos.positionOpen || pos.units <= 0 || pos.leverage <= 1) return 0;
  return pos.units * price - pos.invested;
}

/**
 * 计提当日利息
 */
function chargeDailyInterest(pos, ctx) {
  const { date, price, dailyRate } = ctx;
  if (dailyRate <= 0) return null;
  const borrowed = borrowedPrincipal(pos, price);
  if (borrowed <= 0) return null;
  const interest = borrowed * dailyRate;
  pos.equity -= interest;
  pos.interestTotal += interest;
  return {
    type: "interest",
    date, price, amount: borrowed, pnl: -interest, fee: interest,
    note: "借贷利息",
    units: pos.units, invested: pos.invested,
    free: Math.max(0, pos.equity - pos.invested),
    reserved: pos.reservedFund,
    reservedPct: pos.equity > 0 ? (pos.reservedFund / pos.equity) * 100 : 0,
  };
}

Deps.register("MartingaleInterest", { borrowedPrincipal, chargeDailyInterest });
