/**
 * 数据层：加密货币行情（data-crypto.js）
 * Binance → OKX → Coinbase 级联兜底；含超时与多节点轮询。
 */

/** 带超时的 JSON 拉取(默认 8s,防止某个 Binance 节点卡死) */
async function fetchJsonTimeout(url, ms) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ms || 6000) : null;
  try {
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    if (!res.ok) throw new Error("HTTP " + res.status);
    return JSON.parse(await res.text());
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Binance 公共行情多端点轮询:主节点失败自动切备用节点 */
const BINANCE_HOSTS = [
  "https://data-api.binance.vision/api/v3/",
  "https://api.binance.com/api/v3/",
  "https://api1.binance.com/api/v3/",
  "https://api2.binance.com/api/v3/",
  "https://api3.binance.com/api/v3/",
];
async function fetchBinance(path) {
  let lastErr = null;
  for (const base of BINANCE_HOSTS) {
    try {
      return await fetchJsonTimeout(base + path);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("Binance 接口不可达");
}

/** OKX 交易对(ETH-USDT) */
function okxInstId(pair) {
  return String(pair || "").replace(/USDT$/, "-USDT");
}

/** 从 OKX 拉取日线(按 after 游标分页,每页最多 300 根,返回新在前,需反转) */
async function klineFromOkx(symbol, count) {
  const instId = okxInstId(cryptoPair(symbol));
  const want = Math.min(1500, Math.max(10, count));
  const raw = [];
  let after = "";
  while (raw.length < want) {
    const qs = "instId=" + encodeURIComponent(instId) + "&bar=1D&limit=300" + (after ? "&after=" + after : "");
    const j = await fetchJsonTimeout("https://www.okx.com/api/v5/market/candles?" + qs);
    const rows = j && Array.isArray(j.data) ? j.data : [];
    if (!rows.length) break;
    for (const r of rows) {
      raw.push({ ts: Number(r[0]), open: +r[1], high: +r[2], low: +r[3], close: +r[4] });
    }
    after = rows[rows.length - 1][0];
    if (rows.length < 300) break;
  }
  raw.sort((a, b) => a.ts - b.ts);
  const series = raw.slice(-want).map((r) => ({
    date: new Date(r.ts), open: r.open, high: r.high, low: r.low, close: r.close,
  }));
  if (!series.length) throw new Error("OKX 无数据");
  return { name: symbol.toUpperCase() + "/USDT", series };
}

/** 从 Coinbase 拉取日线(按 start/end 分页,每页最多 300 根,旧在前) */
async function klineFromCoinbase(symbol, count) {
  const prod = okxInstId(cryptoPair(symbol));
  const want = Math.min(1500, Math.max(10, count));
  const raw = [];
  let end = Math.floor(Date.now() / 1000);
  while (raw.length < want) {
    const start = end - 300 * 86400;
    const qs = "granularity=86400&start=" + start + "&end=" + end;
    const j = await fetchJsonTimeout(
      "https://api.exchange.coinbase.com/products/" + encodeURIComponent(prod) + "/candles?" + qs
    );
    const rows = Array.isArray(j) ? j : [];
    if (!rows.length) break;
    for (const r of rows) {
      raw.push({ ts: Number(r[0]), low: +r[1], high: +r[2], open: +r[3], close: +r[4] });
    }
    end = start - 1;
    if (rows.length < 300) break;
  }
  raw.sort((a, b) => a.ts - b.ts);
  const series = raw.slice(-want).map((r) => ({
    date: new Date(r.ts * 1000), open: r.open, high: r.high, low: r.low, close: r.close,
  }));
  if (!series.length) throw new Error("Coinbase 无数据");
  return { name: symbol.toUpperCase() + "/USDT", series };
}

/** 获取币种实时报价:Binance 24hr ticker,失败则用最近日线收盘价兜底 */
async function fetchCryptoQuote(symbol) {
  const pair = cryptoPair(symbol);
  try {
    const j = await fetchBinance("ticker/24hr?symbol=" + encodeURIComponent(pair));
    const price = Number(j && j.lastPrice);
    if (Number.isFinite(price)) {
      return { name: symbol.toUpperCase() + "/USDT", price, timestamp: "" };
    }
  } catch (e) {
    // 走日线兜底
  }
  const k = await fetchCryptoKline(symbol, 2);
  const last = k.series.at(-1);
  return { name: k.name, price: last ? last.close : NaN, timestamp: "" };
}

/**
 * 获取币种日线:Binance → OKX → Coinbase 级联兜底。
 * 返回 OHLC;时间戳为开盘时间(UTC),自动转换本地时区。
 */
async function fetchCryptoKline(symbol, count) {
  const pair = cryptoPair(symbol);
  const limit = Math.min(1500, Math.max(10, count));
  const errs = [];
  try {
    const j = await fetchBinance("klines?symbol=" + encodeURIComponent(pair) + "&interval=1d&limit=" + limit);
    if (Array.isArray(j) && j.length) {
      const series = j
        .map((row) => ({ date: new Date(Number(row[0])), open: Number(row[1]), high: Number(row[2]), low: Number(row[3]), close: Number(row[4]) }))
        .filter((s) => s.date && isFinite(s.close))
        .sort((a, b) => a.date - b.date)
        .slice(-count);
      if (series.length) return { name: symbol.toUpperCase() + "/USDT", series };
    }
    errs.push("Binance 无数据");
  } catch (e) {
    errs.push("Binance:" + (e && e.message));
  }
  try {
    return await klineFromOkx(symbol, count);
  } catch (e) {
    errs.push("OKX:" + (e && e.message));
  }
  try {
    return await klineFromCoinbase(symbol, count);
  } catch (e) {
    errs.push("Coinbase:" + (e && e.message));
  }
  throw new Error("加密货币行情源均不可用(" + errs.join("; ") + ")");
}
