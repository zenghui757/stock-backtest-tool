/**
 * 数据层：搜索（data-search.js）
 * JSONP 搜索：腾讯 smartbox、东方财富 FundSearch、内置加密币表。
 */
// 搜索（JSONP script 加载）
/** 通用 JSONP 请求：动态创建 script，通过回调函数接收数据 */
function jsonpSearch(url) {
  return new Promise((resolve, reject) => {
    const cbName = `__dca_cb_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    window[cbName] = (data) => {
      window[cbName] = undefined;
      resolve(data);
    };
    const s = document.createElement("script");
    s.src = `${url}${url.includes("?") ? "&" : "?"}callback=${cbName}`;
    s.onerror = () => {
      window[cbName] = undefined;
      reject(new Error("search failed"));
    };
    document.head.appendChild(s);
  });
}

/** 基金名称/代码搜索（东方财富 FundSearch，JSONP） */
async function searchFund(keyword) {
  const data = await jsonpSearch(`${FUND_SEARCH_API}${encodeURIComponent(keyword)}`);
  if (!data || data.ErrCode !== 0 || !Array.isArray(data.Datas)) return [];
  return data.Datas.slice(0, 8).map((d) => ({
    code: d.CODE,
    name: d.NAME,
    fundType: d.CATEGORYDESC || "",
  }));
}

/**
 * A股/ETF 模糊搜索（腾讯 smartbox，JSONP）。
 * 类型覆盖：主板/创业板(GP-A*)、科创板(GP-A-KCB)、ETF、指数(ZS)、LOF、北交所(GP-BJ)。
 * 结果附带市场前缀（p[0]），供 cnPrefixCache 缓存，保证指数等特殊代码市场正确。
 */
function searchCnStocks(keyword) {
  return new Promise((resolve) => {
    window.v_hint = "";
    const s = document.createElement("script");
    s.src = `${SMARTBOX_API}${encodeURIComponent(keyword)}`;
    s.onload = () => {
      const txt = window.v_hint || "";
      window.v_hint = "";
      const items = txt
        .split("^")
        .map((p) => p.split("~"))
        .filter((p) => p.length >= 5);
      // 覆盖：主板/创业板 GP-A、科创板 GP-A-KCB、ETF、指数 ZS、北交所 GP-BJ、LOF 等
      const filtered = items.filter((p) => {
        const t = p[4];
        if (/^GP-A/.test(t)) return true;
        return ["GP-ETF", "GP-BJ", "ZS", "ETF", "LOF"].includes(t);
      });
      resolve(
        filtered.slice(0, 8).map((p) => ({
          code: p[1],
          name: p[2],
          fundType: p[4],
          prefix: p[0],
        }))
      );
    };
    s.onerror = () => {
      window.v_hint = "";
      resolve([]);
    };
    document.head.appendChild(s);
  });
}

/** 美股模糊搜索（腾讯 smartbox）：过滤 us 市场 + GP 类型，附带交易所后缀 */
function searchUsStocks(keyword) {
  return new Promise((resolve) => {
    window.v_hint = "";
    const s = document.createElement("script");
    s.src = `${SMARTBOX_API}${encodeURIComponent(keyword)}`;
    s.onload = () => {
      const txt = window.v_hint || "";
      window.v_hint = "";
      const items = txt
        .split("^")
        .map((p) => p.split("~"))
        .filter((p) => p.length >= 5);
      const filtered = items.filter((p) => p[0] === "us" && p[4] === "GP");
      resolve(
        filtered.slice(0, 8).map((p) => ({
          code: p[1].split(".")[0].toUpperCase(),
          name: p[2],
          fundType: "US",
          suffix: p[1].toUpperCase(),
        }))
      );
    };
    s.onerror = () => {
      window.v_hint = "";
      resolve([]);
    };
    document.head.appendChild(s);
  });
}

/** 虚拟货币交易对：BTC → BTCUSDT（去除已带 USDT 后缀的输入） */
function cryptoPair(symbol) {
  let s = String(symbol || "")
    .trim()
    .toUpperCase()
    .replace(/USDT$/, "");
  return `${s}USDT`;
}

/** 虚拟货币模糊搜索：内置主流币种表（代码/英文名/中文名匹配） */
function searchCrypto(keyword) {
  const kw = (keyword || "").trim().toLowerCase();
  if (!kw) return Promise.resolve([]);
  const hits = CRYPTO_COINS.filter(([sym, name, zhName]) => {
    if (sym.toLowerCase().startsWith(kw)) return true;
    if (name.toLowerCase().includes(kw)) return true;
    if (zhName.includes(kw)) return true;
    return false;
  });
  return Promise.resolve(
    hits.slice(0, 8).map(([sym, name, zhName]) => ({
      code: sym,
      name,
      fundType: "Crypto",
    }))
  );
}
