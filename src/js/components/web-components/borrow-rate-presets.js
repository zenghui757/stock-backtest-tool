/**
 * ============================================================
 * 借贷利率预设 Web Component（<borrow-rate-presets>）
 * 用法:
 *   <borrow-rate-presets target="#gridBorrowRate"
 *                          presets="binance,okx,bybit,bitget,custom"></borrow-rate-presets>
 * 属性:
 *   - target  借贷利率输入框选择器
 *   - presets 预设 key 列表
 *   - label   显示标签
 * ============================================================
 */
class BorrowRatePresets extends HTMLElement {
  connectedCallback() {
    const target = this.getAttribute("target");
    const presets = (this.getAttribute("presets") || "binance,okx,bybit,bitget,custom").split(",");
    const label = this.getAttribute("label") || "借贷利率预设";
    const presetsMap = Deps.get("BorrowRatePresets");
    if (!presetsMap) { console.warn("[borrow-rate-presets] 未注册 Deps.BorrowRatePresets"); return; }

    const presetMeta = {
      binance: { label: "Binance", title: "Binance 杠杆借款 ≈ 5.5%/年" },
      okx:     { label: "OKX",     title: "OKX 杠杆借款 ≈ 6%/年" },
      bybit:   { label: "Bybit",   title: "Bybit 杠杆借款 ≈ 7.2%/年" },
      bitget:  { label: "Bitget",  title: "Bitget 杠杆借款 ≈ 8%/年" },
      custom:  { label: "默认 5%", title: "默认保守值 5%/年" },
    };

    this.innerHTML = `<span class="field-label">${label}</span> ` +
      presets.map((p) => {
        const meta = presetMeta[p.trim()] || { label: p, title: "" };
        return `<button class="chip range-tab" type="button" data-borrow-preset="${p.trim()}" title="${meta.title}">${meta.label}</button>`;
      }).join("");

    this.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-borrow-preset]");
      if (!btn) return;
      const v = presetsMap[btn.dataset.borrowPreset];
      if (v == null) return;
      if (target) {
        const input = document.querySelector(target);
        if (input) input.value = String(v);
      }
      this.dispatchEvent(new CustomEvent("borrow-applied", { bubbles: true, detail: { rate: v } }));
    });
  }
}
customElements.define("borrow-rate-presets", BorrowRatePresets);
Deps.register("WCBorrowRatePresets", BorrowRatePresets);
