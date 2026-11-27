/**
 * ============================================================
 * 数字步进器 Web Component（<number-stepper>）
 * 替代原 `input-with-unit has-stepper` 模式
 * 用法:
 *   <number-stepper target="#gridLeverage" min="1" max="10" step="1" unit="×"></number-stepper>
 * ============================================================
 */
class NumberStepper extends HTMLElement {
  connectedCallback() {
    const target = this.getAttribute("target");
    const min = Number(this.getAttribute("min"));
    const max = Number(this.getAttribute("max"));
    const step = Number(this.getAttribute("step")) || 1;
    const unit = this.getAttribute("unit") || "";
    if (!target) return;
    this.innerHTML = `<button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>` +
      `<button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>` +
      (unit ? `<span class="unit">${unit}</span>` : "");
    this.addEventListener("click", (e) => {
      const btn = e.target.closest(".step-btn");
      if (!btn) return;
      const input = document.querySelector(target);
      if (!input) return;
      const dir = Number(btn.dataset.direction) || 1;
      let v = Number(input.value);
      if (!Number.isFinite(v)) v = 0;
      v += step * dir;
      if (Number.isFinite(min)) v = Math.max(v, min);
      if (Number.isFinite(max)) v = Math.min(v, max);
      const decimals = (step.toString().split(".")[1] || "").length;
      input.value = String(Number(v.toFixed(decimals)));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
}
customElements.define("number-stepper", NumberStepper);
Deps.register("WCNumberStepper", NumberStepper);
