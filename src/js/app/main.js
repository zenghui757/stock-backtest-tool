/**
 * ============================================================
 * 入口（main.js）
 * 脚本加载顺序（index.html 中按序引入，全部 defer）：
 *   js/core/config → i18n-text → i18n-html → i18n-grid → glossary
 *   → asset-config → utils → widgets → i18n-runtime
 *   js/data/data-layer
 *   js/engine/engines → grid-engine
 *   js/components/calendar → templates → martingale-template
 *   → kline-render → roi-chart → symbol-section → dca-chart-render
 *   → dca-chart → dca-table → dca-kline → dca-backtest → dca-panel
 *   → martingale-kline → martingale-result → martingale-panel
 *   → grid-template → grid-backtest → grid-panel → calc
 *   js/app/app → main
 * ============================================================
 */
initLang();
initColorMode();
document.addEventListener("DOMContentLoaded", () => {
  applyI18n(document.body);
  wire();
  checkPrivateApis();
});

// ====== 私人 API 配置缺失提醒 ======
// private-apis.js 现在是随仓库分发的空模板（因此页面不会 404），私有端点是否配置
// 属于可选增强。为避免每次打开都弹，提醒只在首次出现，关掉后记住不再打扰。
const PRIVATE_API_HINT_KEY = "privateApisHintSeen";

function checkPrivateApis() {
  const hasDingtou = !!(window.PRIVATE_APIS && window.PRIVATE_APIS.dingtou);
  if (hasDingtou) return; // 已配置，不打扰
  try {
    if (localStorage.getItem(PRIVATE_API_HINT_KEY) === "1") return;
  } catch (e) {
    /* 隐私模式下 localStorage 不可用，按未看过处理 */
  }
  const zh =
    "未配置私有端点：美股兜底数据源（原站聚合 API）处于关闭状态，其余数据源不受影响。如需启用，把 private-apis.local.js 里的赋值语句复制到 private-apis.js。";
  const en =
    "Private endpoint not configured: the US-market fallback data source (DingtouApp API) is disabled. Other sources are unaffected. To enable it, copy the assignment from private-apis.local.js into private-apis.js.";
  showApiMissingBanner(IS_EN ? en : zh);
}
function showApiMissingBanner(msg) {
  try {
    let banner = document.getElementById("api-missing-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "api-missing-banner";
      banner.className = "api-missing-banner";
      document.body.appendChild(banner);
    }
    banner.innerHTML = "";
    const span = document.createElement("span");
    span.className = "api-missing-text";
    span.textContent = "⚠ " + msg;
    banner.appendChild(span);
    const close = document.createElement("button");
    close.className = "api-missing-close";
    close.setAttribute("aria-label", "关闭");
    close.textContent = "×";
    close.addEventListener("click", () => {
      try {
        localStorage.setItem(PRIVATE_API_HINT_KEY, "1");
      } catch (e) {
        /* ignore */
      }
      banner.remove();
    });
    banner.appendChild(close);
  } catch (e) {
    /* ignore */
  }
}

// ====== 全局错误打印到屏幕 ======
function showScreenError(message) {
  try {
    if (typeof logError === "function") logError("错误", String((message && message.message) || message || (IS_EN ? "Unknown error" : "未知错误")));
  } catch (e) {}
  try {
    let wrap = document.getElementById("screen-toast");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "screen-toast";
      document.body.appendChild(wrap);
    }
    const item = document.createElement("div");
    item.className = "screen-toast-item";
    item.textContent = "⚠ " + String((message && message.message) || message || (IS_EN ? "Unknown error" : "未知错误"));
    wrap.appendChild(item);
    setTimeout(() => {
      item.remove();
      if (!wrap.children.length) wrap.remove();
    }, 6000);
  } catch (e) { /* ignore */ }
}
window.addEventListener("error", (e) => showScreenError(e.message || "运行时错误"));
window.addEventListener("unhandledrejection", (e) => {
  const r = e && e.reason;
  showScreenError((r && (r.message || r)) || "未处理的 Promise 错误");
});