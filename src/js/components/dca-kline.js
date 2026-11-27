/**
 * ============================================================
 * 定投面板 K线控制（dca-kline.js）
 * dcaSetupKline(panel)：K线周期聚合、绘制（含 B 买入标记）、
 * 缩放/平移/全屏工具栏与画布手势绑定。
 * ============================================================
 */
function dcaSetupKline(panel) {
  const { pState, els, fmt } = panel;
  const klineCanvas = els.klineCanvas;
  const klineStatus = els.klineStatus;
  const klineTabButtons = els.klineTabButtons;

  // ====== K线图 ======
  function klineGranKey(date) {
    if (pState.klineGran === "week") {
      const d = new Date(date);
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1);
      return new Date(d.getFullYear(), d.getMonth(), diff);
    }
    if (pState.klineGran === "year") {
      return new Date(date.getFullYear(), 0, 1);
    }
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function aggregateCandles(series) {
    const map = new Map();
    for (const s of series) {
      if (!s || !s.date || !isFinite(s.close)) continue;
      const key = klineGranKey(s.date);
      const existing = map.get(key.getTime());
      if (!existing) {
        map.set(key.getTime(), {
          date: key,
          open: isFinite(s.open) ? s.open : s.close,
          close: s.close,
          high: isFinite(s.high) ? s.high : s.close,
          low: isFinite(s.low) ? s.low : s.close,
          lastDate: s.date,
        });
      } else {
        existing.close = s.close;
        existing.lastDate = s.date;
        if (isFinite(s.high)) existing.high = Math.max(existing.high, s.high);
        if (isFinite(s.low)) existing.low = Math.min(existing.low, s.low);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.date - b.date);
  }

  function drawKLine() {
    const showPoints = els.klineShowPoints ? els.klineShowPoints.checked : true;
    renderKlineChart(
      klineCanvas,
      klineStatus,
      pState.series,
      pState.klineGran,
      showPoints ? pState.klineBuyDates : [],
      [],
      fmt,
      pState.klineView
    );
    if (klineStatus && pState.series.length) {
      klineStatus.textContent += showPoints
        ? IS_EN ? " · B marks buy points" : " · B 为买入点"
        : "";
    }
  }

  function klineCandleCount() {
    if (!pState.series.length) return 0;
    return aggregateCandles(pState.series).length;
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
    let newEnd = newStart + newRange - 1;
    if (newStart <= 0 && newEnd >= total - 1) {
      pState.klineView = null;
    } else {
      pState.klineView = { start: newStart, end: newEnd };
    }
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
    if (newStart <= 0 && newEnd >= total - 1) {
      pState.klineView = null;
    } else {
      pState.klineView = { start: newStart, end: newEnd };
    }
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
        const active = b.dataset.gran === gran;
        b.classList.toggle("is-active", active);
      });
      drawKLine();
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
}
