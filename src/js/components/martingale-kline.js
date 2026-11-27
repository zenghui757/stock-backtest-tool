/**
 * ============================================================
 * 马丁格尔面板 K线控制（martingale-kline.js）
 * martingaleSetupKline(panel)：K线绘制（含 B/S/爆 标记）、
 * 缩放/平移/全屏工具栏与画布手势绑定。
 * ============================================================
 */
function martingaleSetupKline(panel) {
  const { pState, els, fmt } = panel;
  const klineCanvas = els.klineCanvas;
  const klineStatus = els.klineStatus;
  const klineTabButtons = els.klineTabButtons;

  // ====== K线 ======
  function drawKLine() {
    const showMarkers = els.klineShowPoints ? els.klineShowPoints.checked : true;
    const markers = [];
    if (pState.lastResult && showMarkers) {
      for (const ev of pState.lastResult.events) {
        if (ev.type === "open" || ev.type === "add") {
          markers.push({ date: ev.date, label: "B", color: "#f59e0b" });
        } else if (ev.type === "tp" || ev.type === "close") {
          markers.push({ date: ev.date, label: "S", color: "#3b82f6" });
        } else if (ev.type === "exit") {
          markers.push({ date: ev.date, label: "清", color: "#8b5cf6" });
        } else if (ev.type === "liq") {
          markers.push({ date: ev.date, label: "爆", color: "#ef4444", below: true, vline: true });
        }
      }
    }
    renderKlineChart(
      klineCanvas,
      klineStatus,
      pState.series,
      pState.klineGran,
      [],
      markers,
      fmt,
      pState.klineView
    );
    if (klineStatus && pState.lastResult && pState.lastResult.liquidated) {
      klineStatus.textContent += IS_EN ? " · 爆 = liquidated" : " · 爆 = 爆仓";
    }
  }
  function klineCandleCount() {
    if (!pState.series.length) return 0;
    const map = new Map();
    for (const s of pState.series) {
      if (!s || !s.date || !isFinite(s.close)) continue;
      const key = pState.klineGran === "week"
        ? new Date(s.date.getFullYear(), s.date.getMonth(), s.date.getDate() - ((s.date.getDay() + 6) % 7))
        : pState.klineGran === "year"
        ? new Date(s.date.getFullYear(), 0, 1)
        : new Date(s.date.getFullYear(), s.date.getMonth(), s.date.getDate());
      map.set(key.getTime(), true);
    }
    return map.size;
  }
  function klineZoom(scaleIn) {
    const total = klineCandleCount();
    if (!total) return;
    let start = 0;
    let end = total - 1;
    if (pState.klineView) {
      start = Math.max(0, Math.min(total - 1, pState.klineView.start));
      end = Math.max(start, Math.min(total - 1, pState.klineView.end));
    }
    const range = end - start + 1;
    const newRange = scaleIn
      ? Math.max(8, Math.floor(range * 0.6))
      : Math.min(total, Math.ceil(range / 0.6));
    const center = start + (range - 1) / 2;
    let newStart = Math.round(center - (newRange - 1) / 2);
    newStart = Math.max(0, Math.min(total - newRange, newStart));
    const newEnd = newStart + newRange - 1;
    pState.klineView =
      newStart <= 0 && newEnd >= total - 1 ? null : { start: newStart, end: newEnd };
    drawKLine();
  }
  function klinePan(direction) {
    const total = klineCandleCount();
    if (!total || !pState.klineView) return;
    const start = Math.max(0, Math.min(total - 1, pState.klineView.start));
    const end = Math.max(start, Math.min(total - 1, pState.klineView.end));
    const range = end - start + 1;
    const shift = Math.max(1, Math.floor(range * 0.25));
    let newStart = start + direction * shift;
    let newEnd = end + direction * shift;
    if (newStart < 0) {
      newStart = 0;
      newEnd = Math.min(total - 1, newStart + range - 1);
    }
    if (newEnd > total - 1) {
      newEnd = total - 1;
      newStart = Math.max(0, newEnd - range + 1);
    }
    pState.klineView =
      newStart <= 0 && newEnd >= total - 1 ? null : { start: newStart, end: newEnd };
    drawKLine();
  }

  // ====== 事件绑定 ======
  if (els.klineShowPoints) {
    els.klineShowPoints.addEventListener("change", () => drawKLine());
  }
  klineTabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const gran = btn.dataset.gran || "day";
      if (gran === pState.klineGran) return;
      pState.klineGran = gran;
      pState.klineView = null;
      klineTabButtons.forEach((b) => {
        b.classList.toggle("is-active", b.dataset.gran === gran);
      });
      drawKLine();
      if (panel.pureKline) { panel.pureKline.reset(); panel.pureKline.draw(); }
    });
  });
  const klineZoomInBtn = panel.$(`#klineZoomIn`);
  const klineZoomOutBtn = panel.$(`#klineZoomOut`);
  const klinePanLeftBtn = panel.$(`#klinePanLeft`);
  const klinePanRightBtn = panel.$(`#klinePanRight`);
  attachHoldRepeat(klineZoomInBtn, () => klineZoom(true));
  attachHoldRepeat(klineZoomOutBtn, () => klineZoom(false));
  attachHoldRepeat(klinePanLeftBtn, () => klinePan(-1));
  attachHoldRepeat(klinePanRightBtn, () => klinePan(1));
  const klineFullscreenBtn = panel.$(`#klineFullscreen`);
  if (klineFullscreenBtn && klineCanvas) {
    klineFullscreenBtn.addEventListener("click", () => {
      if (document.fullscreenElement === klineCanvas) {
        document.exitFullscreen().catch(() => {});
      } else {
        klineCanvas.requestFullscreen().catch(() => {});
      }
    });
    document.addEventListener("fullscreenchange", () => {
      if (document.fullscreenElement === klineCanvas || !document.fullscreenElement) {
        drawKLine();
      }
    });
  }
  // 画布手势：滚轮缩放 + 按住拖动平移（全屏模式同样生效）
  attachKlineGestures(klineCanvas, {
    totalCount: () => klineCandleCount(),
    getView: () => (pState.klineView ? { ...pState.klineView } : null),
    setView: (v) => {
      pState.klineView = v;
    },
    redraw: () => drawKLine(),
  });

  panel.kline = { draw: drawKLine };

  // ====== 纯K线（左侧栏：不进行任何标记勾勒） ======
  const pureCanvas = els.pureKlineChart;
  let pureView = null;
  function drawPureKline() {
    renderKlineChart(pureCanvas, null, pState.series, pState.klineGran, [], [], fmt, pureView, []);
  }
  if (pureCanvas) {
    attachKlineGestures(pureCanvas, {
      totalCount: () => klineCandleCount(),
      getView: () => (pureView ? { ...pureView } : null),
      setView: (v) => {
        pureView = v;
      },
      redraw: () => drawPureKline(),
    });
  }
  panel.pureKline = { draw: drawPureKline, reset: () => { pureView = null; } };
}
