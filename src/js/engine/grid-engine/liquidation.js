/**
 * ============================================================
 * 网格引擎 - 爆仓检测模块（liquidation.js）
 * 职责：检查账户是否被强平,触发后归零并停止后续交易
 * ============================================================
 */

/**
 * 计算当前爆仓价
 * 公式:爆仓价 = 持仓均价 − 账户权益 ÷ 持仓份额
 * 仅在杠杆 > 1 且有持仓时有意义
 */
function calcLiqPrice(pos, equity) {
  if (pos.leverage <= 1 || pos.units <= 0) return null;
  return pos.avgCost - equity / pos.units;
}

/**
 * 检测当日是否触及爆仓(用于事件循环)
 *
 * @param {object} ctx - { pos, bar, equityNow, date }
 * @returns {object|null} 爆仓事件或 null(未爆仓)
 */
function checkLiquidation(ctx) {
  const { pos, bar, equityNow, date } = ctx;
  if (pos.leverage <= 1 || pos.units <= 0) return null;
  const lp = calcLiqPrice(pos, equityNow);
  if (lp > 0 && bar.low <= lp) {
    return {
      hit: true,
      price: lp,
      date,
      pnl: -equityNow,
      equity: 0,
      cash: 0,
      units: 0,
      invested: 0,
      free: 0,
    };
  }
  return null;
}

Deps.register("GridLiquidation", { calcPrice: calcLiqPrice, check: checkLiquidation });
