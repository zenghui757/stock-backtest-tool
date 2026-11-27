/**
 * ============================================================
 * 资金走势图主绘制（dca-chart-render.js）
 * renderChartLines(engine, rangeOverride)：累计投入/持仓市值双曲线
 * Canvas 渲染（采样、动画进度、悬停十字线与提示框）。
 * engine 由 dcaSetupChart（dca-chart.js）构造并提供全部状态。
 * ============================================================
 */
function renderChartLines(engine, rangeOverride = null) {
  const { chartSeries, canvas, statusEl, legendEl, tooltipEl, fmt } = engine;
  const ctx = engine.ctx;
  if (!ctx || !canvas) return;
  engine.updateLegend();
  if (!engine.data.length) {
    engine.clear();
    engine.samplePoints = [];
    if (tooltipEl) tooltipEl.hidden = true;
    engine.setStatus(engine.getStatusMessage(), false);
    engine.view = null;
    return;
  }

  let axisSeriesEntries = Object.entries(chartSeries).filter(
    ([, cfg]) => (cfg.targetAlpha ?? 0) > 0.01
  );
  if (!axisSeriesEntries.length) {
    axisSeriesEntries = Object.entries(chartSeries).filter(
      ([, cfg]) => Math.max(cfg.alpha ?? 0, cfg.targetAlpha ?? 0) > 0.01
    );
  }
  if (!axisSeriesEntries.length) {
    engine.clear();
    engine.samplePoints = [];
    if (tooltipEl) tooltipEl.hidden = true;
    engine.setStatus(TEXT.chartNeedSeries, false);
    engine.view = null;
    return;
  }

  let drawSeriesEntries = Object.entries(chartSeries).filter(
    ([, cfg]) => Math.max(cfg.alpha ?? 0, cfg.targetAlpha ?? 0) > 0.01
  );
  if (!drawSeriesEntries.length) {
    drawSeriesEntries = axisSeriesEntries;
  }

  engine.setStatus(engine.getStatusMessage(), false);

  engine.resize();
  const width = canvas.width / engine.pixelRatio;
  const height = canvas.height / engine.pixelRatio;
  const surface =
    getComputedStyle(document.body).getPropertyValue("--surface") || "#0b1220";

  ctx.save();
  if (ctx.resetTransform) ctx.resetTransform();
  ctx.scale(engine.pixelRatio, engine.pixelRatio);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, width, height);

  const sideGap = 38;
  const padding = { top: 16, right: sideGap + 16, bottom: 32, left: sideGap + 60 };
  const plotW = Math.max(10, width - padding.left - padding.right);
  const plotH = Math.max(10, height - padding.top - padding.bottom);

  const allPoints = engine.data
    .map((entry) => ({ entry, date: entry.date.getTime() }))
    .filter(
      (p) =>
        Number.isFinite(p.entry.cumulativeInvested) &&
        Number.isFinite(p.entry.positionValue)
    );
  if (!allPoints.length) {
    engine.clear();
    engine.samplePoints = [];
    if (tooltipEl) tooltipEl.hidden = true;
    engine.setStatus(TEXT.chartNoValidValues, false);
    engine.view = null;
    return;
  }
  let viewport = engine.getViewportIndices(allPoints.length);
  let points = allPoints.slice(viewport.start, viewport.end + 1);
  if (!points.length) {
    engine.viewport = null;
    viewport = { start: 0, end: allPoints.length - 1 };
    points = allPoints.slice();
  }
  const { start, end } = viewport;

  const maxPoints = Math.max(Math.floor(plotW / 14), 24);
  let sampled = points;
  if (points.length > maxPoints) {
    const step = Math.ceil(points.length / maxPoints);
    sampled = [];
    for (let i = 0; i < points.length; i += step) {
      sampled.push(points[i]);
    }
    if (sampled.at(-1)?.date !== points.at(-1)?.date) {
      sampled.push(points.at(-1));
    }
  }
  if (!sampled.length) {
    engine.clear();
    engine.samplePoints = [];
    if (tooltipEl) tooltipEl.hidden = true;
    engine.setStatus(TEXT.chartNoValidValues, false);
    engine.view = null;
    return;
  }

  const minDate = sampled[0].date;
  const lastPoint = sampled.at(-1);
  const maxDate = lastPoint.date === minDate ? minDate + 86400000 : lastPoint.date;

  const valueList = sampled.flatMap((p) =>
    axisSeriesEntries.map(([, cfg]) => p.entry[cfg.key])
  );
  const sanitizedValues = valueList.filter((v) => Number.isFinite(v));
  if (!sanitizedValues.length) {
    engine.clear();
    engine.samplePoints = [];
    if (tooltipEl) tooltipEl.hidden = true;
    engine.setStatus(TEXT.chartNoValidValues, false);
    engine.view = null;
    return;
  }
  const maxValue = Math.max(...sanitizedValues);
  const minValue = Math.min(...sanitizedValues);
  const valuePadding =
    (maxValue - minValue) * 0.08 || Math.max(maxValue, 1) * 0.08;
  const targetYMin = Math.max(0, minValue - valuePadding);
  const targetYMax = maxValue + valuePadding;
  let drawYMin = rangeOverride?.yMin ?? targetYMin;
  let drawYMax = rangeOverride?.yMax ?? targetYMax;
  if (!(drawYMax > drawYMin)) {
    const center = (drawYMax + drawYMin) / 2;
    const delta = Math.max(1, targetYMax || 1) * 0.01;
    drawYMin = center - delta;
    drawYMax = center + delta;
  }
  const dateSpan = Math.max(1, maxDate - minDate);
  const valueSpan = Math.max(1e-6, drawYMax - drawYMin);

  const xScale = (x) => padding.left + ((x - minDate) / dateSpan) * plotW;
  const yScale = (y) => padding.top + (1 - (y - drawYMin) / valueSpan) * plotH;

  ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const gridCount = 4;
  for (let i = 0; i <= gridCount; i++) {
    const y = padding.top + (plotH / gridCount) * i;
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + plotW, y);
  }
  ctx.stroke();

  const textColor =
    getComputedStyle(document.body).getPropertyValue("--muted") ||
    "rgba(148, 163, 184, 0.8)";
  ctx.fillStyle = textColor;
  ctx.font = "12px system-ui";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= gridCount; i++) {
    const value = drawYMax - ((drawYMax - drawYMin) / gridCount) * i;
    const y = padding.top + (plotH / gridCount) * i;
    ctx.fillText(fmt(value, 0), 8, y);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const isCompact =
    (window.innerWidth || document.documentElement.clientWidth || 0) < 768;
  if (isCompact) {
    ctx.font =
      "12px -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";
  }
  // 按可用宽度自适应标签数量 + 碰撞跳过，避免窄屏/缩放视图时间标签重叠
  const axisMinGap = isCompact ? 54 : 88;
  const maxLabels = Math.max(2, Math.floor(plotW / axisMinGap));
  const labelCount = Math.min(sampled.length, Math.min(isCompact ? 6 : 10, maxLabels));
  let prevLabelRight = -Infinity;
  for (let i = 0; i < labelCount; i++) {
    const idx = Math.floor((sampled.length - 1) * (i / Math.max(1, labelCount - 1)));
    const p = sampled[idx];
    const label = engine.formatAxisDateLabel(new Date(p.date), isCompact);
    const x = xScale(p.date);
    const labelW = ctx.measureText(label).width;
    if (x - labelW / 2 < prevLabelRight + 8) continue; // 与前一个标签重叠则跳过
    prevLabelRight = x + labelW / 2;
    ctx.fillText(label, x, height - 12);
  }

  const samplePoints = sampled.map((p) => {
    const x = xScale(p.date);
    const seriesPixels = {};
    drawSeriesEntries.forEach(([id, cfg]) => {
      seriesPixels[id] = yScale(p.entry[cfg.key]);
    });
    return { x, entry: p.entry, seriesPixels };
  });
  engine.samplePoints = samplePoints;
  engine.view = {
    sampled,
    minDate,
    maxDate,
    targetYMin,
    targetYMax,
    lastDrawYMin: drawYMin,
    lastDrawYMax: drawYMax,
    padding,
    plotW,
    plotH,
    startIndex: start,
    endIndex: end,
    fullStartIndex: 0,
    fullEndIndex: allPoints.length - 1,
    visiblePoints: points.length,
  };
  if (
    engine.hoverIndex !== null &&
    (engine.hoverIndex < 0 || engine.hoverIndex >= engine.samplePoints.length)
  ) {
    engine.hoverIndex = engine.samplePoints.length
      ? Math.min(engine.hoverIndex, engine.samplePoints.length - 1)
      : null;
  }

  const drawSeries = (seriesId, cfg) => {
    const alpha = cfg.alpha ?? cfg.targetAlpha;
    if (alpha <= 0.01) return;
    const color = engine.resolveColor(cfg);
    const progress = cfg.progress ?? cfg.targetProgress;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    const totalSegments = Math.max(1, sampled.length - 1);
    const limit = progress * totalSegments;
    sampled.forEach((p, index) => {
      const x = xScale(p.date);
      const y = yScale(p.entry[cfg.key]);
      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        const segmentIndex = index - 1;
        if (segmentIndex + 1 <= limit) {
          ctx.lineTo(x, y);
        } else {
          const prev = sampled[index - 1];
          const remaining = limit - segmentIndex;
          if (remaining > 0) {
            const prevX = xScale(prev.date);
            const prevY = yScale(prev.entry[cfg.key]);
            const interpX = prevX + (x - prevX) * remaining;
            const interpY = prevY + (y - prevY) * remaining;
            ctx.lineTo(interpX, interpY);
          }
        }
      }
    });
    ctx.stroke();

    const pointRadius = 2.3;
    const innerRadius = Math.max(0.5, pointRadius - 1.2);
    const drawHollowPoint = (px, py) => {
      ctx.beginPath();
      ctx.fillStyle = surface;
      ctx.arc(px, py, innerRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.arc(px, py, pointRadius, 0, Math.PI * 2);
      ctx.stroke();
    };
    sampled.forEach((p, index) => {
      const segmentIndex = index - 1;
      if (index === 0 || segmentIndex + 1 <= limit) {
        const x = xScale(p.date);
        const y = yScale(p.entry[cfg.key]);
        drawHollowPoint(x, y);
      } else if (segmentIndex > -1) {
        const prev = sampled[index - 1];
        const remaining = limit - segmentIndex;
        if (remaining > 0) {
          const prevX = xScale(prev.date);
          const prevY = yScale(prev.entry[cfg.key]);
          const x = prevX + (xScale(p.date) - prevX) * remaining;
          const y = prevY + (yScale(p.entry[cfg.key]) - prevY) * remaining;
          drawHollowPoint(x, y);
        }
      }
    });
    ctx.restore();
  };

  drawSeriesEntries.forEach(([id, cfg]) => drawSeries(id, cfg));

  let tooltipShown = false;
  if (
    tooltipEl &&
    engine.hoverIndex !== null &&
    engine.samplePoints[engine.hoverIndex]
  ) {
    const hover = engine.samplePoints[engine.hoverIndex];
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hover.x, padding.top);
    ctx.lineTo(hover.x, padding.top + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    drawSeriesEntries.forEach(([id, cfg]) => {
      const y = hover.seriesPixels[id];
      if (typeof y !== "number") return;
      const alpha = cfg.alpha ?? cfg.targetAlpha;
      if (alpha <= 0.01) return;
      const color = engine.resolveColor(cfg);
      ctx.fillStyle = surface;
      ctx.beginPath();
      ctx.arc(hover.x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.arc(hover.x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hover.x, y, 2.8, 0, Math.PI * 2);
      ctx.stroke();
    });

    const lines = [`${TEXT.tooltipDate}：${fmtDateLocal(hover.entry.date)}`];
    drawSeriesEntries.forEach(([id, cfg]) => {
      const alpha = cfg.alpha ?? cfg.targetAlpha;
      if (alpha <= 0.01) return;
      lines.push(
        `${cfg.label}：${numberFmt2.format(hover.entry[cfg.key])}${TEXT.currencySuffix}`
      );
    });
    const profit = Number.isFinite(hover.entry.profit)
      ? hover.entry.profit
      : hover.entry.positionValue - hover.entry.cumulativeInvested;
    lines.push(`${TEXT.tooltipProfit}：${numberFmt2.format(profit)}${TEXT.currencySuffix}`);

    tooltipEl.hidden = false;
    tooltipEl.innerHTML = lines.join("<br/>");
    tooltipEl.style.opacity = "1";

    const tooltipWidth = tooltipEl.offsetWidth || 200;
    const tooltipHeight = tooltipEl.offsetHeight || 100;
    const canvasLeft = canvas.offsetLeft;
    const canvasTop = canvas.offsetTop;
    const minLeft = canvasLeft + padding.left + 8;
    const maxLeft = canvasLeft + padding.left + plotW - tooltipWidth - 8;
    const hoverYValues = drawSeriesEntries
      .map(([id]) => hover.seriesPixels[id])
      .filter((value) => typeof value === "number");
    const hoverY =
      hoverYValues.length > 0
        ? hoverYValues.reduce((sum, value) => sum + value, 0) / hoverYValues.length
        : padding.top + plotH / 2;
    const preferLeft = hover.x > padding.left + plotW * 0.6;
    const gap = 16;
    let placement = preferLeft ? "left" : "right";
    let left = preferLeft
      ? canvasLeft + hover.x - tooltipWidth - gap
      : canvasLeft + hover.x + gap;
    if (preferLeft && left < minLeft) {
      left = canvasLeft + hover.x + gap;
      placement = "right";
    } else if (!preferLeft && left > maxLeft) {
      left = canvasLeft + hover.x - tooltipWidth - gap;
      placement = "left";
    }
    left = Math.min(Math.max(left, minLeft), maxLeft);
    const maxTop = canvasTop + padding.top + plotH - tooltipHeight - 8;
    const minTop = canvasTop + padding.top + 8;
    let top = canvasTop + hoverY - tooltipHeight - 12;
    if (top < minTop) {
      top = canvasTop + hoverY + 12;
      if (top > maxTop) top = maxTop;
    }
    top = Math.min(Math.max(top, minTop), maxTop);
    tooltipEl.style.left = `${left}px`;
    tooltipEl.style.top = `${top}px`;
    const offsetX = placement === "left" ? -6 : 6;
    const verticalRef = canvasTop + hoverY;
    const placedAbove = top + tooltipHeight < verticalRef;
    const offsetY = placedAbove ? -6 : 6;
    tooltipEl.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
    tooltipShown = true;
  }
  if (tooltipEl && !tooltipShown) {
    tooltipEl.style.opacity = "0";
    tooltipEl.style.transform = "translate(0px, 0px)";
    tooltipEl.hidden = true;
  }

  ctx.restore();
}
