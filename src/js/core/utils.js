/**
 * ============================================================
 * 通用工具函数（utils.js）
 * 时间解析/格式化、数字读取、错误文案、年化计算、周末处理、
 * 防抖、长按连发、货币与百分比格式化。
 * ============================================================
 */
// ====== 时间与格式 ======
/** 将 "YYYY-MM-DD" 解析为本地时区 Date 对象 */
function parseLocalYMD(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}
/** 将 Date 格式化为 "YYYY-MM-DD"（本地时区） */
function fmtDateLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
// ====== 通用工具函数（供各面板共用） ======
/** 读取数字输入框的值（无效或为空返回 0） */
function readNumberValue(input) {
  if (!input) return 0;
  const value = Number(input.value);
  return Number.isFinite(value) ? value : 0;
}
/** 将数据源错误信息转换为可读文案 */
function friendlyError(message) {
  if (!message) return "数据源暂未返回结果";
  const msg = String(message);
  if (msg.includes("No fund NAV data")) return TEXT.noFundData;
  if (msg.includes("No CN kline data")) return TEXT.noStockData;
  return msg;
}
/** 最近 N 年年化收益率（锚点日按线性插值，不足 N 年时从数据首日起算） */
function annualizedReturn(series, years) {
  if (!Array.isArray(series) || !series.length) return null;
  const last = series.at(-1);
  const first = series[0];
  const target = new Date(last.date);
  target.setFullYear(target.getFullYear() - years);
  let targetTime = target.getTime();
  if (first.date.getTime() > targetTime) {
    targetTime = first.date.getTime();
  }
  let before = null;
  let after = null;
  for (const point of series) {
    const time = point.date.getTime();
    if (time <= targetTime) before = point;
    if (time >= targetTime) {
      after = point;
      break;
    }
  }
  if (!before) return null;
  if (!after) after = before;
  const lastClose = last.close;
  if (!(lastClose > 0)) return null;
  let anchorClose = before.close;
  if (!(anchorClose > 0)) return null;
  if (after !== before) {
    const span = after.date - before.date;
    const offset = targetTime - before.date.getTime();
    if (span > 0 && offset >= 0) {
      const weight = offset / span;
      anchorClose = before.close + weight * (after.close - before.close);
    } else {
      anchorClose = before.close;
    }
  }
  if (!(anchorClose > 0)) return null;
  const totalReturn = lastClose / anchorClose;
  if (!(totalReturn > 0)) return null;
  const yearSpan = (last.date.getTime() - targetTime) / (MS_PER_DAY * DAYS_PER_YEAR);
  if (!(yearSpan > 0)) return null;
  return Math.pow(totalReturn, 1 / yearSpan) - 1;
}
/** 判断是否为周末 */
function isWeekend(date) {
  const day = date.getDay();
  return day === 0 || day === 6;
}
/** 周末顺延至周一（用于美股等有休市日的市场） */
function shiftWeekendToMonday(date) {
  const day = date.getDay();
  if (day === 6) {
    const next = new Date(date);
    next.setDate(next.getDate() + 2);
    return next;
  }
  if (day === 0) {
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    return next;
  }
  return date;
}
/** 周末回退至周五（用于有休市日的市场） */
function shiftWeekendToFriday(date) {
  const day = date.getDay();
  if (day === 6) {
    const prev = new Date(date);
    prev.setDate(prev.getDate() - 1);
    return prev;
  }
  if (day === 0) {
    const prev = new Date(date);
    prev.setDate(prev.getDate() - 2);
    return prev;
  }
  return date;
}
/** 将周末数据点归并到周五，并按日期去重（保持序列单调） */
function normalizeWeekendSeries(series) {
  const byDate = new Map();
  for (const item of series) {
    const weekend = isWeekend(item.date);
    const mappedDate = weekend ? shiftWeekendToFriday(item.date) : item.date;
    const key = fmtDateLocal(mappedDate);
    const existing = byDate.get(key);
    if (!existing || (existing.fromWeekend && !weekend)) {
      byDate.set(key, { ...item, date: mappedDate, fromWeekend: weekend });
    } else if (existing.fromWeekend && weekend) {
      byDate.set(key, { ...item, date: mappedDate, fromWeekend: weekend });
    }
  }
  return Array.from(byDate.values())
    .map(({ fromWeekend, ...rest }) => rest)
    .sort((a, b) => a.date - b.date);
}

/**
 * 防抖：delay 毫秒内多次调用只执行最后一次
 * （用于输入框联想搜索等高频事件）
 */
function debounce(fn, delay = 300) {
  let timer = null;
  return (...args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * 长按连发：按住期间持续触发 action，且越按越快（加速度）。
 * - mousedown 立即执行一次 → 延迟 INITIAL_DELAY 后进入循环
 * - 循环间隔从 START_INTERVAL 起，每 100ms 加速 ACCEL 毫秒，最快 MIN_INTERVAL
 * - mouseup/mouseleave/touchend/touchcancel/blur 停止
 * - 键盘 Enter/空格 单次触发（无障碍）
 * 用于 K 线缩放/平移按钮。
 */
function attachHoldRepeat(el, action) {
  if (!el) return;
  const INITIAL_DELAY = 320; // 按下后首次重复的延迟
  const START_INTERVAL = 240; // 初始重复间隔(ms)
  const MIN_INTERVAL = 40; // 最快重复间隔(ms)
  const ACCEL = 12; // 每 100ms 加速 12ms
  let timer = null;
  let holdStart = 0;
  const stop = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
  const loop = () => {
    action();
    const elapsed = Date.now() - holdStart;
    const interval = Math.max(MIN_INTERVAL, START_INTERVAL - Math.floor(elapsed / 100) * ACCEL);
    timer = setTimeout(loop, interval);
  };
  const start = (event) => {
    if (event && event.cancelable) event.preventDefault();
    stop();
    action();
    holdStart = Date.now();
    timer = setTimeout(loop, INITIAL_DELAY);
  };
  el.addEventListener("mousedown", start);
  el.addEventListener("touchstart", start, { passive: false });
  ["mouseup", "mouseleave", "touchend", "touchcancel", "blur"].forEach((ev) =>
    el.addEventListener(ev, stop)
  );
  el.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      action();
    }
  });
}

/** 创建货币格式化器（$ / ¥，随语言区域） */
function createCurrencyFormatter(code, fractionDigits) {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: code,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/**
 * 设置货币状态。cs 为货币状态对象（{code, fmt0, fmt2}），
 * 各面板拥有独立实例，避免多栏对比时币种互相覆盖。
 */
function applyCurrencyCode(code, cs = globalCurrencyState) {
  let target = code || "CNY";
  try {
    cs.fmt0 = createCurrencyFormatter(target, 0);
    cs.fmt2 = createCurrencyFormatter(target, 2);
  } catch {
    target = "CNY";
    cs.fmt0 = createCurrencyFormatter(target, 0);
    cs.fmt2 = createCurrencyFormatter(target, 2);
  }
  cs.code = target;
}

/**
 * 格式化货币金额。cs 缺省时使用全局货币状态（复利计算器）。
 * 特殊处理：US$ → $、符号与数字之间加空格。
 */
function formatCurrencyValue(value, fractionDigits = 2, cs = globalCurrencyState) {
  if (!isFinite(value)) return "—";
  let formatter = null;
  if (fractionDigits <= 0) {
    formatter = cs.fmt0;
  } else if (fractionDigits === 2) {
    formatter = cs.fmt2;
  } else {
    formatter = createCurrencyFormatter(cs.code, fractionDigits);
  }
  try {
    let formatted = formatter.format(value);
    formatted = formatted.replace(/^US\$/, "$");
    formatted = formatted.replace(/(-?)([^\d\s-]+)(.*)$/, (_, sign, sym, rest) => {
      return `${sign}${sym} ${rest.trim()}`;
    });
    return formatted;
  } catch {
    return value.toFixed(Math.max(0, fractionDigits));
  }
}

/** 格式化百分比（带正负号），如 +12.34% */
function formatPercent(value) {
  if (!isFinite(value)) return "—";
  const pctValue = (value * 100).toFixed(2);
  const sign = value > 0 ? "+" : "";
  return `${sign}${pctValue}%`;
}

/**
 * 现金流内部收益率（XIRR，二分法求解 NPV=0 的利率）。
 * 现金流：投入为负、期末资产为正；日期决定资金的时间权重。
 * @param {number[]} cashflows - 现金流（与 dates 一一对应）
 * @param {Date[]} dates - 各现金流发生日期
 * @returns {number|null} 年化收益率（小数），无解返回 null
 */
function xirrFromCashflows(cashflows, dates) {
  if (!Array.isArray(cashflows) || cashflows.length < 2 || cashflows.length !== dates.length) {
    return null;
  }
  const t0 = dates[0].getTime();
  const years = dates.map((d) => (d.getTime() - t0) / (DAYS_PER_YEAR * MS_PER_DAY));
  const f = (r) => {
    let sum = 0;
    for (let i = 0; i < cashflows.length; i++) {
      sum += cashflows[i] / Math.pow(1 + r, years[i]);
    }
    return sum;
  };
  let lo = -0.999;
  let hi = 10;
  let flo = f(lo);
  let fhi = f(hi);
  for (let k = 1; k < 60 && flo * fhi > 0; k++) {
    hi = 10 * (k + 1);
    fhi = f(hi);
  }
  if (flo * fhi > 0) return null;
  let rate = 0.1;
  for (let i = 0; i < 120; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (Math.abs(fm) < 1e-8) {
      rate = mid;
      break;
    }
    if (f(lo) * fm <= 0) hi = mid;
    else lo = mid;
    rate = mid;
  }
  return rate;
}

/**
 * 资产曲线最大回撤。
 * @param {Array} points - [{ date, value }] 按时间升序
 * @returns {{dd: number, ddStart: Date|null, ddEnd: Date|null}}
 *   dd 为小数（0.358 = -35.8%）
 */
function maxDrawdownOf(points) {
  let peak = -Infinity;
  let peakDate = null;
  let dd = 0;
  let ddStart = null;
  let ddEnd = null;
  for (const p of points || []) {
    if (!Number.isFinite(p.value)) continue;
    if (p.value > peak) {
      peak = p.value;
      peakDate = p.date;
    }
    if (peak > 0) {
      const cur = (peak - p.value) / peak;
      if (cur > dd) {
        dd = cur;
        ddStart = peakDate;
        ddEnd = p.date;
      }
    }
  }
  return { dd, ddStart, ddEnd };
}

/**
 * 定投明细派生指标：
 * - 期间收益率序列（剔除每期新增投入）
 * - 最大连续亏损天数（期间收益 < 0 的最长连续段）
 * - 回本时间（最大回撤谷底后市值恢复到回撤前峰值所需天数）
 * - 年化波动率 / 夏普 / Sortino（基于期间收益率）
 */
function dcaPeriodReturns(entries) {
  const rs = [];
  for (let i = 1; i < entries.length; i++) {
    const base = entries[i - 1].positionValue + entries[i].amount;
    if (base > 0) rs.push(entries[i].positionValue / base - 1);
  }
  return rs;
}
function longestLossDays(entries) {
  let maxLen = 0;
  let cur = 0;
  for (let i = 1; i < entries.length; i++) {
    const base = entries[i - 1].positionValue + entries[i].amount;
    const r = base > 0 ? entries[i].positionValue / base - 1 : 0;
    if (r < 0) {
      cur += (entries[i].date - entries[i - 1].date) / MS_PER_DAY;
    } else {
      cur = 0;
    }
    if (cur > maxLen) maxLen = cur;
  }
  return Math.round(maxLen);
}
function recoveryDays(entries) {
  if (!entries.length) return null;
  const valOf = (e) => Number.isFinite(e.positionValue) ? e.positionValue : Number.isFinite(e.value) ? e.value : NaN;
  // 找出最大回撤：峰值 → 谷底
  let peak = -Infinity;
  let ddPeak = 0;
  let ddValley = null;
  let peakAtValley = null;
  for (const e of entries) {
    const v = valOf(e);
    if (!isFinite(v)) continue;
    if (v > peak) peak = v;
    if (peak > 0) {
      const cur = (peak - v) / peak;
      if (cur > ddPeak) {
        ddPeak = cur;
        ddValley = e.date;
        peakAtValley = peak;
      }
    }
  }
  if (ddPeak <= 0 || !ddValley) return 0;
  // 从谷底后寻找首次恢复到回撤前峰值
  for (const e of entries) {
    if (e.date > ddValley && valOf(e) >= peakAtValley) {
      return Math.round((e.date - ddValley) / MS_PER_DAY);
    }
  }
  return null; // 至期末未恢复
}
function riskStats(entries, periodsPerYear) {
  const rs = dcaPeriodReturns(entries);
  if (!rs.length) return { vol: null, sharpe: null, sortino: null };
  const n = rs.length;
  const mean = rs.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(rs.reduce((a, b) => a + (b - mean) * (b - mean), 0) / n);
  const downSd = Math.sqrt(
    rs.reduce((a, b) => a + Math.min(b, 0) * Math.min(b, 0), 0) / n
  );
  const vol = sd * Math.sqrt(Math.max(1, periodsPerYear));
  return { vol, downSd: downSd * Math.sqrt(Math.max(1, periodsPerYear)), mean };
}

/**
 * 从「前复权 / 不复权」双序列计算历史分红。
 * 原理：同一交易日的前复权价与真实价之比为复权因子 f(t)，除息日因子跳变，
 * 每股分红 ≈ 不复权收盘价 × (1 − f(除息前)/f(除息后))。
 * @param {Array} qfqSeries - 前复权序列 [{date, close}]
 * @param {Array} rawSeries - 不复权序列 [{date, close}]
 * @returns {Array<{date: Date, amount: number}>} 每股分红（按除息日）
 */
function computeDividends(qfqSeries, rawSeries) {
  const rawByDate = new Map();
  for (const r of rawSeries) rawByDate.set(r.date.getTime(), r);
  const dividends = [];
  let prevF = null;
  for (const q of qfqSeries) {
    const r = rawByDate.get(q.date.getTime());
    if (!r || !isFinite(r.close) || r.close <= 0) continue;
    const f = q.close / r.close;
    if (prevF !== null && prevF > 0 && f > prevF) {
      const jump = 1 - prevF / f; // 除息导致的复权因子上升
      if (jump > 0.0002 && jump < 0.5) {
        dividends.push({ date: new Date(q.date), amount: r.close * jump });
      }
    }
    prevF = f;
  }
  return dividends;
}

