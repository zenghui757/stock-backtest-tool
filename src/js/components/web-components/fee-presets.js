/**
 * ============================================================
 * 费率预设 Web Component（<fee-presets>）
 * 替代原 `fee-presets` div + chip 按钮模式
 * 用法:
 *   <fee-presets target="#gridFeeRate" min-fee-target="#gridMinFee"
 *                presets="em,binance,binance-vip"></fee-presets>
 * 属性:
 *   - target          费率输入框选择器
 *   - min-fee-target  最低手续费输入框选择器(可选)
 *   - presets         预设 key 列表(逗号分隔)
 *   - label           显示标签(可选,i18n key)
 * ============================================================
 */
class FeePresets extends HTMLElement {
  connectedCallback() {
    const target = this.getAttribute("target");
    const minFeeTarget = this.getAttribute("min-fee-target");
    const presets = (this.getAttribute("presets") || "em,binance,binance-vip").split(",");
    const label = this.getAttribute("label") || "费率预设";

    const presetsMap = Deps.get("FeePresets");
    if (!presetsMap) { console.warn("[fee-presets] 未注册 Deps.FeePresets"); return; }

    this.innerHTML = `<span class="field-label">${label}</span> ` +
      presets.map((p) => {
        const cfg = presetsMap[p.trim()];
        if (!cfg) return "";
        const title = cfg.title || `${p}: 费率 ${cfg.feeRate}%, 最低 ${cfg.minFee}`;
        return `<button class="chip range-tab" type="button" data-fee-preset="${p.trim()}" title="${title}">${cfg.label || p}</button>`;
      }).join("");

    this.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-fee-preset]");
      if (!btn) return;
      const cfg = presetsMap[btn.dataset.feePreset];
      if (!cfg) return;
      if (target) {
        const input = document.querySelector(target);
        if (input) input.value = String(cfg.feeRate);
      }
      if (minFeeTarget) {
        const input = document.querySelector(minFeeTarget);
        if (input) input.value = String(cfg.minFee);
      }
      this.dispatchEvent(new CustomEvent("fee-applied", { bubbles: true, detail: cfg }));
    });
  }
}
customElements.define("fee-presets", FeePresets);
Deps.register("WCFeePresets", FeePresets);
