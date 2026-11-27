/**
 * 数据层：行情拉取（data-quote.js）
 * 腾讯实时/日线（GBK 解码）、A股日线、基金净值（script 跨域）。
 * 与 data-search / data-crypto / data-series 同属原 data-layer.js 拆分，
 * 均为全局函数，按原名称跨文件互相调用。
 */
/** 以 GBK 编码拉取文本（腾讯行情接口为 GBK 编码，浏览器 fetch 需手动解码） */
async function fetchGBKText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  return new TextDecoder("gbk").decode(buf);
}

/** 拉取并解析 JSON（统一错误处理） */
async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return JSON.parse(await res.text());
}

/**
 * 解析腾讯行情文本（qt.gtimg.cn 返回 v_xxx="1~名称~代码~现价~...~时间~" 的 ~ 分隔格式）
 * @param {string} text - GBK 解码后的原始文本
 * @param {string} varName - 变量名（如 usQQQ / sh600519）
 * @returns {{name, codeWithSuffix, price, datetime}|null}
 */
function parseGTQuote(text, varName) {
  const m = text.match(new RegExp(`v_${varName}="([^"]*)"`));
  if (!m) return null;
  const parts = m[1].split("~");
  return {
    name: parts[1] || "",
    codeWithSuffix: parts[2] || "", // 美股含交易所后缀，如 QQQ.OQ / SPY.AM
    price: parseFloat(parts[3]),
    datetime: parts[30] || "",
  };
}

// 缓存：美股代码→交易所后缀；A股代码→市场前缀(sh/sz)；避免重复请求
const usSuffixCache = new Map();
const cnNameCache = new Map();
const cnPrefixCache = new Map();

/**
 * A股市场前缀推断：5/6/9 开头=沪市(sh)，其余=深市(sz)。
 * 优先使用缓存（模糊搜索结果可直接提供正确前缀，如指数 000300=sh）。
 */
function cnPrefix(code) {
  if (cnPrefixCache.has(code)) return cnPrefixCache.get(code);
  if (/^(5|6|9)/.test(code)) return "sh";
  return "sz";
}

/** 获取美股实时行情（用于报价卡片显示） */
async function fetchUsQuote(symbol) {
  const txt = await fetchGBKText(`${GT_QUOTE}us${symbol}`);
  const q = parseGTQuote(txt, `us${symbol}`);
  if (!q) throw new Error("未匹配的标的类型");
  return q;
}

/**
 * 获取美股日线（腾讯）。
 * mode="qfq"：前复权（分红送股调整，默认）；
 * mode="raw"：不复权（真实成交价，用于分红拆分计算）。
 * 首次需要先通过行情接口解析交易所后缀（如 usQQQ → usQQQ.OQ），
 * 因为接口要求带后缀的完整代码。
 * 返回 { name, series: [{date, open, close, high, low}] }
 */
async function fetchUsKline(symbol, count, mode = "qfq") {
  let suffix = usSuffixCache.get(symbol);
  let name = "";
  if (!suffix) {
    const q = await fetchUsQuote(symbol);
    suffix = q.codeWithSuffix;
    name = q.name;
    usSuffixCache.set(symbol, suffix);
  }
  if (!suffix) throw new Error("未匹配的标的类型");
  const key = `us${suffix}`;
  let j;
  if (mode === "raw") {
    // 不复权真实成交价（raw）
    j = await fetchJson(`${US_KLINE_RAW}${key},day,,,${count},`);
  } else {
    // 前复权（qfq）
    j = await fetchJson(`${US_KLINE}${key},day,,,${count},qfq`);
  }
  const data = j && j.data && j.data[key];
  const arr = (data && (data.qfqday || data.day)) || null;
  if (!Array.isArray(arr) || !arr.length) throw new Error("未匹配的标的类型");
  return {
    name,
    series: arr
      .map((row) => ({
        date: parseLocalYMD(row[0]),
        open: +row[1],
        close: +row[2],
        high: +row[3],
        low: +row[4],
      }))
      .filter((s) => s.date && isFinite(s.close))
      .sort((a, b) => a.date - b.date),
  };
}

/** 获取A股实时行情（报价卡片用），同时缓存市场前缀与名称 */
async function fetchCnQuote(code) {
  const sym = `${cnPrefix(code)}${code}`;
  const txt = await fetchGBKText(`${GT_QUOTE}${sym}`);
  const q = parseGTQuote(txt, sym);
  if (!q) throw new Error("未匹配的标的类型");
  return { ...q, sym };
}

/**
 * 获取A股/ETF日线。
 * - mode="qfq"：短周期（≤640根）优先 fqkline（前复权，分红送股调整）
 * - mode="raw"：不复权（真实成交价口径）
 * 返回 { name, series: [{date, open, close, high, low}] }
 */
async function fetchCnKline(code, count, mode = "qfq") {
  const sym = `${cnPrefix(code)}${code}`;
  let arr = null;
  if (mode !== "raw" && count <= 640) {
    try {
      const j = await fetchJson(`${CN_KLINE}${sym},day,,,${count},qfq`);
      const d = j && j.data && j.data[sym];
      arr = (d && (d.qfqday || d.day)) || null;
    } catch (e) {
      arr = null;
    }
  }
  if (!arr || !arr.length) {
    const want = Math.max(count, 1300);
    const j = await fetchJson(`${CN_KLINE_LONG}${sym},day,,,${want},`);
    const d = j && j.data && j.data[sym];
    arr = (d && (d.qfqday || d.day)) || null;
  }
  if (!Array.isArray(arr) || !arr.length) throw new Error("未匹配的标的类型");
  const trimmed = arr.slice(-count);
  const name = cnNameCache.get(sym) || "";
  return {
    name,
    series: trimmed
      .map((row) => ({
        date: parseLocalYMD(row[0]),
        open: +row[1],
        close: +row[2],
        high: +row[3],
        low: +row[4],
      }))
      .filter((s) => s.date && isFinite(s.close))
      .sort((a, b) => a.date - b.date),
  };
}

// 基金净值（东方财富 pingzhongdata，script 加载无跨域限制）
// 说明：该接口返回一段 JS，其中定义全局变量 Data_netWorthTrend（单位净值历史）
let fundNavQueue = Promise.resolve(); // 串行队列：script 全局变量会被覆盖，必须逐个加载
/** 动态加载 script（带时间戳防缓存） */
function loadScript(url) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `${url}${url.includes("?") ? "&" : "?"}_t=${Date.now()}`;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("script load failed"));
    document.head.appendChild(s);
  });
}

/**
 * 获取基金净值序列（东方财富）。
 * 仅日线单位净值，OHLC 均取净值（K线呈直线型）。
 * months：回看月数（按自然月切割）。
 */
function fetchFundNav(code, months) {
  const task = fundNavQueue.then(async () => {
    await loadScript(`${FUND_DATA}${code}.js`);
    const trend = window.Data_netWorthTrend;
    const name = window.fS_name || "";
    window.Data_netWorthTrend = undefined;
    window.fS_name = undefined;
    if (!Array.isArray(trend) || !trend.length) throw new Error("未匹配的标的类型");
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months);
    cutoff.setHours(0, 0, 0, 0);
    const cutoffTime = cutoff.getTime();
    const series = trend
      .filter((p) => p && p.x && Number.isFinite(+p.y))
      .map((p) => {
        const close = +p.y;
        return { date: new Date(p.x), open: close, close, high: close, low: close };
      })
      .filter((s) => s.date && s.close > 0)
      .sort((a, b) => a.date - b.date)
      .filter((s) => s.date.getTime() >= cutoffTime);
    if (!series.length) throw new Error("未匹配的标的类型");
    return { name, series };
  });
  fundNavQueue = task.catch(() => {});
  return task;
}

