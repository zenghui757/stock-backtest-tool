/**
 * ============================================================
 * 共享小部件（widgets.js）
 * setupStepButtons：数字输入框的步进器（▲/▼）点击逻辑，
 * 定投与马丁格尔面板共用。
 * attachSplitResizer：左右分栏之间的宽度调整条（拖动改左栏宽度，
 * 宽度持久化到 localStorage，变化时触发 onResize 重绘图表）。
 * ============================================================
 */
function attachSplitResizer(scope, storageKey, onResize) {
  const layout = scope.querySelector(".split-layout");
  const resizer = scope.querySelector(".split-resizer");
  if (!layout || !resizer) return;
  const clamp = (v) => Math.min(1400, Math.max(320, v));
  let saved = null;
  try {
    saved = localStorage.getItem(storageKey);
  } catch (e) {
    // ignore
  }
  if (saved) {
    layout.style.setProperty("--left-w", clamp(Number(saved) || 900) + "px");
  }
  let drag = null;
  resizer.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    const cur =
      parseFloat(getComputedStyle(layout).getPropertyValue("--left-w")) || 900;
    drag = { x: e.clientX, w: cur };
    resizer.classList.add("dragging");
    e.preventDefault();
  });
  document.addEventListener("mousemove", (e) => {
    if (!drag) return;
    const newW = clamp(drag.w + (e.clientX - drag.x));
    layout.style.setProperty("--left-w", newW + "px");
    if (onResize) onResize();
  });
  document.addEventListener("mouseup", () => {
    if (!drag) return;
    drag = null;
    resizer.classList.remove("dragging");
    try {
      const v = parseFloat(getComputedStyle(layout).getPropertyValue("--left-w"));
      if (Number.isFinite(v)) localStorage.setItem(storageKey, String(v));
    } catch (e) {
      // ignore
    }
  });
}

/**
 * 费率预设绑定：点击 [data-fee-preset] 按钮 → 填入费率与最低手续费。
 * @param {HTMLElement} scope - 面板容器
 * @param {HTMLElement} rateInput - 手续费率输入框（%）
 * @param {HTMLElement} minFeeInput - 单次最低手续费输入框
 * @param {Function} [onApply] - 填入后的回调（刷新预览等）
 */
function setupFeePresets(scope, rateInput, minFeeInput, onApply) {
  scope.querySelectorAll("[data-fee-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = FEE_PRESETS[btn.dataset.feePreset];
      if (!p) return;
      if (rateInput) rateInput.value = String(p.feeRate);
      if (minFeeInput) minFeeInput.value = String(p.minFee);
      if (onApply) onApply();
    });
  });
}


/**
 * 借贷利率预设绑定：点击 [data-borrow-preset] 按钮 → 填入年化利率(%)。
 * @param {HTMLElement} scope - 面板容器
 * @param {HTMLElement} rateInput - 借贷年化利率输入框（%）
 * @param {Function} [onApply] - 填入后的回调（刷新预览等）
 */
function setupBorrowRatePresets(scope, rateInput, onApply) {
  if (!scope) return;
  scope.querySelectorAll("[data-borrow-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const v = BORROW_RATE_PRESETS[btn.dataset.borrowPreset];
      if (v == null || !rateInput) return;
      rateInput.value = String(v);
      if (onApply) onApply();
    });
  });
}
function setupStepButtons(scope) {
  scope.addEventListener("click", (event) => {
    const btn = event.target.closest(".step-btn");
    if (!btn) return;
    const container = btn.closest(".input-with-unit.has-stepper");
    if (!container) return;
    const input = container.querySelector('input[type="number"]');
    if (!input) return;
    const direction = Number(btn.dataset.direction || "1");
    const stepAttr = Number(input.step);
    const fallback = Number(container.dataset.stepFallback);
    const step =
      Number.isFinite(stepAttr) && stepAttr > 0
        ? stepAttr
        : Number.isFinite(fallback)
        ? fallback
        : 1;
    const decimals = (step.toString().split(".")[1] || "").length;
    let current = parseFloat(input.value || "0");
    if (!Number.isFinite(current)) current = 0;
    current += step * direction;
    const min = Number(input.min);
    if (input.min !== "" && Number.isFinite(min)) current = Math.max(current, min);
    const max = Number(input.max);
    if (input.max !== "" && Number.isFinite(max)) current = Math.min(current, max);
    const formatted = Number(current.toFixed(decimals));
    input.value = String(formatted);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
