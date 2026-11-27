/**
 * ============================================================
 * K线渲染与手势（kline-render.js）
 * renderKlineChart：Canvas 蜡烛图绘制（日/周/年聚合、视口缩放、
 * 买入/止盈/爆仓标记、全屏退出按钮、悬停十字光标 + OHLC 读数）。
 * 视觉风格参考单文件 ECharts 杠杆图（MA5/MA10/MA20 叠加、虚线浅网格、
 * 精致十字光标），DCA / 马丁 / 网格 / 杠杆 共用，一处改动全部生效。
 * 悬停十字光标读数见 kline-hover.js（drawKlineHover）；手势交互见
 * kline-gestures.js（attachKlineGestures）。拆分仅为控制单文件行数。
 * ============================================================
 */
// K线全屏时画布内"退出全屏"按钮的命中区域（由 renderKlineChart 绘制并记录）
let klineFullscreenBtnRect = null;
// 每个画布最近一次渲染的场景（供悬停十字光标复用，避免重复传参）
const klineSceneMap = new WeakMap();

function rrPath(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ====== K线渲染（DCA / 马丁 / 网格 / 杠杆 共用） ======
// extraMarkers: [{ date, label, color, below, vline }]
// view: { start, end } 视口索引区间，null = 全览
// gridLines: 网格交易使用的水平价格线数组（升序，可含基准价）
// hoverIndex / hoverY：悬停十字光标的可见局部索引与画布内 Y（CSS 像素）
function renderKlineChart(
  canvas,
  statusEl,
  series,
  gran,
  buyDates,
  extraMarkers,
  fmt,
  view,
  gridLines,
  hoverIndex,
  hoverY
) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const pixelRatio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const displayWidth = rect.width || canvas.clientWidth || 900;
  const displayHeight = rect.height || canvas.clientHeight || 300;
  if (!displayWidth || !displayHeight) return;
  // 仅在尺寸变化时重置画布，避免悬停重绘时整帧清空造成闪烁
  const newW = Math.round(displayWidth * pixelRatio);
  const newH = Math.round(displayHeight * pixelRatio);
  if (canvas.width !== newW || canvas.height !== newH) {
    canvas.width = newW;
    canvas.height = newH;
  }
  if (ctx.resetTransform) ctx.resetTransform();
  ctx.scale(pixelRatio, pixelRatio);

  const css = getComputedStyle(document.body);
  const surface = css.getPropertyValue("--surface") || "#0b1220";
  const upColor = css.getPropertyValue("--up") || "#22c55e";
  const downColor = css.getPropertyValue("--down") || "#ef4444";
  const textColor = css.getPropertyValue("--muted") || "#9ca3af";
  const borderColor = css.getPropertyValue("--border") || "#1f2937";
  const isDark = !document.documentElement.getAttribute("data-theme");
  // 浅网格（参考 ECharts splitLine 虚线）
  const gridColor = isDark ? "rgba(148,163,184,0.14)" : "rgba(100,116,139,0.20)";
  const maColors = { ma5: "#f59e0b", ma10: "#06b6d4", ma20: "#a78bfa" };

  ctx.clearRect(0, 0, displayWidth, displayHeight);
  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, displayWidth, displayHeight);

  if (!series || !series.length) {
    if (statusEl) statusEl.textContent = "";
    return;
  }

  function granKey(date) {
    if (gran === "week") {
      const d = new Date(date);
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1);
      return new Date(d.getFullYear(), d.getMonth(), diff);
    }
    if (gran === "year") {
      return new Date(date.getFullYear(), 0, 1);
    }
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  const map = new Map();
  for (const s of series) {
    if (!s || !s.date || !isFinite(s.close)) continue;
    const key = granKey(s.date);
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
  const candles = Array.from(map.values()).sort((a, b) => a.date - b.date);
  if (!candles.length) return;

  // 视口：左右留白防日期截断
  const sideGap = 38;
  const padding = { top: 20, right: sideGap + 16, bottom: 30, left: sideGap + 64 };
  const plotW = Math.max(10, displayWidth - padding.left - padding.right);
  const plotH = Math.max(10, displayHeight - padding.top - padding.bottom);

  let viewStart = 0;
  let viewEnd = candles.length - 1;
  if (view) {
    viewStart = Math.max(0, Math.min(candles.length - 1, view.start));
    viewEnd = Math.max(viewStart, Math.min(candles.length - 1, view.end));
  }
  const visible = candles.slice(viewStart, viewEnd + 1);

  const minLow = Math.min(...visible.map((c) => c.low));
  const maxHigh = Math.max(...visible.map((c) => c.high));
  const pad = (maxHigh - minLow) * 0.06 || maxHigh * 0.06 || 1;
  const yMin = minLow - pad;
  const yMax = maxHigh + pad;
  const span = Math.max(1e-9, yMax - yMin);
  const xStep = visible.length > 1 ? plotW / (visible.length - 1) : plotW;
  const bodyW = Math.max(2, Math.min(14, xStep * 0.62));

  const xAt = (i) => padding.left + i * xStep;
  const yAt = (v) => padding.top + (1 - (v - yMin) / span) * plotH;

  // ====== 浅虚线网格 + Y 轴价格标签（参考 ECharts splitLine 虚线） ======
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  const gridCount = 4;
  for (let i = 0; i <= gridCount; i++) {
    const y = padding.top + (plotH / gridCount) * i;
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + plotW, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = textColor;
  ctx.font = "11px system-ui";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= gridCount; i++) {
    const v = yMax - ((yMax - yMin) / gridCount) * i;
    const label = Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + "k" : fmt(v, 2);
    ctx.fillText(label, padding.left - 8, padding.top + (plotH / gridCount) * i);
  }

  // 买入点标记集（按K线聚合键）
  const buySet = new Set();
  for (const d of buyDates || []) {
    buySet.add(granKey(new Date(d)).getTime());
  }
  const extraMap = new Map();
  for (const mk of extraMarkers || []) {
    const key = granKey(new Date(mk.date)).getTime();
    let bucket = extraMap.get(key);
    if (!bucket) {
      bucket = [];
      extraMap.set(key, bucket);
    }
    if (!bucket.some((b) => b.label === mk.label && b.vline === mk.vline)) {
      bucket.push(mk);
    }
  }

  // 网格线（水平虚线 + 右侧价格标签，画在蜡烛下层）
  const lines = gridLines || [];
  if (lines.length) {
    const lineOf = (item) =>
      item && typeof item === "object"
        ? item
        : { price: item, color: "rgba(59, 130, 246, 0.45)" };
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1;
    for (const item of lines) {
      const { price: lp, color: lc } = lineOf(item);
      const y = yAt(lp);
      if (y < padding.top - 2 || y > padding.top + plotH + 2) continue;
      ctx.strokeStyle = lc;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(padding.left + plotW, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.font = "10px system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    let prevLabelY = -Infinity;
    for (const item of lines) {
      const { price: lp, color: lc } = lineOf(item);
      const y = yAt(lp);
      if (y < padding.top || y > padding.top + plotH) continue;
      if (Math.abs(y - prevLabelY) < 14) continue;
      prevLabelY = y;
      ctx.fillStyle = lc;
      ctx.fillText(fmt(lp, 4), padding.left + plotW + 4, y);
    }
    ctx.restore();
  }

  // ====== 蜡烛 + 标记 ======
  visible.forEach((c, i) => {
    const up = c.close >= c.open;
    const color = up ? upColor : downColor;
    const x = xAt(i);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1; // 细 Wick，干净利落（参考 ECharts borderWidth:1）
    ctx.beginPath();
    ctx.moveTo(x, yAt(c.high));
    ctx.lineTo(x, yAt(c.low));
    ctx.stroke();
    const openY = yAt(c.open);
    const closeY = yAt(c.close);
    const bodyTop = Math.min(openY, closeY);
    const bodyH = Math.max(1, Math.abs(openY - closeY));
    ctx.fillRect(x - bodyW / 2, bodyTop, bodyW, bodyH);

    const mks = extraMap.get(c.date.getTime());
    if (mks && mks.length) {
      mks.forEach((mk, k) => {
        if (mk.vline) {
          ctx.save();
          ctx.strokeStyle = mk.color || "#ef4444";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(x, padding.top);
          ctx.lineTo(x, padding.top + plotH);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        const my = mk.below ? yAt(c.low) + 16 : yAt(c.high) - 12 - k * 22;
        const rad = 9;
        ctx.fillStyle = mk.color || "#ef4444";
        ctx.beginPath();
        ctx.arc(x, my, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 11px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(mk.label || "爆", x, my + 0.5);
      });
    } else if (buySet.has(c.date.getTime())) {
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(x, yAt(c.high) - 12, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("B", x, yAt(c.high) - 12);
    }
  });

  // ====== MA 均线叠加（MA5/MA10/MA20） ======
  // 关键修复：MA 数值按全序列计算（保证连续正确），但只绘制可视窗口，
  // x 用可见局部索引 k - viewStart，缩放时与蜡烛严格对齐、不再偏移。
  function drawMA(period, color, lw) {
    if (candles.length < period) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    let started = false;
    for (let k = viewStart; k <= viewEnd; k++) {
      if (k < period - 1) continue;
      let sum = 0;
      for (let j = 0; j < period; j++) sum += candles[k - j].close;
      const y = yAt(sum / period);
      const x = xAt(k - viewStart);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  drawMA(5, maColors.ma5, 1);
  drawMA(10, maColors.ma10, 1);
  drawMA(20, maColors.ma20, 1.2);

  // ====== 最新价虚线 + 右侧标签（精致胶囊） ======
  const lastC = candles[candles.length - 1];
  if (lastC) {
    const lastY = yAt(lastC.close);
    ctx.save();
    ctx.strokeStyle = lastC.close >= lastC.open ? upColor : downColor;
    ctx.globalAlpha = 0.5;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding.left, lastY);
    ctx.lineTo(padding.left + plotW, lastY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const tagW = 58;
    ctx.fillStyle = lastC.close >= lastC.open ? upColor : downColor;
    rrPath(ctx, padding.left + plotW + 2, lastY - 9, tagW, 18, 5);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 10px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fmt(lastC.close, 2), padding.left + plotW + 2 + tagW / 2, lastY);
    ctx.restore();
  }

  // ====== MA 图例（左上角，参考 ECharts legend 紧凑排版） ======
  if (candles.length >= 5) {
    ctx.save();
    ctx.font = "10px system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    let lx = padding.left + 4;
    const ly = padding.top + 8;
    const legend = [
      ["MA5", maColors.ma5],
      ["MA10", maColors.ma10],
      ["MA20", maColors.ma20],
    ];
    for (const [t, c] of legend) {
      ctx.strokeStyle = c;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 12, ly);
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.fillText(t, lx + 16, ly);
      lx += ctx.measureText(t).width + 30;
    }
    ctx.restore();
  }

  // ====== 悬停十字光标 + OHLC/MA 读数（见 kline-hover.js drawKlineHover） ======
  drawKlineHover({
    ctx, hoverIndex, hoverY, visible, viewStart,
    padLeft: padding.left, padTop: padding.top, plotW, plotH,
    xAt, yAt, yMin, span,
    upColor, downColor, textColor, borderColor, isDark, maColors,
    candles, fmt, fmtDateLocal, displayHeight,
  });

  // X 轴日期（按可用宽度自适应标签数量 + 碰撞跳过）
  ctx.fillStyle = textColor;
  ctx.font = "11px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const isCompact = (window.innerWidth || 900) < 768;
  const axisMinGap = isCompact ? 58 : 92;
  const maxLabels = Math.max(2, Math.floor(plotW / axisMinGap));
  const labelCount = Math.min(visible.length, Math.min(isCompact ? 6 : 12, maxLabels));
  let prevLabelRight = -Infinity;
  for (let i = 0; i < labelCount; i++) {
    const idx = Math.floor((visible.length - 1) * (i / Math.max(1, labelCount - 1)));
    const c = visible[idx];
    let label;
    if (gran === "year") {
      label = String(c.date.getFullYear());
    } else if (gran === "week") {
      label = `${c.date.getMonth() + 1}/${c.date.getDate()}`;
    } else if (isCompact) {
      label = `${c.date.getMonth() + 1}/${c.date.getDate()}`;
    } else {
      label = fmtDateLocal(c.lastDate || c.date);
    }
    const x = xAt(idx);
    const labelW = ctx.measureText(label).width;
    if (x - labelW / 2 < prevLabelRight + 8) continue;
    prevLabelRight = x + labelW / 2;
    ctx.fillText(label, x, displayHeight - 10);
  }
  if (statusEl) {
    const shown = IS_EN
      ? `${visible.length} of ${candles.length} candles`
      : `显示 ${visible.length} / ${candles.length} 根K线`;
    statusEl.textContent = shown;
  }

  // 全屏模式下：画布右下角绘制"退出全屏"按钮
  if (document.fullscreenElement === canvas) {
    const label = IS_EN ? "⛶ Exit Fullscreen" : "⛶ 退出全屏";
    const bw = 130;
    const bh = 32;
    const bx = displayWidth - bw - 14;
    const by = displayHeight - bh - 44;
    klineFullscreenBtnRect = { x: bx, y: by, w: bw, h: bh };
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    rrPath(ctx, bx, by, bw, bh, 16);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#e5e7eb";
    ctx.font = "12px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, bx + bw / 2, by + bh / 2 + 0.5);
    ctx.restore();
  } else {
    klineFullscreenBtnRect = null;
  }

  // ====== 记录场景 + 绑定悬停十字光标（每个画布仅绑一次） ======
  klineSceneMap.set(canvas, {
    statusEl,
    series,
    gran,
    buyDates,
    extraMarkers,
    fmt,
    view,
    gridLines,
    geom: {
      padLeft: padding.left,
      padTop: padding.top,
      plotW,
      plotH,
      xStep,
      visibleLen: visible.length,
    },
  });
  if (!canvas._klineHoverBound) {
    canvas._klineHoverBound = true;
    canvas.addEventListener("mousemove", (e) => {
      const sc = klineSceneMap.get(canvas);
      if (!sc) return;
      if (canvas.classList.contains("dragging")) return; // 拖动平移时不画十字光标
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      const g = sc.geom;
      let idx = Math.round((mx - g.padLeft) / g.xStep);
      idx = Math.max(0, Math.min(g.visibleLen - 1, idx));
      const hy = Math.max(g.padTop, Math.min(g.padTop + g.plotH, my));
      if (canvas._klineRaf) cancelAnimationFrame(canvas._klineRaf);
      canvas._klineRaf = requestAnimationFrame(() => {
        canvas._klineRaf = null;
        const s = klineSceneMap.get(canvas);
        if (!s) return;
        renderKlineChart(
          canvas, s.statusEl, s.series, s.gran, s.buyDates, s.extraMarkers, s.fmt, s.view, s.gridLines, idx, hy
        );
      });
    });
    canvas.addEventListener("mouseleave", () => {
      if (canvas._klineRaf) cancelAnimationFrame(canvas._klineRaf);
      const s = klineSceneMap.get(canvas);
      if (s) {
        renderKlineChart(canvas, s.statusEl, s.series, s.gran, s.buyDates, s.extraMarkers, s.fmt, s.view, s.gridLines);
      }
    });
  }
}

// 手势交互 attachKlineGestures（滚轮缩放 / 拖动平移 / 双指捏合）已抽离至 kline-gestures.js
