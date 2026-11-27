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
});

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