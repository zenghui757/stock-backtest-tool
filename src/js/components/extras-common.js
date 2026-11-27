/**
 * ============================================================
 * 通用扩展结果（extras-common.js）
 * renderCommonCards(container, ctx)：投资结论 / 年度收益表 /
 * 最大回撤恢复时间 结果卡。
 * 供马丁格尔、网格等面板复用（定投面板使用 dca-extras.js）。
 * ctx = { S(zh,en), fmt(v,d), invested, value, roi,
 * ============================================================
 */
function renderCommonCards(container, ctx) {
  const { S, fmt, invested, value, roi, equityCurve, startSim, years } = ctx;
  if (!container) return;
  if (invested == null || value == null) {
    container.innerHTML = "";
    return;
  }
  const parts = [];
  // ====== 最大回撤与恢复时间 ======
  const curve = Array.isArray(equityCurve) ? equityCurve.filter((p) => isFinite(p.value)) : [];
  const ddObj = maxDrawdownOf(curve.map((p) => ({ date: p.date, value: p.value })));
  const recDays = recoveryDays(curve.map((p) => ({ date: p.date, value: p.value })));
  const maxDdTxt = ddObj.dd > 0 ? formatPercent(-ddObj.dd) : "0.00%";
  const recTxt = recDays === null ? "—" : `${recDays} ${S("天", "days")}`;

  // ====== 投资结论 ======
  const level =
    ddObj.dd >= 0.25
      ? S("高风险", "high")
      : ddObj.dd >= 0.1
      ? S("中等", "medium")
      : S("低", "low");
  const suitable =
    level === S("高风险", "high")
      ? S("风险承受力高的积极型投资者", "aggressive investors with high risk tolerance")
      : level === S("中等", "medium")
      ? S("中长期投资、能承受阶段性波动的投资者", "medium/long-term investors who can tolerate interim volatility")
      : S("稳健型投资者", "conservative investors");
  parts.push(`<div class="conclusion-card">
    <div class="card-section-title"><div class="title-main"><h3>${S("投资结论", "Investment Conclusion")}</h3></div></div>
    <p class="conclusion-text">${S("过去", "Over the past")} ${(years || 0).toFixed(1)} ${S("年：投入", "years: invested")} ${fmt(invested)}，${S("最终", "final")} ${fmt(value)}（${formatPercent(roi)}），${S("最大回撤", "Max drawdown")} ${maxDdTxt}，${S("回本时间", "recovery time")} ${recTxt}。${S("风险等级", "Risk level")}：<b>${level}</b>。${S("适合", "Suitable for")}：${suitable}。</p>
  </div>`);

  // ====== 年度收益表（按自然年：年初权益 → 年末权益） ======
  if (curve.length > 1) {
    const byYear = new Map();
    for (const p of curve) {
      const y = p.date.getFullYear();
      if (!byYear.has(y)) byYear.set(y, []);
      byYear.get(y).push(p);
    }
    const yrRows = [];
    let prevLast = null;
    for (const [y, list] of byYear) {
      const first = list[0];
      const last = list.at(-1);
      const base = prevLast !== null ? prevLast : first.value;
      prevLast = last.value;
      if (base > 0) yrRows.push({ year: y, ret: last.value / base - 1 });
    }
    if (yrRows.length) {
      parts.push(`<div class="year-table-card">
        <div class="card-section-title"><div class="title-main"><h3>${S("年度收益表", "Annual Returns")}</h3></div></div>
        <div class="table-scroll"><table class="dca-table year-table">
          <thead><tr><th>${S("年份", "Year")}</th><th class="align-right">${S("收益", "Return")}</th></tr></thead>
          <tbody>${yrRows.map((r) => `<tr><td>${r.year}</td><td class="align-right ${r.ret >= 0 ? "positive" : "negative"}">${formatPercent(r.ret)}</td></tr>`).join("")}</tbody>
        </table></div>
      </div>`);
    }
  }

  // ====== 开始日期模拟结果 ======

  // ====== 开始日期模拟结果（回测后自动生成） ======
  if (startSim) {
    const sim = startSim;
    const rowHtml = (label, item) =>
      `${label}：<b class="${item.roi >= 0 ? "positive" : "negative"}">${formatPercent(item.roi)}</b>（${S("开始于", "start")} ${fmtDateLocal(item.start)}）`;
    parts.push(`<div class="sim-card">
      <div class="card-section-title"><div class="title-main"><h3>${S("开始日期模拟", "Start Date Simulation")}</h3></div></div>
      <p class="sim-summary">${S("以", "Using")} ${sim.n} ${S("个不同开始日期跑相同参数回测", "different start dates with the same parameters")}：</p>
      <div class="sim-results">
        <div class="sim-row">${rowHtml(S("最佳开始", "Best start"), sim.best)}</div>
        <div class="sim-row">${rowHtml(S("最差开始", "Worst start"), sim.worst)}</div>
        <div class="sim-row">${S("平均", "Average")}：<b>${formatPercent(sim.avg)}</b></div>
        <div class="sim-row muted">${S("当前设置", "Current setup")}：${formatPercent(roi)}</div>
      </div>
    </div>`);
  }

  container.innerHTML = parts.join("");
}
