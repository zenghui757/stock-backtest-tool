/**
 * ============================================================
 * 马丁格尔面板：自动寻优 UI（martingale-optimize.js）
 * martingaleSetupOptimize(panel)：
 *   - 读取参数搜索范围 + 优化目标 + 搜索次数
 *   - 调用 runMartingaleOptimize 在已加载行情上做随机搜索
 *   - 渲染最优参数 / Top 组合 / 参数敏感度，并提供「应用最优参数」回填表单
 * 依赖全局：runMartingaleOptimize / optimizeMartingale / runMartingale /
 *          parseLocalYMD / maxDrawdownOf / readNumberValue / formatPercent / fmtDateLocal
 * ============================================================
 */

// 可寻优参数元信息：key=引擎参数名；suffix=HTML 输入 id 后缀；type
const MG_OPT_TUN = [
  { key: "dropPct", suffix: "Drop", defMin: 0.5, defMax: 10, defStep: 0.1, type: "float" },
  { key: "tpPct", suffix: "Tp", defMin: 1, defMax: 30, defStep: 0.5, type: "float" },
  { key: "initialAmount", suffix: "Initial", defMin: 500, defMax: 5000, defStep: 100, type: "float" },
  { key: "addBase", suffix: "AddBase", defMin: 100, defMax: 1000, defStep: 50, type: "float" },
  { key: "addMult", suffix: "AddMult", defMin: 1, defMax: 2, defStep: 0.05, type: "float" },
  { key: "gapMult", suffix: "GapMult", defMin: 1, defMax: 2, defStep: 0.05, type: "float" },
  { key: "maxAdds", suffix: "MaxAdds", defMin: 3, defMax: 20, defStep: 1, type: "int" },
];

function martingaleSetupOptimize(panel) {
  const { pState, els } = panel;
  const opt = {
    objective: els.mgOptObjective,
    trials: els.mgOptTrials,
    runBtn: els.mgOptRun,
    applyBtn: els.mgOptApply,
    status: els.mgOptStatus,
    bestBox: els.mgOptBest,
    impBox: els.mgOptImportance,
    tableBox: els.mgOptTable,
  };
  if (!opt.runBtn) return;

  function clamp(v, lo, hi) {
    v = Number(v);
    if (!Number.isFinite(v)) return lo;
    return Math.min(hi, Math.max(lo, v));
  }

  // 读取参数空间：min<max 且合法 → 进入搜索；否则作为固定值并入 base
  function buildSpaceAndFixed() {
    const space = [];
    const fixed = {};
    for (const t of MG_OPT_TUN) {
      const minEl = els[`mgOpt${t.suffix}Min`];
      const maxEl = els[`mgOpt${t.suffix}Max`];
      const stepEl = els[`mgOpt${t.suffix}Step`];
      const min = readNumberValue(minEl);
      const max = readNumberValue(maxEl);
      const step = stepEl ? readNumberValue(stepEl) : t.defStep;
      if (Number.isFinite(min) && Number.isFinite(max) && max > min) {
        space.push({ key: t.key, min, max, step: step > 0 ? step : t.defStep, type: t.type });
      } else {
        // 固定：优先用 min 输入值（用户把 min==max 设成同一值即固定）；否则用当前表单值
        let val = Number.isFinite(min) ? min : readNumberValue(els[mgKeyToEl(t.key)]);
        if (!Number.isFinite(val)) val = 0;
        fixed[t.key] = t.type === "int" ? Math.round(val) : val;
      }
    }
    return { space, fixed };
  }

  function mgKeyToEl(key) {
    return {
      dropPct: "mgDrop", tpPct: "mgTp", initialAmount: "mgInitial",
      addBase: "mgAddBase", addMult: "mgAddMult", gapMult: "mgGapMult", maxAdds: "mgMaxAdds",
    }[key];
  }

  // 环境/固定参数（不参与搜索，沿用当前表单设置）
  function buildBase(fixed) {
    const base = Object.assign({}, fixed);
    base.feeRate = Math.max(readNumberValue(els.mgFeeRate) || 0, 0) / 100;
    base.minFee = Math.max(readNumberValue(els.mgMinFee) || 0, 0);
    base.reserved = Math.max(0, readNumberValue(els.mgReserved));
    base.reservedRate = els.mgReservedRate ? readNumberValue(els.mgReservedRate) : 2;
    base.leverage = els.mgLeverageToggle && els.mgLeverageToggle.checked ? readNumberValue(els.mgLeverage) || 1 : 1;
    base.borrowRate = els.mgBorrowRate ? Math.max(0, readNumberValue(els.mgBorrowRate) || 0) : 0;
    base.reinvest = !!els.mgReinvest && els.mgReinvest.checked;
    base.dividends = pState.dividends;
    base.dividendTaxRate = panel.getIdentityParams ? panel.getIdentityParams().dividendTaxRate : 0.1;
    base.endDate = els.mgEndDate && els.mgEndDate.value ? els.mgEndDate.value : null;
    base.exitEnabled = !!els.mgExitToggle && els.mgExitToggle.checked;
    base.exitRoi = readNumberValue(els.mgExitRoi);
    base.exitHigh = Math.max(0, readNumberValue(els.mgExitHigh));
    base.exitLow = Math.max(0, readNumberValue(els.mgExitLow));
    return base;
  }

  function getFilteredSeries() {
    let series = pState.series;
    const sd = els.mgStartDate && els.mgStartDate.value;
    if (sd) {
      const t = parseLocalYMD(sd);
      series = series.filter((b) => b.date >= t);
    }
    return series;
  }

  function setStatus(msg) {
    if (opt.status) opt.status.textContent = msg;
  }

  function objLabel(key) {
    return { roi: "总体收益率", profit: "期末权益", sharpe: "收益回撤比", dd: "最大回撤" }[key] || key;
  }

  function renderResult(res, objective) {
    const best = res.best;
    if (!best) {
      setStatus(IS_EN ? "No valid result (all trials failed)." : "没有有效结果（全部试验失败）。");
      return;
    }
    // 最优参数摘要
    const rows = MG_OPT_TUN.map((t) => {
      const v = best.params[t.key];
      const disp = t.type === "int" ? String(v) : Number(v).toFixed(t.key === "dropPct" || t.key === "tpPct" ? 2 : 4);
      return `<div class="opt-best-item"><span class="opt-best-label" data-i18n="mgOpt${t.suffix}">${t.key}</span><span class="opt-best-val">${disp}</span></div>`;
    }).join("");
    const bestRoi = formatPercent(best.totalRoi);
    const bestDd = best.maxDd > 0 ? formatPercent(-best.maxDd) : "0.00%";
    // 爆仓提醒：只要本次搜索有组合爆仓就必须提示；全部爆仓升级为强警告横幅
    const totalEvaluated = res.evaluated || (res.all ? res.all.length : 0);
    const liqCount = res.all ? res.all.filter((r) => r.liquidated).length : 0;
    const allLiq = totalEvaluated > 0 && liqCount >= totalEvaluated;
    let liqBanner = "";
    let dangerCls = "";
    if (allLiq) {
      dangerCls = " opt-best--danger";
      liqBanner = `<div class="opt-liq-banner opt-liq-banner--danger">⚠ ${IS_EN ? `All ${liqCount} search combos LIQUIDATED — the "best" below is only the least-bad. Do NOT apply blindly.` : `本次 ${liqCount} 组最优参数组合全部爆仓！下方"最优"仅为相对跌幅最小者，切勿直接应用。`}</div>`;
    } else if (liqCount > 0) {
      liqBanner = `<div class="opt-liq-banner">⚠ ${IS_EN ? `${liqCount} of ${totalEvaluated} combos liquidated (auto-excluded); the best params below are liquidation-free.` : `本次 ${totalEvaluated} 组中有 ${liqCount} 组爆仓，已自动排除；下方最优参数未爆仓。`}</div>`;
    }
    opt.bestBox.innerHTML = `<div class="opt-best-head${dangerCls}">${IS_EN ? "Best params" : "最优参数"} (${objLabel(objective)})${best.liquidated ? ` · <span class="liq-value">${IS_EN ? "LIQUIDATED" : "爆仓"}</span>` : ""}</div>${liqBanner}<div class="opt-best-grid">${rows}</div>` +
      `<div class="opt-best-metrics">${IS_EN ? "ROI" : "收益率"} ${bestRoi} · ${IS_EN ? "Max DD" : "最大回撤"} ${bestDd} · ${IS_EN ? "Cycles" : "周期"} ${best.cycles} · ${IS_EN ? "Adds" : "加仓"} ${best.adds}</div>`;
    applyI18n(opt.bestBox);

    // 参数敏感度（归一化柱状）
    const imp = res.importance || {};
    const impKeys = Object.keys(imp);
    if (impKeys.length) {
      const bars = impKeys
        .sort((a, b) => imp[b] - imp[a])
        .map((k) => {
          const t = MG_OPT_TUN.find((x) => x.key === k);
          const label = t ? k : k;
          const pct = (imp[k] * 100).toFixed(0);
          const i18nAttr = t ? ` data-i18n="mgOpt${t.suffix}"` : "";
          return `<div class="imp-row"><span class="imp-label"${i18nAttr}>${label}</span><span class="imp-bar"><i style="width:${pct}%"></i></span><span class="imp-pct">${pct}%</span></div>`;
        })
        .join("");
      opt.impBox.innerHTML = `<div class="opt-imp-head" data-i18n="mgOptImpTitle">${IS_EN ? "Parameter sensitivity (heuristic)" : "参数敏感度（启发式）"}</div>${bars}`;
    applyI18n(opt.impBox);
    } else {
      opt.impBox.innerHTML = "";
    }

    // Top 组合表
    const head = `<tr><th>#</th><th>${IS_EN ? "Params" : "参数"}</th><th class="align-right">${IS_EN ? "ROI" : "收益率"}</th><th class="align-right">${IS_EN ? "Max DD" : "最大回撤"}</th><th class="align-right">${IS_EN ? "Cycles" : "周期"}</th><th>${IS_EN ? "Status" : "状态"}</th></tr>`;
    const body = res.top
      .map((r, i) => {
        const ps = MG_OPT_TUN.map((t) => {
          const v = r.params[t.key];
          return t.key === "dropPct" || t.key === "tpPct"
            ? `${v.toFixed(2)}`
            : t.type === "int"
            ? `${v}`
            : `${v.toFixed(2)}`;
        }).join(" / ");
        const status = r.liquidated ? `<span class="liq-value">${IS_EN ? "LIQ" : "爆仓"}</span>` : "OK";
        return `<tr><td>${i + 1}</td><td class="opt-params">${ps}</td><td class="align-right">${formatPercent(r.totalRoi)}</td><td class="align-right">${r.maxDd > 0 ? formatPercent(-r.maxDd) : "0.00%"}</td><td class="align-right">${r.cycles}</td><td>${status}</td></tr>`;
      })
      .join("");
    opt.tableBox.innerHTML = `<table class="dca-table opt-table"><thead>${head}</thead><tbody>${body}</tbody></table>`;

    // 启用「应用最优参数」
    panel._optBest = best;
    if (opt.applyBtn) opt.applyBtn.hidden = false;
    setStatus((IS_EN ? `Done: ` : `完成：`) + res.evaluated + (IS_EN ? " trials evaluated." : " 次试验。"));
  }

  function applyBest() {
    const b = panel._optBest;
    if (!b) return;
    // 全部组合爆仓时强制二次确认，避免把"相对最优"的爆仓参数当安全参数填进表单
    if (b.liquidated) {
      const ok = window.confirm(
        IS_EN
          ? "Warning: ALL optimized combos ended in liquidation. The applied params are only the 'least-bad', not safe. Apply anyway?"
          : "警告：全部寻优组合均爆仓。即将应用的参数只是“相对最优”，并非安全参数。仍要应用吗？"
      );
      if (!ok) {
        setStatus(IS_EN ? "Apply cancelled (all combos liquidated)." : "已取消应用（全部组合爆仓）。");
        return;
      }
    }
    const map = {
      dropPct: "mgDrop", tpPct: "mgTp", initialAmount: "mgInitial",
      addBase: "mgAddBase", addMult: "mgAddMult", gapMult: "mgGapMult", maxAdds: "mgMaxAdds",
    };
    for (const key in map) {
      const el = els[map[key]];
      if (!el) continue;
      el.value = String(b.params[key]);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setStatus(IS_EN ? "Best params applied, running backtest…" : "已应用最优参数，开始回测…");
    if (panel.runMartingaleBacktest) panel.runMartingaleBacktest();
  }

  opt.runBtn.addEventListener("click", () => {
    const { space, fixed } = buildSpaceAndFixed();
    const base = buildBase(fixed);
    const series = getFilteredSeries();
    if (!series || series.length < 2) {
      setStatus(TEXT.loadHistoryFirst || (IS_EN ? "Load history first." : "请先加载行情。"));
      return;
    }
    const n = clamp(readNumberValue(opt.trials) || 200, 20, 2000);
    const objective = opt.objective ? opt.objective.value : "roi";
    if (opt.applyBtn) opt.applyBtn.hidden = true;
    opt.runBtn.disabled = true;
    opt.bestBox.innerHTML = "";
    opt.impBox.innerHTML = "";
    opt.tableBox.innerHTML = "";
    setStatus(IS_EN ? "Optimizing… 0%" : "寻优中… 0%");
    runMartingaleOptimize(series, base, space, objective, n, {
      onProgress: (d, t) => setStatus((IS_EN ? "Optimizing… " : "寻优中… ") + Math.round((d / t) * 100) + `% (${d}/${t})`),
      onDone: (res) => {
        renderResult(res, objective);
        opt.runBtn.disabled = false;
      },
    });
  });

  if (opt.applyBtn) opt.applyBtn.addEventListener("click", applyBest);
}
