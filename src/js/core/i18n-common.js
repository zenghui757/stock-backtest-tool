/**
 * ============================================================
 * 通用 i18n 文案（i18n-common.js）
 * 从 i18n-html.js 拆出:所有面板都会用到的文案
 * 通过 Object.assign 合并到 I18N_HTML 全局字典
 * ============================================================
 */
(function () {
  const zh = {
    brand: "股票回测工具",
    navBacktest: "定投回测",
    navMartingale: "马丁格尔",
    navGrid: "网格回测",
    navCalc: "复利计算器",
    topbarKicker: "标的回测",
    topbarTitle: "定投回测计算器",
    contentOverview: "定投回测计算器 内容概览",
    topbarBadge: "最新行情已同步",
    compareLabel: "对比",
    symbolTitle: "标的选择",
    symbolNote: "美股 / A股 / 基金 / 虚拟货币通用,自动获取日线走势",
    dataSource: "数据源",
    assetUs: "美股", assetCn: "A股/ETF", assetFund: "基金", assetCrypto: "虚拟货币",
    rangeLabel: "历史区间", range5y: "近5年", range3y: "近3年", range1y: "近1年",
    metric1y: "1年年化收益率", metric3y: "3年年化收益率", metric5y: "5年年化收益率",
    quoteLatest: "最新价",
    quoteReady: "准备就绪(选择标的后将自动拉取数据)。",
    fieldStart: "开始日期", fieldEnd: "结束日期",
    identityLabel: "投资身份", identityCn: "中国投资者", identityUs: "美国投资者",
    identityNote: "中国投资者按股息税 10% + 换汇成本 0.3% 估算;美国投资者按股息税 15%",
      klineShowPoints: "显示交易点",
    viewSimple: "简洁视图", viewDetailed: "详细视图",
    glossaryTitle: "名词注释",
    feePresets: "费率预设",
    granDay: "日", granWeek: "周", granYear: "年",
    fullscreen: "全屏",
    colorGreenUp: "绿涨红跌", colorRedUp: "红涨绿跌",
    pageTitle: "股票回测工具 - 定投计算器(美股 / A股 / 基金 / 加密货币)",
    metaDescription: "免费定投回测工具:自动获取近五年日线走势,秒算定投收益率、复利增长与 DCA 回测表现。",
    footerDisclaimer: "本工具提供的行情、历史数据与计算结果仅供参考...",
    footerCopyright: "© 2026 股票回测工具. All rights reserved.",
    runBtn: "开始回测",
    resultTitle: "结果",
    borrowRate: "借贷年化利率",
    borrowPresets: "借贷利率预设",
    borrowRateNote: "杠杆模式下按年收取的借款利率;借款本金 = 名义仓位价值 − 你的保证金,未持仓时按 0 计息(默认 5%)",
    interestTotal: "累计借贷利息",
    noteInterest: "累计借贷利息 = Σ 每日借款本金 × 年化利率 ÷ 365(杠杆关闭时为 0)",
  };

  const en = {
    brand: "Stock Backtest Tool",
    navBacktest: "DCA Backtest", navMartingale: "Martingale", navGrid: "Grid Backtest", navCalc: "Compound",
    topbarKicker: "Symbol Backtest", topbarTitle: "DCA Backtest Calculator",
    contentOverview: "DCA Backtest Calculator overview", topbarBadge: "Market data synced",
    compareLabel: "Compare", symbolTitle: "Select Symbol",
    symbolNote: "Auto-fetch daily trend for US / A-Shares / Funds / Crypto",
    dataSource: "Data Source", assetUs: "US Stocks", assetCn: "A-Shares/ETF", assetFund: "Funds", assetCrypto: "Crypto",
    rangeLabel: "History Range", range5y: "Last 5Y", range3y: "Last 3Y", range1y: "Last 1Y",
    metric1y: "1Y Annualized", metric3y: "3Y Annualized", metric5y: "5Y Annualized",
    quoteLatest: "Latest Price", quoteReady: "Ready (auto-loads after symbol selection).",
    fieldStart: "Start Date", fieldEnd: "End Date",
    identityLabel: "Investor Identity", identityCn: "China Investor", identityUs: "US Investor",
    identityNote: "China: 10% dividend tax + 0.3% FX cost; US: 15% dividend tax",
    klineShowPoints: "Show Buy Points",
    viewSimple: "Simple", viewDetailed: "Detailed",
    glossaryTitle: "Glossary", feePresets: "Fee Presets",
    granDay: "Daily", granWeek: "Weekly", granYear: "Yearly", fullscreen: "Fullscreen",
    colorGreenUp: "Green Up / Red Down", colorRedUp: "Red Up / Green Down",
    pageTitle: "Stock Backtest Tool - DCA Calculator (US / A-Share / Fund / Crypto)",
    metaDescription: "Free DCA backtest tool...",
    footerDisclaimer: "Data, historical prices and calculations are for reference only...",
    footerCopyright: "© 2026 Stock Backtest Tool. All rights reserved.",
    runBtn: "Run Backtest", resultTitle: "Results",
    borrowRate: "Borrow Annual Rate",
    borrowPresets: "Borrow Rate Presets",
    borrowRateNote: "Annual borrowing rate when leverage is on; principal = notional position - your margin, 0 when flat (default 5%)",
    interestTotal: "Cumulative Borrow Interest",
    noteInterest: "Cumulative interest = sum of daily borrowed principal times annual rate / 365, 0 when leverage is off",
  };

  Object.assign(I18N_HTML.zh, zh);
  Object.assign(I18N_HTML.en, en);
})();
