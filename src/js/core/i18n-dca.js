/**
 * ============================================================
 * 定投 i18n 文案（i18n-dca.js）
 * 仅定投面板(DCA)专用,不含其他模块的键
 * ============================================================
 */
(function () {
  const zh = {
    dcaFeeRate: "手续费率",
    dcaFeeRateNote: "每笔买入按比例扣除的手续费(0 表示无手续费)",
    dcaMinFee: "单次最低手续费",
    dcaMinFeeNote: "单笔手续费的下限(低于该值按该值收取)",
    dcaNoteFees: "累计手续费 = Σ 各笔买入手续费(费率 × 金额,单次最低下限)",
    dcaInflation: "年通胀率",
    dcaInflationNote: "用于计算实际收益率(默认 2%)",
    dcaMgmtFee: "基金管理费",
    dcaMgmtFeeNote: "按持仓市值每日计提(QQQ ≈ 0.20%/年)",
    dcaCustodyFee: "托管费",
    dcaCustodyFeeNote: "与基金管理费一并按年计提(默认 0.05%)",
    dcaRiskFree: "无风险利率",
    dcaRiskFreeNote: "用于夏普比率计算(默认 2%)",
    dcaBuyDay: "每月定投日",
    dcaBuyDayNote: "0 = 按期距天数定投;1-28 = 每月固定日(如 1 号 / 15 号)",
  };
  const en = {
    dcaFeeRate: "Fee Rate", dcaFeeRateNote: "Percentage fee deducted from each purchase (0 = no fee)",
    dcaMinFee: "Min Fee per Transaction", dcaMinFeeNote: "Lower bound of the per-transaction fee",
    dcaNoteFees: "Total fees = sum of purchase fees (rate x amount, with per-trade minimum)",
    dcaInflation: "Annual Inflation", ddaInflationNote: "Used for the real return (default 2%)",
    dcaMgmtFee: "Fund Management Fee", dcaMgmtFeeNote: "Accrued daily on position value (QQQ ≈ 0.20%/yr)",
    dcaCustodyFee: "Custody Fee", dcaCustodyFeeNote: "Accrued yearly with the management fee (default 0.05%)",
    dcaRiskFree: "Risk-Free Rate", dcaRiskFreeNote: "Used for the Sharpe ratio (default 2%)",
    dcaBuyDay: "Monthly Buy Day", dcaBuyDayNote: "0 = by day interval; 1-28 = fixed day of month",
  };
  Object.assign(I18N_HTML.zh, zh);
  Object.assign(I18N_HTML.en, en);
})();
