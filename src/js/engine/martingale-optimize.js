/**
 * ============================================================
 * 马丁格尔自动寻优引擎（martingale-optimize.js）
 * 参考 DogsTailFarmer/martin-binance 的 Optuna 寻参思路：
 *   在给定参数空间内做随机(蒙特卡洛)搜索，对每个候选组合跑一次
 *   runMartingale，按目标函数打分，返回最优参数 + Top 组合 + 参数敏感度。
 * 纯前端、无依赖；runMartingaleOptimize 用分块 setTimeout 避免卡 UI。
 * ============================================================
 */

// 在 [min,max] 内按 step 抽样一个候选参数（float 用 nearest-step 吸附，int 取整）
function sampleParams(space) {
  const cand = {};
  for (const sp of space) {
    let v = sp.min + Math.random() * (sp.max - sp.min);
    if (sp.step && sp.step > 0) v = sp.min + Math.round((v - sp.min) / sp.step) * sp.step;
    v = Math.min(sp.max, Math.max(sp.min, v));
    cand[sp.key] = sp.type === "int" ? Math.round(v) : +v.toFixed(6);
  }
  return cand;
}

// 目标函数打分：爆仓组合直接打极低分（排在最后），避免"优化"出爆仓
function scoreCandidate(objective, r, dd, liq) {
  if (liq) {
    // 爆仓：强行压到末尾；同时尽量让"回撤更小"的爆仓排前一点，便于兜底展示
    return objective === "dd" ? -(1e12 + dd) : -1e12 - dd;
  }
  if (objective === "profit") return r.equityEnd;            // 期末权益最大化（最贴近仓库原意：profit+free）
  if (objective === "dd") return -dd;                        // 最大回撤最小化
  if (objective === "sharpe") return dd > 1e-9 ? r.totalRoi / dd : r.totalRoi * 10; // 收益回撤比（风险调整近似）
  return r.totalRoi;                                         // roi：总体收益率最大化（默认）
}

function _mean(arr) {
  if (!arr.length) return 0;
  let s = 0;
  for (const x of arr) s += x;
  return s / arr.length;
}

// 简易参数敏感度：取评分前 20% 与后 20% 组合，比较该参数均值差异 / 搜索跨度，
// 再归一化到和为 1（仅作启发式指示，非 fANOVA 精确重要性）
function computeImportance(all, space) {
  const pool = all.filter((r) => !r.liquidated);
  const use = pool.length >= 8 ? pool : all;
  if (use.length < 8) return {};
  const sorted = use.slice().sort((a, b) => b.score - a.score);
  const k = Math.max(1, Math.floor(sorted.length * 0.2));
  const top = sorted.slice(0, k);
  const bot = sorted.slice(-k);
  const raw = {};
  for (const sp of space) {
    const mTop = _mean(top.map((r) => r.params[sp.key]));
    const mBot = _mean(bot.map((r) => r.params[sp.key]));
    const span = sp.max - sp.min || 1;
    raw[sp.key] = Math.min(1, Math.abs(mTop - mBot) / span);
  }
  const sum = Object.values(raw).reduce((a, b) => a + b, 0) || 1;
  const imp = {};
  for (const key in raw) imp[key] = raw[key] / sum;
  return imp;
}

// 同步核心：跑完 nTrials，返回 {best, top, all, importance, evaluated}
function optimizeMartingale(series, base, space, objective, nTrials, onProgress) {
  const all = [];
  for (let i = 0; i < nTrials; i++) {
    const cand = sampleParams(space);
    const params = Object.assign({}, base, cand);
    let r;
    try {
      r = runMartingale(series, params);
    } catch (e) {
      if (onProgress) onProgress(i + 1, nTrials);
      continue;
    }
    const dd = maxDrawdownOf(r.dailyEquity.map((d) => ({ date: d.date, value: d.equity }))).dd;
    const liq = !!r.liquidated;
    const score = scoreCandidate(objective, r, dd, liq);
    all.push({
      params: cand,
      totalRoi: r.totalRoi,
      totalRoiAll: r.totalRoiAll,
      equityEnd: r.equityEnd,
      profit: r.profit,
      maxDd: dd,
      cycles: r.cycles,
      adds: r.adds,
      liquidated: liq,
      score,
    });
    if (onProgress) onProgress(i + 1, nTrials);
  }
  all.sort((a, b) => b.score - a.score);
  const best = all.length ? all[0] : null;
  const top = all.slice(0, 10);
  const importance = computeImportance(all, space);
  return { best, top, all, importance, evaluated: all.length };
}

// 异步分块版（避免大搜索量卡死 UI）：每批 50 组，每批后让出一帧
function runMartingaleOptimize(series, base, space, objective, nTrials, cb) {
  const CHUNK = 50;
  const all = [];
  let done = 0;
  function tick() {
    const end = Math.min(done + CHUNK, nTrials);
    for (; done < end; done++) {
      const cand = sampleParams(space);
      const params = Object.assign({}, base, cand);
      let r;
      try {
        r = runMartingale(series, params);
      } catch (e) {
        continue;
      }
      const dd = maxDrawdownOf(r.dailyEquity.map((d) => ({ date: d.date, value: d.equity }))).dd;
      const liq = !!r.liquidated;
      const score = scoreCandidate(objective, r, dd, liq);
      all.push({
        params: cand,
        totalRoi: r.totalRoi,
        totalRoiAll: r.totalRoiAll,
        equityEnd: r.equityEnd,
        profit: r.profit,
        maxDd: dd,
        cycles: r.cycles,
        adds: r.adds,
        liquidated: liq,
        score,
      });
    }
    if (cb.onProgress) cb.onProgress(done, nTrials);
    if (done < nTrials) {
      setTimeout(tick, 0);
    } else {
      all.sort((a, b) => b.score - a.score);
      const best = all.length ? all[0] : null;
      const top = all.slice(0, 10);
      const importance = computeImportance(all, space);
      if (cb.onDone) cb.onDone({ best, top, all, importance, evaluated: all.length });
    }
  }
  setTimeout(tick, 0);
}
