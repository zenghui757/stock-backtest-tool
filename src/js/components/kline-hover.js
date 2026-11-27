/**
 * ============================================================
 * K线悬停十字光标 + OHLC/MA 读数（kline-hover.js）
 * drawKlineHover(H)：参考 ECharts axisPointer cross + tooltip，
 * 由 renderKlineChart 在 hoverIndex 命中时调用。H 携带绘制所需的全部上下文，
 * 避免与 kline-render.js 主函数共享闭包。maArrAt 为 MA 取值助手。
 * 与原 kline-render.js 同属一个共享渲染器，拆分仅为控制单文件行数。
 * ============================================================
 */

/** MA 取值：k < period-1 时样本不足返回 null */
function maArrAt(k, period, candles) {
  if (k < period - 1) return null;
  let s = 0;
  for (let j = 0; j < period; j++) s += candles[k - j].close;
  return s / period;
}

/**
 * 绘制悬停十字光标与右上 OHLC/涨跌%/MA 读数框。
 * @param {object} H - { ctx, hoverIndex, hoverY, visible, viewStart,
 *   padLeft, padTop, plotW, plotH, xAt, yAt, yMin, span,
 *   upColor, downColor, textColor, borderColor, isDark, maColors,
 *   candles, fmt, fmtDateLocal, displayHeight, displayWidth }
 */
function drawKlineHover(H) {
  const {
    ctx, hoverIndex, hoverY, visible, viewStart,
    padLeft, padTop, plotW, plotH, xAt, yAt, yMin, span,
    upColor, downColor, textColor, borderColor, isDark, maColors,
    candles, fmt, fmtDateLocal, displayHeight,
  } = H;
  if (!(hoverIndex != null && hoverIndex >= 0 && hoverIndex < visible.length)) return;

  const c = visible[hoverIndex];
  const gIdx = viewStart + hoverIndex;
  const cx = xAt(hoverIndex);
  const cy = Math.max(padTop, Math.min(padTop + plotH, hoverY != null ? hoverY : yAt(c.close)));
  const priceAtY = yMin + (1 - (cy - padTop) / plotH) * span;
  ctx.save();
  ctx.strokeStyle = isDark ? "rgba(148,163,184,0.55)" : "rgba(100,116,139,0.6)";
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, padTop);
  ctx.lineTo(cx, padTop + plotH);
  ctx.moveTo(padLeft, cy);
  ctx.lineTo(padLeft + plotW, cy);
  ctx.stroke();
  ctx.setLineDash([]);
  // 游标处价格标签（右侧）
  const tagW = 58;
  ctx.fillStyle = isDark ? "rgba(15,23,42,0.92)" : "rgba(255,255,255,0.96)";
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  rrPath(ctx, padLeft + plotW + 2, cy - 9, tagW, 18, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.font = "bold 10px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(fmt(priceAtY, 2), padLeft + plotW + 2 + tagW / 2, cy);
  // 收盘价圆点
  ctx.fillStyle = c.close >= c.open ? upColor : downColor;
  ctx.beginPath();
  ctx.arc(cx, yAt(c.close), 3, 0, Math.PI * 2);
  ctx.fill();
  // 底部日期胶囊
  const dateStr = fmtDateLocal(c.lastDate || c.date);
  ctx.font = "11px system-ui";
  const dw = ctx.measureText(dateStr).width + 16;
  const dx = Math.max(padLeft, Math.min(padLeft + plotW - dw, cx - dw / 2));
  ctx.fillStyle = isDark ? "rgba(15,23,42,0.92)" : "rgba(255,255,255,0.96)";
  ctx.strokeStyle = borderColor;
  rrPath(ctx, dx, displayHeight - 26, dw, 18, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.textBaseline = "middle";
  ctx.fillText(dateStr, dx + dw / 2, displayHeight - 17);
  // 右上角 OHLC / MA 信息框
  const prevClose = gIdx > 0 ? candles[gIdx - 1].close : c.open;
  const pct = prevClose ? ((c.close - prevClose) / prevClose) * 100 : 0;
  const pctColor = pct >= 0 ? upColor : downColor;
  const m5 = maArrAt(gIdx, 5, candles);
  const m10 = maArrAt(gIdx, 10, candles);
  const m20 = maArrAt(gIdx, 20, candles);
  const boxText = isDark ? "#e2e8f0" : "#0f172a";
  const subText = isDark ? "#94a3b8" : "#64748b";
  const boxBg = isDark ? "rgba(15,23,42,0.92)" : "rgba(255,255,255,0.96)";
  const boxBorder = isDark ? "rgba(42,59,85,0.9)" : "rgba(203,213,225,0.9)";
  ctx.font = "11px ui-monospace, monospace";
  const seg = (txt, col, x, y) => {
    ctx.fillStyle = col;
    ctx.fillText(txt, x, y);
    return ctx.measureText(txt).width;
  };
  let bw = 0;
  const head = dateStr;
  const rowOHLC = `开 ${fmt(c.open)} 高 ${fmt(c.high)} 低 ${fmt(c.low)} 收 ${fmt(c.close)}`;
  const rowPct = `涨跌 ${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
  const rowMA = `MA5 ${m5 != null ? fmt(m5) : "--"}  MA10 ${m10 != null ? fmt(m10) : "--"}  MA20 ${m20 != null ? fmt(m20) : "--"}`;
  bw = Math.max(
    ctx.measureText(head).width,
    ctx.measureText(rowOHLC).width,
    ctx.measureText(rowPct).width,
    ctx.measureText(rowMA).width
  );
  bw += 18;
  const bh = 70;
  let bx = padLeft + plotW - bw - 6;
  let by = padTop + 6;
  ctx.fillStyle = boxBg;
  ctx.strokeStyle = boxBorder;
  ctx.lineWidth = 1;
  rrPath(ctx, bx, by, bw, bh, 8);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = boxText;
  ctx.font = "bold 11px ui-monospace, monospace";
  ctx.fillText(head, bx + 9, by + 12);
  ctx.font = "11px ui-monospace, monospace";
  let ly2 = by + 28;
  seg("开 ", subText, bx + 9, ly2);
  seg(fmt(c.open), boxText, bx + 9 + ctx.measureText("开 ").width, ly2);
  seg(" 高 ", subText, bx + 9 + ctx.measureText("开 ").width + ctx.measureText(fmt(c.open)).width, ly2);
  seg(fmt(c.high), upColor, bx + 9 + ctx.measureText("开 ").width + ctx.measureText(fmt(c.open)).width + ctx.measureText(" 高 ").width, ly2);
  seg(" 低 ", subText, bx + 9 + ctx.measureText("开 ").width + ctx.measureText(fmt(c.open)).width + ctx.measureText(" 高 ").width + ctx.measureText(fmt(c.high)).width, ly2);
  seg(fmt(c.low), downColor, bx + 9 + ctx.measureText("开 ").width + ctx.measureText(fmt(c.open)).width + ctx.measureText(" 高 ").width + ctx.measureText(fmt(c.high)).width + ctx.measureText(" 低 ").width, ly2);
  seg(" 收 ", subText, bx + 9 + ctx.measureText("开 ").width + ctx.measureText(fmt(c.open)).width + ctx.measureText(" 高 ").width + ctx.measureText(fmt(c.high)).width + ctx.measureText(" 低 ").width + ctx.measureText(fmt(c.low)).width, ly2);
  seg(fmt(c.close), c.close >= c.open ? upColor : downColor, bx + 9 + ctx.measureText("开 ").width + ctx.measureText(fmt(c.open)).width + ctx.measureText(" 高 ").width + ctx.measureText(fmt(c.high)).width + ctx.measureText(" 低 ").width + ctx.measureText(fmt(c.low)).width + ctx.measureText(" 收 ").width, ly2);
  ly2 = by + 44;
  seg(rowPct, pctColor, bx + 9, ly2);
  ly2 = by + 60;
  seg("MA5 ", maColors.ma5, bx + 9, ly2);
  seg(m5 != null ? fmt(m5) : "--", maColors.ma5, bx + 9 + ctx.measureText("MA5 ").width, ly2);
  const off2 = bx + 9 + ctx.measureText("MA5 ").width + ctx.measureText(m5 != null ? fmt(m5) : "--").width + 8;
  seg("MA10 ", maColors.ma10, off2, ly2);
  seg(m10 != null ? fmt(m10) : "--", maColors.ma10, off2 + ctx.measureText("MA10 ").width, ly2);
  const off3 = off2 + ctx.measureText("MA10 ").width + ctx.measureText(m10 != null ? fmt(m10) : "--").width + 8;
  seg("MA20 ", maColors.ma20, off3, ly2);
  seg(m20 != null ? fmt(m20) : "--", maColors.ma20, off3 + ctx.measureText("MA20 ").width, ly2);
  ctx.restore();
}
