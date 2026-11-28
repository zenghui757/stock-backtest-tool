/**
 * ============================================================
 * 马丁格尔 i18n 文案（i18n-martingale.js）
 * 仅马丁格尔面板专用,不含其他模块的键
 * ============================================================
 */
(function () {
  const zh = {
    martingaleKicker: "马丁格尔回测",
    martingaleTitle: "马丁格尔策略回测",
    martingaleOverview: "马丁格尔策略回测 内容概览",
    martingaleNote: "跌则加仓摊低成本,反弹达标止盈",
    mgDrop: "加仓触发跌幅", mgDropNote: "相对上次开仓价跌幅触发加仓(0.2-50%)",
    mgTp: "周期止盈目标(TP)", mgTpNote: "当前占用保证金的收益率达标即平仓(含杠杆换算:3倍杠杆设8%即价格涨2.67%;0.2-1000%)",
    mgInitial: "建仓金额", mgInitialNote: "周期开始时的建仓金额,默认以开始日开盘价开仓",
    mgAddBase: "加仓金额", mgAddBaseNote: "第 n 次加仓金额 = 加仓金额 × 加仓倍数^n",
    mgAddMult: "加仓倍数", mgAddMultNote: "加仓金额按倍数递增(0.1-10)",
    mgGapMult: "加仓间距倍数", mgGapMultNote: "下一次加仓间距 = 上次间距 × 倍数(0.1-10)",
    mgReserved: "预留保证金", mgReservedNote: "开启杠杆时视为额外保证金,可降低强平风险",
    mgReservedRate: "预留保证金利率", mgReservedRateNote: "预留保证金放在快捷理财的年化利率(默认 2%/年,按日复利),其收益单独列示,不计入策略收益率",
    mgFeeRateNote: "每笔开仓/加仓/平仓按成交金额扣除的手续费比例",
    mgReinvest: "利润复投", mgReinvestNote: "仅当单周期利润大于最小加仓金额时启用",
    mgLeverage: "杠杆", mgLeverageNote: "杠杆倍数 1-10,开仓/加仓按杠杆放大仓位",
    mgMaxAdds: "最大加仓次数", mgMaxAddsNote: "单周期最多加仓次数(0-100)",
    mgRun: "开始回测", mgMinFunds: "预设总投入",
    mgMinFundsNote: "按当前参数计算:建仓金额 + 各次补仓金额(含倍数递增)之和",
    rangeCardTitle: "历史区间", dateCardTitle: "日期选择",
    feeCardTitle: "费率与预留保证金", paramCardTitle: "参数设置",
    paramCardNote: "马丁格尔核心参数:加仓触发、止盈、建仓与加仓金额等",
  };
  const en = {
    martingaleKicker: "Martingale Backtest", martingaleTitle: "Martingale Strategy Backtest",
    martingaleOverview: "Martingale Strategy Backtest overview",
    martingaleNote: "Buy dips to lower cost, take profit on rebound",
    mgDrop: "Add Trigger Drop", mgDropNote: "Add when price drops this much from last buy (0.2-50%)",
    mgTp: "Take Profit (TP)", mgTpNote: "Close the cycle when floating P/L on margin reaches this % (leverage included: 8% at 3x means price +2.67%; 0.2-1000%)",
    mgInitial: "Opening Amount", mgInitialNote: "Opening amount at cycle start; opened at start day's open price",
    mgAddBase: "Add Amount", mgAddBaseNote: "n-th add amount = add amount x multiplier^n",
    mgAddMult: "Add Multiplier", mgAddMultNote: "Add amounts grow by this multiplier (0.1-10)",
    mgGapMult: "Add Interval Multiplier", mgGapMultNote: "Next add interval = previous interval x multiplier (0.1-10)",
    mgReserved: "Reserved Margin", mgReservedNote: "Counts as extra margin when leverage is on",
    mgReservedRate: "Reserved Rate", mgReservedRateNote: "Annual rate for the reserved margin parked in a money-market fund (default 2%/yr, compounded daily); its interest is shown separately and not counted in the strategy ROI",
    mgFeeRateNote: "Percentage fee deducted from each open/add/close trade",
    mgReinvest: "Reinvest Profits", mgReinvestNote: "Enabled when cycle profit exceeds the minimum add amount",
    mgLeverage: "Leverage", mgLeverageNote: "Leverage 1-10; positions are sized with leverage",
    mgMaxAdds: "Max Adds", mgMaxAddsNote: "Max adds per cycle (0-100)",
    mgRun: "Run Backtest", mgMinFunds: "Preset Total Investment",
    mgMinFundsNote: "Computed from current params: opening amount + all add amounts (with multipliers)",
    rangeCardTitle: "History Range", dateCardTitle: "Date Selection",
    feeCardTitle: "Fees & Reserved Margin", paramCardTitle: "Parameters",
    paramCardNote: "Core martingale params: add trigger, take-profit, opening & add amounts",
  };
  Object.assign(I18N_HTML.zh, zh);
  Object.assign(I18N_HTML.en, en);
})();
