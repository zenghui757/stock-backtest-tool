/**
 * ============================================================
 * 网格引擎 - 账户状态模块（position.js）
 * 职责：管理账户的资金、份额、均价等内部状态
 * 不包含任何交易逻辑(买入/卖出/爆仓)，仅为纯数据容器
 * ============================================================
 */

/**
 * 创建网格账户状态对象
 * @param {object} init - 初始参数 { leverage, initialShares, basePrice, feeOf }
 * @returns {object} 账户状态
 */
function createGridPosition(init) {
  const { leverage, initialShares, basePrice, feeOf } = init;
  const initNotional = initialShares * leverage * basePrice;
  const initFee = feeOf(initNotional);

  return {
    // 名义份额(撬动后)与名义成本
    units: initialShares * leverage,
    avgCost: initialShares * leverage > 0 ? initNotional / (initialShares * leverage) : 0,
    remainingCost: initNotional,           // LIFO 配对后的剩余持仓名义成本

    // 资金
    cash: 0,                                // 现金(待回测时根据投入资金初始化)
    invested: initNotional / leverage,      // 当前占用保证金 = 剩余名义成本 ÷ 杠杆
    realized: 0,                            // 已实现盈亏

    // 初始成本(用于结果输出)
    initNotional,
    initFee,
    feeOf,                                  // 手续费计算函数引用
  };
}

/**
 * 计算当前账户权益(市值口径)
 * equity = 现金 + 预留保证金本息 + 占用保证金 + 持仓浮盈
 *        = cash + reservedFund + remainingCost/杠杆 + units × price − remainingCost
 * 预留保证金计入权益,因此照常为持仓提供抗爆仓缓冲(但 reservedFund 不用于买入)
 */
function equityAt(pos, price) {
  return pos.cash + (pos.reservedFund || 0) + pos.remainingCost / pos.leverage + pos.units * price - pos.remainingCost;
}

/**
 * 占用保证金(冗余便捷访问)
 */
function investedAt(pos) {
  return pos.remainingCost / pos.leverage;
}

Deps.register("GridPosition", { create: createGridPosition, equityAt, investedAt });
