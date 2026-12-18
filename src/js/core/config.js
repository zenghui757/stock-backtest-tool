/**
 * ============================================================
 * 配置常量（config.js）
 * 行情与搜索服务端点、历史区间配置、存储键、全局状态变量。
 * 加载顺序必须位于所有业务脚本之前。
 * ============================================================
 */
// 可选数据源：从 optional-apis.js 注入的 window.OPTIONAL_APIS 读取；缺失时为空串（该源优雅降级）
const DINGTOU_API = (window.OPTIONAL_APIS && window.OPTIONAL_APIS.dingtou) || ""; // 公开聚合行情（美股兜底/可选数据源）
const GT_QUOTE = "https://qt.gtimg.cn/q="; // 腾讯实时行情（GBK 编码，最新价/名称/交易所后缀）
const US_KLINE = "https://web.ifzq.gtimg.cn/appstock/app/usfqkline/get?param="; // 腾讯美股前复权K线
const US_KLINE_RAW = "https://web.ifzq.gtimg.cn/appstock/app/kline/kline?param="; // 腾讯美股K线（不复权，真实成交价，约1600根上限）
const YAHOO_CHART = "https://query1.finance.yahoo.com/v8/finance/chart/"; // 雅虎行情（CORS 受限，备用）
const CN_KLINE = "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param="; // 腾讯A股前复权K线（约640根上限）
const CN_KLINE_LONG = "https://web.ifzq.gtimg.cn/appstock/app/kline/kline?param="; // 腾讯A股K线（长周期，不复权，2000根上限）
const FUND_DATA = "https://fund.eastmoney.com/pingzhongdata/"; // 东方财富基金净值数据（script 标签）
const FUND_SEARCH_API =
  "https://fundsuggest.eastmoney.com/FundSearch/api/FundSearchAPI.ashx?m=1&key="; // 基金名称搜索（JSONP）
const SMARTBOX_API = "https://smartbox.gtimg.cn/s3/?v=2&t=all&q="; // 腾讯智能搜索（代码/名称/拼音，JSONP）
const BINANCE_API = "https://data-api.binance.vision/api/v3/"; // Binance 公共行情（CORS 开放）

// 历史区间配置：label 为中英文标签；count 为请求的日线根数；months 为基金净值回看月数
const RANGE_CONFIG = {
  "1y": { label: { zh: "近1年", en: "Last 1Y" }, count: 250, months: 12 },
  "3y": { label: { zh: "近3年", en: "Last 3Y" }, count: 750, months: 36 },
  "5y": { label: { zh: "近5年", en: "Last 5Y" }, count: 1300, months: 60 },
};

// localStorage 键名
const THEME_KEY = "dca-theme"; // 主题（day/night）
const LANG_KEY = "dca-lang"; // 语言（zh/en）
const COLOR_KEY = "dca-color-mode"; // 涨跌颜色（green-up/red-up）
const MS_PER_DAY = 24 * 60 * 60 * 1000; // 一天的毫秒数
const DAYS_PER_YEAR = 365.2425; // 回归年（用于年化计算）

// 手续费率一键预设（各工具共用）：东方财富 / Binance 普通 / Binance VIP
const FEE_PRESETS = {
  em: { feeRate: 0.025, minFee: 5 }, // 东方财富：佣金万 2.5，最低 5 元
  binance: { feeRate: 0.1, minFee: 0.1 }, // Binance 普通（现货 VIP0）
  "binance-vip": { feeRate: 0.05, minFee: 0.1 }, // Binance VIP（现货较高等级）
};

let LANG = "zh"; // 当前语言：zh | en | ja | ko | es
let IS_EN = false; // 非中文界面开关（供内联英文三元表达式回退）
// 杠杆借贷利率一键预设（年化 %）：主流加密货币/合约平台常见的借款日利率换算后的年化值，
// 仅供一键填入参考，实际费率以平台公告为准。
const BORROW_RATE_PRESETS = {
  binance: 5.5,        // Binance 杠杆借款常见区间 ≈ 0.015%/日 → ≈5.5%/年
  okx: 6.0,            // OKX 杠杆借款常见区间 ≈ 6%/年
  bybit: 7.2,          // Bybit 杠杆借款常见区间 ≈ 7.2%/年
  bitget: 8.0,         // Bitget 杠杆借款常见区间 ≈ 8%/年
  custom: 5.0,         // 默认保守值 5%/年
};
 // 是否英文界面
let LOCALE = "zh-CN"; // Intl 格式化区域
let numberFmt2 = null; // 通用两位小数数字格式化器（随语言重建）
let colorMode = "green-up"; // 涨跌颜色模式：green-up=绿涨红跌, red-up=红涨绿跌


// === Deps 注册:把全局常量注入依赖容器 ===
window.addEventListener("load", () => {
  if (typeof Deps === "undefined") return;
  Deps.register("FeePresets", FEE_PRESETS);
  Deps.register("BorrowRatePresets", BORROW_RATE_PRESETS);
});