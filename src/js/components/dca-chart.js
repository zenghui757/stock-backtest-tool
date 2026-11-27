/**
 * ============================================================
 * 资金走势图引擎（dca-chart.js，定投面板专用）
 * dcaSetupChart(panel)：构造 chart 引擎对象并挂到 panel.chart。
 * 状态：data / viewport / hoverIndex / view / animation / samplePoints / ctx。
 * 主绘制逻辑见 dca-chart-render.js（renderChartLines）。
 * ============================================================
 */
function dcaSetupChart(panel) {
  const { pState, els } = panel;
  const chartCanvas = els.chartCanvas;
  const chartStatus = els.chartStatus;
  const chartLegend = els.chartLegend;
  const chartTooltip = els.chartTooltip;

  const chartSeries = {
    invested: {
      key: "cumulativeInvested",
      label: TEXT.tableInvested,
      colorVar: "--accent-alt",
      fallback: "#3b82f6",
      alpha: 1,
      targetAlpha: 1,
      progress: 1,
      targetProgress: 1,
    },
    value: {
      key: "positionValue",
      label: TEXT.tablePositionValue,
      colorVar: "--accent",
      fallback: "#22c55e",
      alpha: 1,
      targetAlpha: 1,
      progress: 1,
      targetProgress: 1,
    },
    lump: {
      key: "lumpValue",
      label: TEXT.legendLump,
      colorVar: "",
      fallback: "#8b5cf6",
      alpha: 1,
      targetAlpha: 1,
      progress: 1,
      targetProgress: 1,
    },
  };
  const MIN_VISIBLE_POINT_COUNT = 8;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const engine = {
    chartSeries,
    canvas: chartCanvas,
    statusEl: chartStatus,
    legendEl: chartLegend,
    tooltipEl: chartTooltip,
    fmt: panel.fmt,
    ctx: chartCanvas ? chartCanvas.getContext("2d") : null,
    pixelRatio: 1,
    data: [],
    viewport: null,
    hoverIndex: null,
    view: null,
    animation: null,
    animFrame: null,
    samplePoints: [],
  };
  engine.setStatus = (text, persist = true) => panel.setChartStatus(text, persist);
  engine.getStatusMessage = () => pState.chartStatusMessage;

  function resize() {
    if (!chartCanvas || !engine.ctx) return;
    engine.pixelRatio = window.devicePixelRatio || 1;
    const rect = chartCanvas.getBoundingClientRect();
    const displayWidth = rect.width || chartCanvas.clientWidth || chartCanvas.width || 0;
    const displayHeight = rect.height || chartCanvas.clientHeight || chartCanvas.height || 0;
    if (!displayWidth || !displayHeight) return;
    chartCanvas.width = displayWidth * engine.pixelRatio;
    chartCanvas.height = displayHeight * engine.pixelRatio;
    if (engine.ctx.resetTransform) engine.ctx.resetTransform();
    engine.ctx.scale(engine.pixelRatio, engine.pixelRatio);
  }

  function stopAnimation() {
    if (engine.animFrame) {
      cancelAnimationFrame(engine.animFrame);
      engine.animFrame = null;
    }
    engine.animation = null;
  }

  function getViewportIndices(length) {
    if (!length) {
      engine.viewport = null;
      return { start: 0, end: -1 };
    }
    if (!engine.viewport) {
      return { start: 0, end: length - 1 };
    }
    let start = Math.max(0, Math.min(length - 1, Math.round(engine.viewport.start)));
    let end = Math.max(start, Math.min(length - 1, Math.round(engine.viewport.end)));
    if (end - start + 1 >= length) {
      engine.viewport = null;
      return { start: 0, end: length - 1 };
    }
    if (engine.viewport.start !== start || engine.viewport.end !== end) {
      engine.viewport = { start, end };
    }
    return { start, end };
  }

  function getMinVisiblePoints() {
    if (!engine.data.length) return 0;
    return Math.min(MIN_VISIBLE_POINT_COUNT, engine.data.length);
  }

  function clear() {
    if (!engine.ctx || !chartCanvas) return;
    resize();
    const width = chartCanvas.width / engine.pixelRatio;
    const height = chartCanvas.height / engine.pixelRatio;
    const surface =
      getComputedStyle(document.body).getPropertyValue("--surface") || "#0b1220";
    engine.ctx.save();
    if (engine.ctx.resetTransform) engine.ctx.resetTransform();
    engine.ctx.scale(engine.pixelRatio, engine.pixelRatio);
    engine.ctx.clearRect(0, 0, width, height);
    engine.ctx.fillStyle = surface;
    engine.ctx.fillRect(0, 0, width, height);
    engine.ctx.restore();
  }

  function setData(entries) {
    engine.data = Array.isArray(entries)
      ? entries
          .slice()
          .filter((item) => item && item.date)
          .sort((a, b) => new Date(a.date) - new Date(b.date))
      : [];
    engine.viewport = null;
    engine.hoverIndex = null;
    engine.view = null;
    stopAnimation();
    Object.values(chartSeries).forEach((cfg) => {
      cfg.alpha = cfg.targetAlpha;
      cfg.progress = cfg.targetProgress = 1;
    });
    engine.render();
  }

  function resolveColor(series) {
    const val = getComputedStyle(document.body).getPropertyValue(series.colorVar) || series.fallback;
    const trimmed = val && val.trim();
    return trimmed || series.fallback;
  }

  function formatAxisDateLabel(dateObj, isCompact = false) {
    if (!dateObj || Number.isNaN(dateObj.getTime())) return "";
    if (isCompact) {
      const y = String(dateObj.getFullYear()).slice(-2);
      const m = String(dateObj.getMonth() + 1).padStart(2, "0");
      return `${y}/${m}`;
    }
    return fmtDateLocal(dateObj);
  }

  function updateLegend() {
    if (!chartLegend) return;
    chartLegend.querySelectorAll(".legend-item").forEach((btn) => {
      const id = btn.dataset.series;
      const cfg = chartSeries[id];
      const isActive = cfg ? cfg.targetAlpha > 0.01 : false;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
  }

  if (chartTooltip) chartTooltip.hidden = true;

  function animate(previousRange = null) {
    if (!engine.view) return;
    if (engine.animFrame) cancelAnimationFrame(engine.animFrame);
    const fromYMin = previousRange?.yMin ?? engine.view.targetYMin;
    const fromYMax = previousRange?.yMax ?? engine.view.targetYMax;
    const toYMin = engine.view.targetYMin;
    const toYMax = engine.view.targetYMax;
    const fromAlphas = Object.fromEntries(
      Object.entries(chartSeries).map(([id, cfg]) => [id, cfg.alpha ?? cfg.targetAlpha])
    );
    const toAlphas = Object.fromEntries(
      Object.entries(chartSeries).map(([id, cfg]) => [id, cfg.targetAlpha])
    );
    engine.animation = {
      start: performance.now(),
      duration: 700,
      fromYMin,
      fromYMax,
      toYMin,
      toYMax,
      fromAlphas,
      toAlphas,
      fromProgress: Object.fromEntries(
        Object.entries(chartSeries).map(([id, cfg]) => [id, cfg.progress ?? cfg.targetProgress])
      ),
      toProgress: Object.fromEntries(
        Object.entries(chartSeries).map(([id, cfg]) => [id, cfg.targetProgress])
      ),
    };

    const noAlphaChange = Object.keys(chartSeries).every((id) => {
      const from = fromAlphas[id];
      const to = toAlphas[id];
      return Math.abs(from - to) < 0.01;
    });
    const noProgressChange = Object.keys(chartSeries).every((id) => {
      const from = engine.animation.fromProgress[id];
      const to = engine.animation.toProgress[id];
      return Math.abs(from - to) < 0.01;
    });
    if (
      Math.abs(fromYMin - toYMin) < 1e-6 &&
      Math.abs(fromYMax - toYMax) < 1e-6 &&
      noAlphaChange &&
      noProgressChange
    ) {
      Object.values(chartSeries).forEach((cfg) => {
        cfg.alpha = cfg.targetAlpha;
        cfg.progress = cfg.targetProgress;
      });
      engine.animation = null;
      engine.render();
      return;
    }

    const step = (now) => {
      if (!engine.animation) return;
      const t = Math.min(1, (now - engine.animation.start) / engine.animation.duration);
      const eased = easeOutCubic(t);
      Object.entries(chartSeries).forEach(([id, cfg]) => {
        const from = engine.animation.fromAlphas[id];
        const to = engine.animation.toAlphas[id];
        cfg.alpha = from + (to - from) * eased;
        const fromProg = engine.animation.fromProgress[id];
        const toProg = engine.animation.toProgress[id];
        cfg.progress = fromProg + (toProg - fromProg) * eased;
      });
      const yMin =
        engine.animation.fromYMin + (engine.animation.toYMin - engine.animation.fromYMin) * eased;
      const yMax =
        engine.animation.fromYMax + (engine.animation.toYMax - engine.animation.fromYMax) * eased;
      engine.render({ yMin, yMax });
      if (t < 1) {
        engine.animFrame = requestAnimationFrame(step);
      } else {
        Object.values(chartSeries).forEach((cfg) => {
          cfg.alpha = cfg.targetAlpha;
          cfg.progress = cfg.targetProgress;
        });
        engine.animation = null;
        engine.animFrame = null;
        engine.render();
      }
    };
    engine.animFrame = requestAnimationFrame(step);
  }

  function handleWheel(event) {
    if (!chartCanvas || !engine.view || !engine.data.length) return;
    const { padding, plotW, startIndex, endIndex, fullStartIndex, fullEndIndex } = engine.view;
    if (!plotW || plotW <= 0) return;
    if (fullEndIndex <= fullStartIndex) return;

    let delta = event.deltaY;
    const absX = Math.abs(event.deltaX);
    const absY = Math.abs(delta);
    if (absX > absY && !event.ctrlKey) {
      return;
    }
    if (!delta) {
      delta = absX ? event.deltaX : 0;
    }
    if (!delta) return;

    const minVisible = getMinVisiblePoints();
    const maxCount = fullEndIndex - fullStartIndex + 1;
    const currentCount = Math.max(1, endIndex - startIndex + 1);
    const minCount = Math.max(1, minVisible);

    if (delta < 0 && currentCount <= minCount) {
      return;
    }
    if (delta > 0 && currentCount >= maxCount) {
      if (engine.viewport === null) return;
      event.preventDefault();
      engine.viewport = null;
      engine.hoverIndex = null;
      stopAnimation();
      engine.render();
      return;
    }

    const zoomIn = delta < 0;
    const step = 0.03;
    const factor = zoomIn ? 1 - step : 1 + step;
    let targetCount = Math.round(currentCount * factor);
    if (zoomIn) {
      targetCount = Math.max(minCount, targetCount);
    } else {
      targetCount = Math.min(maxCount, targetCount);
      if (targetCount >= maxCount) {
        if (engine.viewport === null) return;
        event.preventDefault();
        engine.viewport = null;
        engine.hoverIndex = null;
        stopAnimation();
        engine.render();
        return;
      }
    }
    if (targetCount === currentCount) return;

    const rect = chartCanvas.getBoundingClientRect();
    const offsetX = event.clientX - rect.left - padding.left;
    const ratio = Number.isFinite(offsetX)
      ? Math.min(1, Math.max(0, offsetX / plotW))
      : 0.5;

    const availableSpan = currentCount - 1;
    const targetSpan = targetCount - 1;
    const focusIndex = startIndex + ratio * availableSpan;

    let newStart = Math.round(focusIndex - targetSpan * ratio);
    let newEnd = newStart + targetSpan;

    if (newStart < fullStartIndex) {
      newEnd += fullStartIndex - newStart;
      newStart = fullStartIndex;
    }
    if (newEnd > fullEndIndex) {
      const overflow = newEnd - fullEndIndex;
      newStart = Math.max(fullStartIndex, newStart - overflow);
      newEnd = fullEndIndex;
    }

    const visibleCount = newEnd - newStart + 1;
    if (visibleCount < minCount) {
      const deficit = minCount - visibleCount;
      newStart = Math.max(fullStartIndex, newStart - Math.ceil(deficit / 2));
      newEnd = Math.min(fullEndIndex, newEnd + Math.floor(deficit / 2));
      if (newEnd - newStart + 1 < minCount) {
        newEnd = Math.min(fullEndIndex, newStart + minCount - 1);
      }
    }
    if (newStart === startIndex && newEnd === endIndex) return;

    event.preventDefault();
    engine.viewport =
      newEnd - newStart + 1 >= maxCount
        ? null
        : { start: newStart, end: newEnd };
    engine.hoverIndex = null;
    stopAnimation();
    engine.render();
  }

  function toggleLegend(id) {
    const cfg = chartSeries[id];
    if (!cfg) return;
    const currentlyVisible = cfg.targetAlpha > 0.01;
    const visibleCount = Object.values(chartSeries).filter((s) => s.targetAlpha > 0.01).length;
    if (currentlyVisible && visibleCount <= 1) {
      return;
    }
    const prevRange = engine.view
      ? {
          yMin: engine.view.lastDrawYMin ?? engine.view.targetYMin,
          yMax: engine.view.lastDrawYMax ?? engine.view.targetYMax,
        }
      : null;
    engine.hoverIndex = null;
    cfg.targetAlpha = currentlyVisible ? 0 : 1;
    cfg.targetProgress = cfg.targetAlpha;
    engine.render(prevRange);
    engine.animate(prevRange);
  }

  function bindCanvasEvents() {
    if (!chartCanvas) return;
    chartCanvas.addEventListener("wheel", handleWheel, { passive: false });
    chartCanvas.addEventListener("dblclick", () => {
      if (!engine.data.length) return;
      if (engine.viewport === null) return;
      engine.viewport = null;
      engine.hoverIndex = null;
      stopAnimation();
      engine.render();
    });
    chartCanvas.addEventListener("mousemove", (event) => {
      if (!engine.samplePoints.length) return;
      const rect = chartCanvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      let nearestIndex = 0;
      let minDist = Infinity;
      engine.samplePoints.forEach((pt, idx) => {
        const dist = Math.abs(pt.x - x);
        if (dist < minDist) {
          minDist = dist;
          nearestIndex = idx;
        }
      });
      if (engine.hoverIndex !== nearestIndex) {
        engine.hoverIndex = nearestIndex;
        engine.render();
      }
    });
    chartCanvas.addEventListener("mouseleave", () => {
      if (engine.hoverIndex !== null) {
        engine.hoverIndex = null;
        engine.render();
      }
    });
  }

  if (chartLegend) {
    chartLegend.addEventListener("click", (event) => {
      const btn = event.target.closest(".legend-item");
      if (!btn) return;
      toggleLegend(btn.dataset.series);
    });
  }
  bindCanvasEvents();

  engine.render = (rangeOverride = null) => renderChartLines(engine, rangeOverride);
  engine.setData = setData;
  engine.animate = animate;
  engine.handleWheel = handleWheel;
  engine.updateLegend = updateLegend;
  engine.clear = clear;
  engine.resize = resize;
  engine.getViewportIndices = getViewportIndices;
  engine.resolveColor = resolveColor;
  engine.formatAxisDateLabel = formatAxisDateLabel;
  engine.onLangChange = () => {
    Object.values(chartSeries).forEach((cfg) => {
      if (cfg.key === "cumulativeInvested") cfg.label = TEXT.tableInvested;
      else if (cfg.key === "positionValue") cfg.label = TEXT.tablePositionValue;
      else if (cfg.key === "lumpValue") cfg.label = TEXT.legendLump;
    });
  };

  panel.chart = engine;
  return engine;
}
