/**
 * ============================================================
 * 常用标的与资产配置（asset-config.js）
 * ASSET_CONFIG：各资产类型的标签/占位符/默认代码/快捷 chips/币种。
 * CRYPTO_COINS：内置主流币种表（代码/英文名/中文名）。
 * globalCurrencyState：复利计算器使用的全局货币状态。
 * $：DOM 查询简化。
 * ============================================================
 */
const ASSET_CONFIG = {
  us: {
    label: "美股",
    placeholder: { zh: "输入美股代码，如 QQQ / AAPL", en: "Enter a US ticker, e.g. QQQ / AAPL" },
    defaultSymbol: "QQQ",
    symbols: ["SPY", "QQQ", "VTI", "AAPL", "MSFT", "TSLA", "NVDA", "TSM"],
    chips: [
      { t: "SPY" },
      { t: "QQQ" },
      { t: "VTI" },
      { t: "AAPL" },
      { t: "MSFT" },
      { t: "TSLA" },
      { t: "NVDA" },
    ],
    currency: "USD",
    minLot: 0.01, // 美股最小交易份额（支持碎股）
  },
  cn: {
    label: "A股/ETF",
    placeholder: { zh: "输入A股/ETF代码，如 600519", en: "Enter an A-share/ETF code, e.g. 600519" },
    defaultSymbol: "600519",
    symbols: ["000001", "600519", "600036", "000333", "510300", "159915"],
    chips: [
      { t: "600519", c: "600519" },
      { t: "000001", c: "000001" },
      { t: "600036", c: "600036" },
      { t: "510300", c: "510300" },
    ],
    currency: "CNY",
    minLot: 100, // A股最小交易份额（一手）
  },
  fund: {
    label: "基金",
    placeholder: { zh: "输入基金名称/代码，如 003095 / 广发", en: "Enter fund name/code, e.g. 003095" },
    defaultSymbol: "003095",
    symbols: ["003095", "040046", "110011", "161725", "005827"],
    chips: [
      { t: "沪深300", q: "沪深300" },
      { t: "003095", c: "003095" },
      { t: "040046", c: "040046" },
      { t: "110011", c: "110011" },
    ],
    currency: "CNY",
    minLot: 0.01, // 基金份额最小交易单位
  },
  crypto: {
    label: "虚拟货币",
    placeholder: { zh: "输入加密货币代码，如 ETH / BTC", en: "Enter a crypto symbol, e.g. ETH / BTC" },
    defaultSymbol: "ETH",
    symbols: ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX"],
    chips: [
      { t: "BTC" },
      { t: "ETH" },
      { t: "SOL" },
      { t: "BNB" },
      { t: "XRP" },
      { t: "DOGE" },
    ],
    currency: "USD",
    minLot: 0.0001, // 虚拟货币最小交易份额（通用默认，可按币种调整）
  },
};

const CRYPTO_COINS = [
  ["BTC", "Bitcoin", "比特币"],
  ["ETH", "Ethereum", "以太坊"],
  ["SOL", "Solana", "索拉纳"],
  ["BNB", "BNB", "币安币"],
  ["XRP", "XRP", "瑞波币"],
  ["DOGE", "Dogecoin", "狗狗币"],
  ["ADA", "Cardano", "艾达币"],
  ["AVAX", "Avalanche", "雪崩协议"],
  ["LINK", "Chainlink", "预言机"],
  ["DOT", "Polkadot", "波卡"],
  ["LTC", "Litecoin", "莱特币"],
  ["BCH", "Bitcoin Cash", "比特币现金"],
  ["UNI", "Uniswap", "独角兽"],
  ["ATOM", "Cosmos", "阿童木"],
  ["NEAR", "NEAR Protocol", "近协议"],
  ["APT", "Aptos", "阿普托斯"],
  ["ARB", "Arbitrum", "仲裁网络"],
  ["OP", "Optimism", "乐观网络"],
  ["TON", "Toncoin", "电报币"],
  ["TRX", "TRON", "波场"],
  ["FIL", "Filecoin", "文件币"],
  ["ICP", "Internet Computer", "互联网计算机"],
  ["XLM", "Stellar", "恒星币"],
  ["ETC", "Ethereum Classic", "以太经典"],
  ["SHIB", "Shiba Inu", "柴犬币"],
  ["PEPE", "Pepe", "佩佩币"],
  ["WIF", "dogwifhat", "帽子狗"],
  ["SUI", "Sui", "苏伊"],
  ["SEI", "Sei", "赛伊"],
  ["INJ", "Injective", "注入协议"],
  ["AAVE", "Aave", "借贷协议"],
  ["MKR", "Maker", "制造者"],
  ["GRT", "The Graph", "图协议"],
  ["SAND", "The Sandbox", "沙盒"],
  ["MANA", "Decentraland", "元宇宙"],
  ["AXS", "Axie Infinity", "精灵"],
  ["GALA", "Gala", "加拉"],
  ["DYDX", "dYdX", "去中心化交易所"],
  ["CRV", "Curve", "曲线"],
  ["SNX", "Synthetix", "合成资产"],
  ["KSM", "Kusama", "草间弥生"],
  ["FLOW", "Flow", "流协议"],
  ["EGLD", "MultiversX", "多元宇宙"],
  ["HBAR", "Hedera", "哈希图"],
  ["ALGO", "Algorand", "算法币"],
  ["VET", "VeChain", "唯链"],
  ["THETA", "Theta", "西塔"],
  ["EOS", "EOS", "柚子币"],
  ["IOTA", "IOTA", "埃欧塔"],
];

// ====== 全局货币（复利计算器使用） ======
const globalCurrencyState = { code: "CNY", fmt0: null, fmt2: null };

// ====== DOM 简化 ======
const $ = (q) => document.querySelector(q);
