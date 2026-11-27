/**
 * ============================================================
 * K线手势交互（kline-gestures.js）
 * attachKlineGestures：滚轮缩放 + 按住拖动平移 + 双指捏合。
 * 依赖 kline-render.js 中的全局 klineFullscreenBtnRect（退出全屏按钮命中区），
 * 与 renderKlineChart 同属一个共享渲染器，拆分仅为控制单文件行数。
 * ============================================================
 */

/**
 * K线画布手势交互（全屏/普通模式均生效）：
 * - 滚轮：以鼠标位置为锚点放大/缩小（向上滚放大，向下滚缩小）
 * - 双指捏合（触屏）：以两指中心为锚点放大/缩小
 * - 按住拖动（鼠标/单指触屏）：左右平移视图（仅缩放后可用；未缩放时视图即全览，无可平移空间）
 * 依赖 CSS：.kline-canvas 必须设置 touch-action:none。
 * @param {HTMLElement} canvas - K线画布
 * @param {object} api - { totalCount(), getView(), setView(v), redraw() }
 */
function attachKlineGestures(canvas, api) {
  if (!canvas || !api) return;
  let drag = null;
  let pinch = null;

  /** 以 cursorRatio(0-1) 为锚点，把当前视图范围缩放为 newRange */
  function zoomToRange(total, view, newRange, cursorRatio) {
    if (!total) return;
    newRange = Math.max(8, Math.min(total, newRange));
    const start = view ? view.start : 0;
    const range = view ? view.end - view.start + 1 : total;
    const cursor = start + cursorRatio * (range - 1);
    let newStart = Math.round(cursor - newRange * cursorRatio);
    newStart = Math.max(0, Math.min(total - newRange, newStart));
    const newEnd = newStart + newRange - 1;
    api.setView(newStart <= 0 && newEnd >= total - 1 ? null : { start: newStart, end: newEnd });
    api.redraw();
  }

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const total = api.totalCount();
      if (!total) return;
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1)));
      const v = api.getView();
      const range = v ? v.end - v.start + 1 : total;
      const factor = e.deltaY < 0 ? 0.85 : 1.18;
      const newRange = Math.round(range * factor);
      zoomToRange(total, v, newRange, ratio);
    },
    { passive: false }
  );

  canvas.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    if (document.fullscreenElement === canvas && klineFullscreenBtnRect) {
      const r = klineFullscreenBtnRect;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        document.exitFullscreen().catch(() => {});
        return;
      }
    }
    const v = api.getView();
    drag = { x: e.clientX, start: v ? { start: v.start, end: v.end } : null };
    canvas.classList.add("dragging");
    e.preventDefault();
  });
  function handleMove(clientX) {
    if (!drag) return;
    const total = api.totalCount();
    if (!total) return;
    const rect = canvas.getBoundingClientRect();
    const visibleCount = drag.start ? drag.start.end - drag.start.start + 1 : total;
    const perPx = (rect.width || 1) / visibleCount;
    const shift = Math.round((clientX - drag.x) / perPx);
    let start = drag.start ? drag.start.start - shift : -shift;
    let end = drag.start ? drag.start.end - shift : start + total - 1;
    if (start < 0) {
      start = 0;
      end = Math.min(total - 1, start + visibleCount - 1);
    }
    if (end > total - 1) {
      end = total - 1;
      start = Math.max(0, end - visibleCount + 1);
    }
    api.setView(start <= 0 && end >= total - 1 ? null : { start, end });
    api.redraw();
  }
  document.addEventListener("mousemove", (e) => handleMove(e.clientX));
  document.addEventListener("mouseup", () => {
    if (!drag) return;
    drag = null;
    canvas.classList.remove("dragging");
  });

  canvas.addEventListener("touchstart", (e) => {
    const total = api.totalCount();
    if (e.touches.length >= 2 && total) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const rect = canvas.getBoundingClientRect();
      const midX = (t0.clientX + t1.clientX) / 2;
      const ratio = Math.max(0, Math.min(1, (midX - rect.left) / (rect.width || 1)));
      const v = api.getView();
      pinch = {
        dist: Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY),
        startView: v ? { start: v.start, end: v.end } : null,
        total,
        ratio,
      };
      drag = null;
      canvas.classList.add("dragging");
      e.preventDefault();
      return;
    }
    const t = e.touches && e.touches[0];
    if (!t) return;
    const v = api.getView();
    drag = { x: t.clientX, start: v ? { start: v.start, end: v.end } : null };
    canvas.classList.add("dragging");
  }, { passive: false });

  document.addEventListener("touchmove", (e) => {
    if (pinch && e.touches.length >= 2) {
      e.preventDefault();
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      if (dist <= 0 || pinch.dist <= 0) return;
      const range = pinch.startView
        ? pinch.startView.end - pinch.startView.start + 1
        : pinch.total;
      const newRange = Math.round(range * (pinch.dist / dist));
      zoomToRange(pinch.total, pinch.startView, newRange, pinch.ratio);
      return;
    }
    if (!drag) return;
    const t = e.touches && e.touches[0];
    if (!t) return;
    e.preventDefault();
    handleMove(t.clientX);
  }, { passive: false });

  document.addEventListener("touchend", () => {
    if (drag) {
      drag = null;
      canvas.classList.remove("dragging");
    }
    pinch = null;
  }, { passive: false });
}
