/**
 * 数据层：序列与数据源分发（data-series.js）
 * 含分红序列、统一入口 fetchSeries 与 SOURCE_CONFIG / SOURCE_DEFAULT 偏好。
 */
// 兜底：原站聚合 API（美股，作为可选的第二数据源）
/** 通过原站聚合接口获取美股日线（数据格式与腾讯不同，仅含收盘价） */
async function fetchDingtouUs(symbol, count) {
  const j = await fetchJson(
    `${DINGTOU_API}/ohlc?symbol=${encodeURIComponent(symbol)}&range=5y&interval=1day`
  );
  const series = (j.data || [])
    .map((d) => {
      const close = +d.close;
      return { date: parseLocalYMD(d.time), open: close, close, high: close, low: close };
    })
    .filter((s) => isFinite(s.close))
    .sort((a, b) => a.date - b.date)
    .slice(-count);
  if (!series.length) throw new Error("未匹配的标的类型");
  return { name: "", series };
}

/**
 * 获取美股日线（含分红拆分所需的不复权序列与分红明细）。
 * 腾讯前复权 + 不复权（kline 通用接口）双序列，分红由复权因子跳变精确计算。
 */
async function fetchUsSeries(symbol, count) {
  const [qfq, raw] = await Promise.all([
    fetchUsKline(symbol, count, "qfq"),
    fetchUsKline(symbol, count, "raw").catch(() => null),
  ]);
  const dividends = raw && raw.series ? computeDividends(qfq.series, raw.series) : [];
  return { ...qfq, rawSeries: raw ? raw.series : null, dividends };
}

/**
 * 获取A股/ETF日线（含分红拆分所需的不复权序列与分红明细）。
 */
async function fetchCnSeries(code, count) {
  const [qfq, raw] = await Promise.all([
    fetchCnKline(code, count, "qfq"),
    fetchCnKline(code, count, "raw").catch(() => null),
  ]);
  const dividends = raw && raw.series ? computeDividends(qfq.series, raw.series) : [];
  return { ...qfq, rawSeries: raw ? raw.series : null, dividends };
}

/**
 * 按数据源分发的统一行情入口。
 * @param {string} symbol - 标的代码
 * @param {string} asset - 资产类型 us/cn/fund/crypto
 * @param {number} count - 日线根数
 * @param {number} months - 基金净值回看月数
 * @param {string} sourceId - 数据源 id（见 SOURCE_CONFIG）
 */
async function fetchSeries(symbol, asset, count, months, sourceId) {
  const sources = SOURCE_CONFIG[asset] || [];
  const src = sources.find((s) => s.id === sourceId) || sources[0];
  if (!src) throw new Error("未匹配的标的类型");
  try {
    const r = await src.fetch(symbol, count, months);
    const srcLabel = (src.label && (IS_EN ? src.label.en : src.label.zh)) || (src.label && src.label.zh) || "";
    const barWord = IS_EN ? " bars" : " 根";
    if (typeof logSuccess === "function") logSuccess("数据", symbol + " · " + srcLabel + " · " + (r.series ? r.series.length : "?") + barWord);
    return r;
  } catch (e) {
    const loadFail = IS_EN ? " failed to load: " : " 加载失败：";
    if (typeof logError === "function") logError("数据", symbol + loadFail + ((e && e.message) || e));
    throw e;
  }
}

// ====== 数据源配置 ======
/**
 * 各资产类型可用的数据源列表。
 * fetch 签名统一为 (symbol, count, months)，由 fetchSeries 分派。
 * 单一数据源的资产类型选择器显示为禁用态（仅提示渠道）。
 */
const SOURCE_CONFIG = {
  us: [
    { id: "tencent", label: { zh: "腾讯行情", en: "Tencent" }, fetch: (sym, count) => fetchUsSeries(sym, count) },
    { id: "dingtou", label: { zh: "原站聚合 API", en: "DingtouApp API" }, fetch: (sym, count) => fetchDingtouUs(sym, count) },
  ],
  cn: [
    { id: "tencent", label: { zh: "腾讯行情", en: "Tencent" }, fetch: (sym, count) => fetchCnSeries(sym, count) },
  ],
  fund: [
    { id: "eastmoney", label: { zh: "东方财富", en: "Eastmoney" }, fetch: (sym, count, months) => fetchFundNav(sym, months) },
  ],
  crypto: [
    { id: "binance", label: { zh: "Binance 公共行情", en: "Binance" }, fetch: (sym, count) => fetchCryptoKline(sym, count) },
  ],
};
/** 各资产类型的默认数据源 id */
const SOURCE_DEFAULT = { us: "tencent", cn: "tencent", fund: "eastmoney", crypto: "binance" };

/** 读取某资产类型记忆的数据源偏好（localStorage） */
function readSourcePref(asset) {
  try {
    return localStorage.getItem(`dca-source-${asset}`);
  } catch (e) {
    return null;
  }
}
/** 保存某资产类型的数据源偏好 */
function saveSourcePref(asset, id) {
  try {
    localStorage.setItem(`dca-source-${asset}`, id);
  } catch (e) {
    // ignore
  }
}
