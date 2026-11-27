/**
 * ============================================================
 * 复利计算器（calc.js）
 * createCalcSection()：估算逻辑（含手续费）、结果指标渲染、
 * 增长曲线 Canvas 绘制（累计投入 vs 预估资产）、图例切换。
 * 返回 { draw, recompute }。
 * ============================================================
 */
function createCalcSection() {
  const calcChartCanvas = $("#calcChart");
  const calcChartStatus = $("#calcChartStatus");
  const calcRoiChart = $("#calcRoiChart");
  const calcRoiStatus = $("#calcRoiStatus");
  const calcRoiTooltip = $("#calcRoiTooltip");
  const roiChart = createRoiChart(calcRoiChart, calcRoiStatus, calcRoiTooltip);
  const calcAnnualRateInput = $("#calcAnnualRate");
  const calcYearsInput = $("#calcYears");
  const calcInitialInput = $("#calcInitial");
  const calcPeriodicInput = $("#calcPeriodic");
  const calcFrequencySelect = $("#calcFrequency");
  const calcFeeRateInput = $("#calcFeeRate");
  const calcMinFeeInput = $("#calcMinFee");
  const calcForm = $("#simpleCalcForm");
  const calcTotalValueEl = $("#calcTotalValue");
  const calcTotalInvestedEl = $("#calcTotalInvested");
  const calcProfitEl = $("#calcProfit");
  const calcFeesEl = $("#calcFees");
  let lastCalcEstimate = null;
  let calcChartData = null;

  function netContribution(amount, feeRate, minFee) {
    const base = Math.max(0, amount);
    if (base === 0) return 0;
    const fee = Math.min(base, Math.max(base * feeRate, minFee));
    return Math.max(0, base - fee);
  }
  function estimateDcaGrowth({
    annualRate,
    years,
    initial,
    periodic,
    frequency,
    feeRate,
    minFee,
  }) {
    const freq = Math.max(1, Math.round(frequency));
    const totalPeriods = Math.max(0, Math.round(freq * Math.max(0, years)));
    const ratePerPeriod = freq > 0 ? annualRate / freq : 0;
    const netInitial = netContribution(initial, feeRate, minFee);
    const netPeriodic = netContribution(periodic, feeRate, minFee);
    const totalInvested = initial + periodic * totalPeriods;
    const totalFees = initial - netInitial + totalPeriods * (periodic - netPeriodic);
    const growthFactor = totalPeriods > 0 ? Math.pow(1 + ratePerPeriod, totalPeriods) : 1;
    const futureInitial = netInitial * growthFactor;
    let futurePeriodic = 0;
    if (totalPeriods > 0 && netPeriodic > 0) {
      if (ratePerPeriod !== 0) {
        futurePeriodic = netPeriodic * ((growthFactor - 1) / ratePerPeriod);
      } else {
        futurePeriodic = netPeriodic * totalPeriods;
      }
    }
    const finalValue = futureInitial + futurePeriodic;
    const profit = finalValue - totalInvested;
    return {
      finalValue,
      totalInvested,
      profit,
      feesPaid: Math.max(0, totalFees),
      totalPeriods,
    };
  }
  function setMetricDisplay(el, value, formatter = (v) => String(v), tone) {
    if (!el) return;
    el.classList.remove("positive", "negative");
    if (!isFinite(value)) {
      el.textContent = "—";
      return;
    }
    el.textContent = formatter(value);
    if (tone) {
      if (value > 0) el.classList.add("positive");
      if (value < 0) el.classList.add("negative");
    }
  }
  function renderSimpleCalcResult(result) {
    lastCalcEstimate = result || null;
    if (!result) {
      setMetricDisplay(calcTotalValueEl, Number.NaN);
      setMetricDisplay(calcTotalInvestedEl, Number.NaN);
      setMetricDisplay(calcProfitEl, Number.NaN);
      setMetricDisplay(calcFeesEl, Number.NaN);
      return;
    }
    const { finalValue, totalInvested, profit, feesPaid } = result;
    setMetricDisplay(calcTotalValueEl, finalValue, (value) => formatCurrencyValue(value));
    setMetricDisplay(calcTotalInvestedEl, totalInvested, (value) => formatCurrencyValue(value));
    setMetricDisplay(calcProfitEl, profit, (value) => formatCurrencyValue(value), true);
    setMetricDisplay(calcFeesEl, feesPaid, (value) => formatCurrencyValue(value));
  }
  function drawCalcChart() {
    if (!calcChartCanvas) return;
    const ctx = calcChartCanvas.getContext("2d");
    const pixelRatio = window.devicePixelRatio || 1;
    const rect = calcChartCanvas.getBoundingClientRect();
    const displayWidth = rect.width || calcChartCanvas.clientWidth || 900;
    const displayHeight = rect.height || calcChartCanvas.clientHeight || 260;
    if (!displayWidth || !displayHeight) return;
    calcChartCanvas.width = displayWidth * pixelRatio;
    calcChartCanvas.height = displayHeight * pixelRatio;
    if (ctx.resetTransform) ctx.resetTransform();
    ctx.scale(pixelRatio, pixelRatio);

    const surface =
      getComputedStyle(document.body).getPropertyValue("--surface") || "#0b1220";
    const textColor =
      getComputedStyle(document.body).getPropertyValue("--muted") || "#9ca3af";

    ctx.clearRect(0, 0, displayWidth, displayHeight);
    ctx.fillStyle = surface;
    ctx.fillRect(0, 0, displayWidth, displayHeight);

    if (!calcChartData || !calcChartData.invested.length) {
      if (calcChartStatus) calcChartStatus.textContent = "";
      if (roiChart) roiChart.setPoints([], TEXT.chartWaiting);
      return;
    }
    const { invested, value } = calcChartData;
    const sideGap = 38;
    const padding = { top: 20, right: sideGap + 16, bottom: 30, left: sideGap + 64 };
    const plotW = Math.max(10, displayWidth - padding.left - padding.right);
    const plotH = Math.max(10, displayHeight - padding.top - padding.bottom);
    const allVals = invested.concat(value).filter((v) => isFinite(v));
    const maxV = Math.max(...allVals, 1);
    const yMin = 0;
    const yMax = maxV * 1.08;
    const span = Math.max(1e-9, yMax - yMin);
    const n = invested.length;
    const xAt = (i) => padding.left + (n > 1 ? (i / (n - 1)) * plotW : plotW / 2);
    const yAt = (v) => padding.top + (1 - (v - yMin) / span) * plotH;

    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (plotH / 4) * i;
      ctx.moveTo(padding.left, y);
      ctx.lineTo(padding.left + plotW, y);
    }
    ctx.stroke();
    ctx.fillStyle = textColor;
    ctx.font = "12px system-ui";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= 4; i++) {
      const v = yMax - ((yMax - yMin) / 4) * i;
      ctx.fillText(formatCurrencyValue(v, 0), padding.left - 8, padding.top + (plotH / 4) * i);
    }

    const drawLine = (arr, color, fill = false) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const x = xAt(i);
        const y = yAt(arr[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (fill) {
        ctx.lineTo(xAt(arr.length - 1), padding.top + plotH);
        ctx.lineTo(xAt(0), padding.top + plotH);
        ctx.closePath();
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.restore();
    };

    const accentAlt =
      getComputedStyle(document.body).getPropertyValue("--accent-alt") || "#3b82f6";
    const accent =
      getComputedStyle(document.body).getPropertyValue("--accent") || "#22c55e";
    const legendEl = document.querySelector("#calcChartLegend");
    const legendState = {};
    if (legendEl) {
      legendEl.querySelectorAll(".legend-item").forEach((b) => {
        legendState[b.dataset.series] = b.classList.contains("is-active");
      });
    }
    if (legendState.invested !== false) drawLine(invested, accentAlt, true);
    if (legendState.value !== false) drawLine(value, accent, true);
    if (calcChartStatus) {
      calcChartStatus.textContent = IS_EN
        ? `${n} periods projected`
        : `${n} 期模拟曲线`;
    }

    if (roiChart) roiChart.setPoints(calcChartData.roi || [], TEXT.chartWaiting);
  }

  function recomputeSimpleCalc() {
    if (!calcForm) return;
    const rawFrequency = Number(calcFrequencySelect?.value ?? 0);
    const frequency = Number.isFinite(rawFrequency) ? rawFrequency : 0;
    const params = {
      annualRate: readNumberValue(calcAnnualRateInput) / 100,
      years: Math.max(readNumberValue(calcYearsInput), 0),
      initial: Math.max(readNumberValue(calcInitialInput), 0),
      periodic: Math.max(readNumberValue(calcPeriodicInput), 0),
      frequency,
      feeRate: Math.max(readNumberValue(calcFeeRateInput), 0) / 100,
      minFee: Math.max(readNumberValue(calcMinFeeInput), 0),
    };
    const result = estimateDcaGrowth(params);
    renderSimpleCalcResult(result);

    const freq = Math.max(1, Math.round(frequency));
    const totalPeriods = Math.max(0, Math.round(freq * Math.max(0, params.years)));
    const ratePerPeriod = freq > 0 ? params.annualRate / freq : 0;
    const netInitial = netContribution(params.initial, params.feeRate, params.minFee);
    const netPeriodic = netContribution(params.periodic, params.feeRate, params.minFee);
    const investedArr = [];
    const valueArr = [];
    const roiArr = [];
    let invested = 0;
    for (let i = 0; i <= totalPeriods; i++) {
      if (i === 0) {
        invested = params.initial;
        investedArr.push(invested);
        valueArr.push(netInitial);
      } else {
        invested += params.periodic;
        investedArr.push(invested);
        const growth = Math.pow(1 + ratePerPeriod, i);
        const annuity =
          ratePerPeriod !== 0 ? netPeriodic * ((growth - 1) / ratePerPeriod) : netPeriodic * i;
        valueArr.push(netInitial * growth + annuity);
      }
      if (investedArr[i] > 0 && Number.isFinite(valueArr[i])) {
        roiArr.push({ index: i, roi: valueArr[i] / investedArr[i] - 1 });
      } else {
        roiArr.push({ index: i, roi: 0 });
      }
    }
    calcChartData = { invested: investedArr, value: valueArr, roi: roiArr };
    drawCalcChart();
  }

  // ====== 事件绑定 ======
  setupFeePresets(document, calcFeeRateInput, calcMinFeeInput, () => recomputeSimpleCalc());
  if (calcForm) {
    calcForm.addEventListener("submit", (event) => {
      event.preventDefault();
      recomputeSimpleCalc();
    });
    calcForm.addEventListener("input", () => recomputeSimpleCalc());
    if (calcFrequencySelect) {
      calcFrequencySelect.addEventListener("change", () => recomputeSimpleCalc());
    }
  }
  if (calcChartCanvas) {
    const calcLegend = document.querySelector("#calcChartLegend");
    if (calcLegend) {
      calcLegend.addEventListener("click", (event) => {
        const btn = event.target.closest(".legend-item");
        if (!btn) return;
        btn.classList.toggle("is-active");
        drawCalcChart();
      });
    }
  }

  return {
    draw: drawCalcChart,
    recompute: recomputeSimpleCalc,
  };
}
