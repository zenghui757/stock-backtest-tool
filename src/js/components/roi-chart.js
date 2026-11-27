/**
 * ============================================================
 * 收益率走势图（roi-chart.js，定投 / 马丁格尔 / 复利计算器共用）
 * createRoiChart(canvas, statusEl, tooltipEl)：
 * - 数据点 { date?: Date|string, roi: number }，roi 为小数（0.1 = +10%）
 *   有 date 按日期轴绘制，无 date 按索引绘制（如复利计算器的期数）
 * - Y 轴百分比标签、0% 虚线基准线、曲线按涨跌分段着色
 * - 最大/最小值点显著标注（实心圆 + 百分比标签）
 * - 鼠标悬停：十字线 + 高亮点 + tooltip（日期/期数、收益率、市值/投入）
 * - 返回 { setPoints(data, statusMessage), redraw() }
 * ============================================================
 */
function createRoiChart(canvas, statusEl, tooltipEl) {
  if (!canvas) return null;
  const state = {
    points: [],
    hoverIndex: null,
    statusMessage: "",
  };

  function layoutInfo(valid, displayWidth, displayHeight) {
    const sideGap = 38;
    const padding = { top: 16, right: sideGap + 16, bottom: 28, left: sideGap + 56 };
    const plotW = Math.max(10, displayWidth - padding.left - padding.right);
    const plotH = Math.max(10, displayHeight - padding.top - padding.bottom);
    const hasDates = valid.some(
      (p) => p.date && !Number.isNaN(new Date(p.date).getTime())
    );
    const xs = valid.map((p, i) => (hasDates ? new Date(p.date).getTime() : i));
    const xMin = xs[0];
    const xMax = Math.max(xMin + 1, xs[xs.length - 1]);
    const rois = valid.map((p) => p.roi);
    const maxRoi = Math.max(...rois, 0);
    const minRoi = Math.min(...rois, 0);
    const padAmt = Math.max((maxRoi - minRoi) * 0.12, 0.005);
    const yMin = minRoi - padAmt;
    const yMax = maxRoi + padAmt;
    const span = Math.max(1e-9, yMax - yMin);
    return {
      padding,
      plotW,
      plotH,
      hasDates,
      xs,
      xMin,
      xMax,
      rois,
      maxRoi,
      minRoi,
      yMin,
      yMax,
      xAt: (v) => padding.left + ((v - xMin) / (xMax - xMin)) * plotW,
      yAt: (v) => padding.top + (1 - (v - yMin) / span) * plotH,
    };
  }

  function render() {
    const ctx = canvas.getContext("2d");
    const pixelRatio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const displayWidth = rect.width || canvas.clientWidth || 900;
    const displayHeight = rect.height || canvas.clientHeight || 200;
    if (!displayWidth || !displayHeight) return;
    canvas.width = displayWidth * pixelRatio;
    canvas.height = displayHeight * pixelRatio;
    if (ctx.resetTransform) ctx.resetTransform();
    ctx.scale(pixelRatio, pixelRatio);

    const surface =
      getComputedStyle(document.body).getPropertyValue("--surface") || "#0b1220";
    const textColor =
      getComputedStyle(document.body).getPropertyValue("--muted") || "#9ca3af";
    const upColor = getComputedStyle(document.body).getPropertyValue("--up") || "#22c55e";
    const downColor = getComputedStyle(document.body).getPropertyValue("--down") || "#ef4444";
    const borderColor =
      getComputedStyle(document.body).getPropertyValue("--border") || "#1f2937";

    ctx.clearRect(0, 0, displayWidth, displayHeight);
    ctx.fillStyle = surface;
    ctx.fillRect(0, 0, displayWidth, displayHeight);

    const valid = state.points.filter((p) => p && Number.isFinite(p.roi));
    if (!valid.length) {
      if (statusEl) statusEl.textContent = state.statusMessage || "";
      if (tooltipEl) {
        tooltipEl.style.opacity = "0";
        tooltipEl.hidden = true;
      }
      return;
    }
    if (statusEl) statusEl.textContent = "";

    const L = layoutInfo(valid, displayWidth, displayHeight);
    const { padding, plotW, plotH, xAt, yAt, xs, rois, maxRoi, minRoi } = L;

    // 网格
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const gridCount = 4;
    for (let i = 0; i <= gridCount; i++) {
      const y = padding.top + (plotH / gridCount) * i;
      ctx.moveTo(padding.left, y);
      ctx.lineTo(padding.left + plotW, y);
    }
    ctx.stroke();

    // Y 轴百分比标签
    ctx.fillStyle = textColor;
    ctx.font = "12px system-ui";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= gridCount; i++) {
      const v = L.yMax - ((L.yMax - L.yMin) / gridCount) * i;
      ctx.fillText(formatPercent(v), padding.left - 8, padding.top + (plotH / gridCount) * i);
    }

    // 0% 基准虚线
    if (yAt(0) >= padding.top - 1 && yAt(0) <= padding.top + plotH + 1) {
      ctx.strokeStyle = borderColor;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(padding.left, yAt(0));
      ctx.lineTo(padding.left + plotW, yAt(0));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // X 轴标签（日期或期数；按可用宽度自适应数量 + 碰撞跳过，避免窄屏重叠）
    ctx.fillStyle = textColor;
    ctx.font = "12px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const isCompactAxis = (window.innerWidth || 900) < 768;
    const axisMinGap = isCompactAxis ? 54 : 86;
    const maxLabels = Math.max(2, Math.floor(plotW / axisMinGap));
    const labelCount = Math.min(valid.length, Math.min(8, maxLabels));
    let prevLabelRight = -Infinity;
    for (let i = 0; i < labelCount; i++) {
      const idx = Math.round(((valid.length - 1) * i) / Math.max(1, labelCount - 1));
      const p = valid[idx];
      let label;
      if (L.hasDates) {
        const d = new Date(p.date);
        if (isCompactAxis) {
          label = `${d.getMonth() + 1}/${d.getDate()}`;
        } else {
          label = IS_EN ? `${d.getMonth() + 1}/${d.getDate()}` : fmtDateLocal(d);
        }
      } else {
        label = String(idx);
      }
      const x = xAt(xs[idx]);
      const labelW = ctx.measureText(label).width;
      if (x - labelW / 2 < prevLabelRight + 8) continue; // 与前一个标签重叠则跳过
      prevLabelRight = x + labelW / 2;
      ctx.fillText(label, x, displayHeight - 8);
    }

    // 曲线：按涨跌分段着色
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (let i = 1; i < valid.length; i++) {
      const prev = valid[i - 1];
      const p = valid[i];
      ctx.strokeStyle = p.roi >= 0 ? upColor : downColor;
      ctx.beginPath();
      ctx.moveTo(xAt(xs[i - 1]), yAt(prev.roi));
      ctx.lineTo(xAt(xs[i]), yAt(p.roi));
      ctx.stroke();
    }

    // 最大 / 最小值点标注（实心圆 + 百分比标签）
    let maxIdx = 0;
    let minIdx = 0;
    for (let i = 0; i < rois.length; i++) {
      if (rois[i] > rois[maxIdx]) maxIdx = i;
      if (rois[i] < rois[minIdx]) minIdx = i;
    }
    const markerIdx = maxIdx === minIdx ? [maxIdx] : [maxIdx, minIdx];
    markerIdx.forEach((i) => {
      const p = valid[i];
      const isMax = i === maxIdx && maxIdx !== minIdx;
      // 颜色按收益率正负着色（与曲线一致）：同侧极值同色
      const color = p.roi >= 0 ? upColor : downColor;
      const x = xAt(xs[i]);
      const y = yAt(p.roi);
      // 实心圆 + 白色描边
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
      // 百分比标签（max 在点上方，min 在点下方，越界自动翻转）
      const label = formatPercent(p.roi);
      ctx.font = "bold 11px system-ui";
      const tw = ctx.measureText(label).width + 12;
      const th = 18;
      let labelY;
      if (isMax) {
        labelY = y - 18;
        if (labelY - th / 2 < padding.top + 4) labelY = y + 18;
      } else {
        labelY = y + 18;
        if (labelY + th / 2 > padding.top + plotH - 4) labelY = y - 18;
      }
      ctx.save();
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(x - tw / 2, labelY - th / 2, tw, th, 6);
      } else {
        ctx.rect(x - tw / 2, labelY - th / 2, tw, th);
      }
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x, labelY + 0.5);
      ctx.restore();
    });

    // 悬停：十字线 + 高亮点 + tooltip
    if (
      state.hoverIndex !== null &&
      state.hoverIndex >= 0 &&
      state.hoverIndex < valid.length
    ) {
      const hover = valid[state.hoverIndex];
      const hx = xAt(xs[state.hoverIndex]);
      const hy = yAt(hover.roi);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, padding.top);
      ctx.lineTo(hx, padding.top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.fillStyle = surface;
      ctx.arc(hx, hy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.strokeStyle = hover.roi >= 0 ? upColor : downColor;
      ctx.lineWidth = 2;
      ctx.arc(hx, hy, 5, 0, Math.PI * 2);
      ctx.stroke();

      if (tooltipEl) {
        const lines = [];
        if (L.hasDates) {
          lines.push(`${TEXT.tooltipDate}：${fmtDateLocal(new Date(hover.date))}`);
        } else {
          lines.push(`${IS_EN ? "Period" : "期数"}：${state.hoverIndex}`);
        }
        lines.push(`${TEXT.tooltipRoi}：${formatPercent(hover.roi)}`);
        lines.push(`${TEXT.tooltipRatio}：${(hover.roi + 1).toFixed(4)}`);
        tooltipEl.hidden = false;
        tooltipEl.innerHTML = lines.join("<br/>");
        tooltipEl.style.opacity = "1";
        const tooltipWidth = tooltipEl.offsetWidth || 180;
        const tooltipHeight = tooltipEl.offsetHeight || 80;
        const canvasLeft = canvas.offsetLeft;
        const canvasTop = canvas.offsetTop;
        let left = canvasLeft + hx + 14;
        if (left + tooltipWidth > canvasLeft + displayWidth - 8) {
          left = canvasLeft + hx - tooltipWidth - 14;
        }
        let top = canvasTop + hy - tooltipHeight / 2;
        top = Math.min(Math.max(top, canvasTop + 8), canvasTop + displayHeight - tooltipHeight - 8);
        tooltipEl.style.left = `${left}px`;
        tooltipEl.style.top = `${top}px`;
      }
    } else if (tooltipEl) {
      tooltipEl.style.opacity = "0";
      tooltipEl.hidden = true;
    }
  }

  function nearestIndex(px) {
    const valid = state.points.filter((p) => p && Number.isFinite(p.roi));
    if (!valid.length) return null;
    const rect = canvas.getBoundingClientRect();
    const displayWidth = rect.width || canvas.clientWidth || 900;
    const displayHeight = rect.height || canvas.clientHeight || 200;
    const L = layoutInfo(valid, displayWidth, displayHeight);
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < L.xs.length; i++) {
      const dist = Math.abs(L.xAt(L.xs[i]) - px);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }

  function attach() {
    if (!canvas) return;
    canvas.addEventListener("mousemove", (e) => {
      const rect = canvas.getBoundingClientRect();
      const idx = nearestIndex(e.clientX - rect.left);
      if (idx !== state.hoverIndex) {
        state.hoverIndex = idx;
        render();
      }
    });
    canvas.addEventListener("mouseleave", () => {
      if (state.hoverIndex !== null) {
        state.hoverIndex = null;
        render();
      }
    });
  }

  attach();
  render();

  return {
    setPoints(data, statusMessage) {
      state.points = Array.isArray(data) ? data : [];
      state.statusMessage = statusMessage || "";
      state.hoverIndex = null;
      render();
    },
    redraw() {
      render();
    },
  };
}
