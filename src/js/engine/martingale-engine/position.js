/**
 * ============================================================
 * 马丁格尔引擎 - 账户状态模块（position.js）
 * 职责：管理马丁格尔的保证金/份额/均价/预留等状态
 * ============================================================
 */

/**
 * 创建马丁格尔账户状态
 */
function createMartingalePosition(init) {
  const { initialAmount, reserved, addBase, addMult, maxAdds, leverage, feeOf } = init;
  const m = Math.min(10, Math.max(0.1, Number(addMult) || 1));
  // 账户资金池 = 初次下单 + 全部最大次数加仓预算 + 预留保证金
  let ladderBudget = initialAmount;
  for (let n = 1; n <= maxAdds; n++) {
    ladderBudget += addBase * Math.pow(m, n);
  }
  // 基准加仓间距(价差)：每个新周期都从这里重新开始，不被上一周期累积
  const baseGap = Math.min(50, Math.max(0.2, Number(init.dropPct) || 1)) / 100;
  return {
    equity: ladderBudget + reserved,           // 账户权益(本金 + 预留本息 + 已实现利润)
    reservedFund: reserved,                    // 预留保证金资金池(独立账户,只降爆仓风险,不买股;按 reservedRate 每日计息)
    reservedInterestTotal: 0,                  // 预留保证金累计理财收益
    realized: 0,
    invested: 0,                               // 当前持仓占用保证金
    units: 0,                                  // 当前持仓数量
    avgCost: 0,                                // 持仓均价
    lastBuyPrice: null,                        // 上次买入价(用于加仓间距)
    lastGap: baseGap,                          // 当前加仓间距(每档 × gapMult)
    baseGap,                                   // 周期基准加仓间距(新周期重置用)
    adds: 0,                                   // 当前周期已加仓次数
    cycleProfit: 0,                            // 当前周期已实现利润
    pendingProfit: 0,                          // 累计未复投利润
    cycleAddBoost: 0,                          // 当前周期复投加成
    totalInvested: 0,                          // 累计实际下单金额(含复投加成)
    principalInvested: 0,                      // 累计实际投入本金(不含复投利润)
    positionOpen: false,
    feesTotal: 0,
    peakMargin: 0,
    peakMarginPct: 0,
    dividendIncome: 0,
    dividendTaxPaid: 0,
    interestTotal: 0,
    initialAmount, reserved, leverage, feeOf, addBase, addMult, m, maxAdds, dropPct: init.dropPct, tpPct: init.tpPct,
    ladderBudget,                              // 固定投入基数(结果分母)
  };
}

/**
 * 重置一个交易周期的全部状态。
 *
 * 周期结束(止盈/清仓)后再开新仓时调用：加仓次数、周期盈亏、复投加成
 * 以及**加仓间距(价差)**都恢复基准值。价差必须重置，否则 lastGap 会
 * 跨周期持续 × gapMult 累积，导致后续周期的加仓档位越来越远。
 * 均价 / 份额 / 占用保证金由 openPosition 自行覆盖。
 */
function resetCycle(pos) {
  pos.adds = 0;
  pos.cycleProfit = 0;
  pos.cycleAddBoost = 0;
  pos.lastGap = pos.baseGap;
  pos.lastBuyPrice = null;
}

/**
 * 计算浮盈(给定当前价)
 */
function unrealizedAt(pos, price) {
  return pos.positionOpen && pos.units > 0 ? (price - pos.avgCost) * pos.units : 0;
}

/**
 * 爆仓价(马丁格尔)
 * 公式:持仓均价 − 账户权益 ÷ 持仓数量
 */
function liqPriceOf(pos) {
  return pos.positionOpen && pos.units > 0 ? pos.avgCost - pos.equity / pos.units : 0;
}

/**
 * 止盈价 —— 唯一计算公式，触发判断与成交价都必须走这里。
 *
 * 口径是「当前占用保证金的收益率」，与定投的 (市值−投入)/投入 一致：
 *   浮盈   = (P − 均价) × 份额
 *   份额   = 保证金 × 杠杆 ÷ 均价
 *   ⇒ 浮盈 ÷ 保证金 = (P ÷ 均价 − 1) × 杠杆
 * 令其等于 tpPct，得 P = 均价 × (1 + tpPct ÷ 杠杆)。
 *
 * 杠杆为 1 时退化成「价格涨 tpPct%」，与原实现完全一致；
 * 杠杆大于 1 时必须除以杠杆，否则设 1.5% 止盈实际会赚到 1.5%×杠杆。
 */
function takeProfitPrice(pos) {
  const lev = Math.max(1, Number(pos.leverage) || 1);
  return pos.avgCost * (1 + pos.tpPct / lev);
}

/**
 * 跟踪保证金峰值(用于"最大持仓保证金"指标)
 */
function trackMargin(pos) {
  if (pos.invested > pos.peakMargin) pos.peakMargin = pos.invested;
  const util = pos.equity > 0 ? (pos.invested / pos.equity) * 100 : 0;
  if (util > pos.peakMarginPct) pos.peakMarginPct = util;
}

Deps.register("MartingalePosition", { create: createMartingalePosition, resetCycle, unrealizedAt, liqPriceOf, takeProfitPrice, trackMargin });
