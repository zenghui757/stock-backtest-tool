/**
 * ============================================================
 * 面板模板（templates.js）
 * symbolCardHtml：标的选择卡片（资产/区间/数据源/输入/指标/报价）。
 * klineCardHtml：K线卡片（周期切换 + 缩放/平移/全屏工具栏）。
 * panelTemplateHtml：定投回测完整面板模板（模板函数组装）。
 * ============================================================
 */
// ====== 面板模板 ======
// ====== 标的选择卡片（DCA 与马丁格尔共用） ======
/**
 * 生成"标的选择"卡片 HTML（资产标签 / 区间 / 数据源 / 输入框 / 指标 / 报价）。
 * @param {string} prefix - 元素 id 前缀（对比模式下 c0-、c1-…；单例为空串）
 * 说明：该卡片高度在对比模式下由 CSS 固定（.compare-grid .symbol-card），
 * 保证多栏各模块横向对齐。
 */
function symbolCardHtml(prefix, showRangeTabs = true) {
  const id = (name) => `${prefix}${name}`;
  return `
    <section class="card symbol-card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="symbolTitle">标的选择</h3>
      </div>
      <p class="title-note" data-i18n="symbolNote">美股 / A股 / 基金 / 虚拟货币通用，自动获取日线走势</p>
     </div>
     <div class="asset-tabs">
      <button class="chip asset-tab is-active" type="button" data-asset="us" data-i18n="assetUs">美股</button>
      <button class="chip asset-tab" type="button" data-asset="cn" data-i18n="assetCn">A股/ETF</button>
      <button class="chip asset-tab" type="button" data-asset="fund" data-i18n="assetFund">基金</button>
      <button class="chip asset-tab" type="button" data-asset="crypto" data-i18n="assetCrypto">虚拟货币</button>
     </div>
     ${showRangeTabs ? `<div class="asset-tabs range-tabs" role="group" aria-label="历史区间">
      <button class="chip range-tab is-active" type="button" data-range="5y" data-i18n="range5y">近5年</button>
      <button class="chip range-tab" type="button" data-range="3y" data-i18n="range3y">近3年</button>
      <button class="chip range-tab" type="button" data-range="1y" data-i18n="range1y">近1年</button>
     </div>` : ""}
     <div class="source-row">
      <span class="field-label" data-i18n="dataSource">数据源</span>
      <select id="${id("sourceSelect")}" class="lang-select source-select"></select>
     </div>
     <div class="row symbol-row">
      <input id="${id("symbolInput")}" placeholder="输入美股代码，如 QQQ / AAPL" list="${id("symbolOptions")}" autocomplete="off" />
      <datalist id="${id("symbolOptions")}"></datalist>
      <div class="chips"></div>
     </div>
     <div id="${id("fundSuggest")}" class="suggestion-panel" hidden aria-label="搜索结果"></div>
     <div class="metrics" id="${id("metrics")}">
      <div class="metric" data-window="1">
       <span class="metric-label" data-i18n="metric1y">1年年化收益率</span>
       <span class="metric-value">—</span>
      </div>
      <div class="metric" data-window="3">
       <span class="metric-label" data-i18n="metric3y">3年年化收益率</span>
       <span class="metric-value">—</span>
      </div>
      <div class="metric" data-window="5">
       <span class="metric-label" data-i18n="metric5y">5年年化收益率</span>
       <span class="metric-value">—</span>
      </div>
     </div>
     <div class="quote-card" aria-live="polite">
      <div class="quote-price">
       <span class="quote-label" data-i18n="quoteLatest">最新价</span>
       <span class="quote-value" id="${id("priceNow")}">—</span>
      </div>
      <div class="quote-meta">
       <span id="${id("priceSource")}" class="muted"></span>
       <span id="${id("quoteTimestamp")}" class="muted"></span>
      </div>
      <div class="quote-status muted" id="${id("apiStatus")}" data-i18n="quoteReady">准备就绪（选择标的后将自动拉取数据）。</div>
     </div>
    </section>
  `;
}

// ====== K线卡片（DCA 与马丁格尔共用） ======
/** 生成 K 线卡片 HTML：周期切换(日/周/年) + 缩放/平移/全屏工具栏 + 画布 */
function klineCardHtml(prefix, showPointsToggle = false) {
  const id = (name) => `${prefix}${name}`;
  return `
    <section class="card charts-card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="klineTitle">K线图</h3>
      </div>
      <p class="title-note" data-i18n="klineNote">显示标的历史走势，B 标记为定投买入点</p>
     </div>
     <div class="kline-toolbar">
      <div class="asset-tabs range-tabs kline-tabs" role="group" aria-label="K线周期">
       <button class="chip kline-tab is-active" type="button" data-gran="day" data-i18n="granDay">日</button>
       <button class="chip kline-tab" type="button" data-gran="week" data-i18n="granWeek">周</button>
       <button class="chip kline-tab" type="button" data-gran="year" data-i18n="granYear">年</button>
      </div>
      ${showPointsToggle ? `<label class="points-toggle">
       <input id="${id("klineShowPoints")}" type="checkbox" checked />
       <span data-i18n="klineShowPoints">显示交易点</span>
      </label>` : ""}
      <div class="kline-nav-controls" role="group" aria-label="K线缩放移动">
       <button id="${id("klineFullscreen")}" class="kline-nav-btn" type="button" data-i18n-title="fullscreen" title="全屏">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>
       </button>
       <button id="${id("klineZoomOut")}" class="kline-nav-btn" type="button" title="缩小">-</button>
       <button id="${id("klinePanLeft")}" class="kline-nav-btn" type="button" title="左移">&lt;</button>
       <button id="${id("klinePanRight")}" class="kline-nav-btn" type="button" title="右移">&gt;</button>
       <button id="${id("klineZoomIn")}" class="kline-nav-btn" type="button" title="放大">+</button>
      </div>
     </div>
     <canvas id="${id("klineChart")}" class="kline-canvas" width="900" height="360" aria-label="K线图" role="img"></canvas>
     <div class="muted small-text" id="${id("klineStatus")}"></div>
    </section>
  `;
}

/**
 * 纯K线卡片（左侧栏固定显示，不进行任何买卖/网格标记勾勒）。
 */
function pureKlineCardHtml(prefix) {
  const id = (name) => `${prefix}${name}`;
  return `
    <section class="card pure-kline-card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="pureKlineTitle">价格K线</h3>
      </div>
     </div>
     <canvas id="${id("pureKlineChart")}" class="kline-canvas" width="900" height="360" aria-label="价格K线" role="img"></canvas>
    </section>
  `;
}

function panelTemplateHtml(prefix) {
  const id = (name) => `${prefix}${name}`;
  return `${symbolCardHtml(prefix, false)}
    <section class="card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="paramTitle">定投参数</h3>
      </div>
      <p class="title-note" data-i18n="paramNote">设定建仓金额与周期定投策略</p>
     </div>
     <div class="asset-tabs range-tabs dca-preset-tabs" role="group" aria-label="预设回测时长">
      <span class="field-label preset-label" data-i18n="presetLabel">预设回测时长</span>
      <button class="chip range-tab" type="button" data-years="1" data-i18n="preset1y" data-i18n-title="presetTip" title="点击自动设置回测区间并开始回测">近1年</button>
      <button class="chip range-tab" type="button" data-years="3" data-i18n="preset3y" data-i18n-title="presetTip" title="点击自动设置回测区间并开始回测">近3年</button>
      <button class="chip range-tab" type="button" data-years="5" data-i18n="preset5y" data-i18n-title="presetTip" title="点击自动设置回测区间并开始回测">近5年</button>
     </div>
     <div class="param-grid">
      <label class="form-field" for="${id("initialCash")}">
       <span class="field-label" data-i18n="fieldInitial">初始投入金额（建仓）</span>
       <div class="input-with-unit has-stepper" data-step-fallback="100">
        <input id="${id("initialCash")}" type="number" value="0" min="0" step="100" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="noteInitial">起始日一次性买入的资金</span>
      </label>
      <label class="form-field" for="${id("cashPer")}">
       <span class="field-label" data-i18n="fieldPeriodic">每期投入金额</span>
       <div class="input-with-unit has-stepper" data-step-fallback="100">
        <input id="${id("cashPer")}" type="number" value="100" min="0" step="100" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="notePeriodic">定投周期内固定投入金额</span>
      </label>
      <label class="form-field" for="${id("stepDays")}">
       <span class="field-label" data-i18n="fieldStep">期距（天）</span>
       <div class="input-with-unit has-stepper" data-step-fallback="1">
        <input id="${id("stepDays")}" type="number" value="7" min="1" step="1" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="noteStep">两次定投之间的间隔</span>
      </label>
      <div class="form-field form-field--full">
       <div class="fee-presets">
        <span class="field-label" data-i18n="feePresets">费率预设</span>
        <button class="chip range-tab" type="button" data-fee-preset="em" title="佣金 0.025%（万2.5），最低 5 元">东方财富</button>
        <button class="chip range-tab" type="button" data-fee-preset="binance" title="现货 0.10%，最低 0.1">Binance 普通</button>
        <button class="chip range-tab" type="button" data-fee-preset="binance-vip" title="现货 0.05%（VIP），最低 0.1">Binance VIP</button>
       </div>
      </div>
      <label class="form-field" for="${id("feeRate")}">
       <span class="field-label" data-i18n="dcaFeeRate">手续费率</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.01">
        <input id="${id("feeRate")}" type="number" value="0" min="0" step="0.01" />
        <span class="unit">%</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="dcaFeeRateNote">每笔买入按比例扣除的手续费（0 表示无手续费）</span>
      </label>
      <label class="form-field" for="${id("minFee")}">
       <span class="field-label" data-i18n="dcaMinFee">单次最低手续费</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("minFee")}" type="number" value="0" min="0" step="0.1" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="dcaMinFeeNote">单笔手续费的下限（低于该值按该值收取）</span>
      </label>
      <label class="form-field" for="${id("inflation")}">
       <span class="field-label" data-i18n="dcaInflation">年通胀率</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.5">
        <input id="${id("inflation")}" type="number" value="2" min="0" step="0.5" />
        <span class="unit">%</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="dcaInflationNote">用于计算实际收益率（默认 2%）</span>
      </label>
      <label class="form-field" for="${id("mgmtFee")}">
       <span class="field-label" data-i18n="dcaMgmtFee">基金管理费</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.05">
        <input id="${id("mgmtFee")}" type="number" value="0.2" min="0" step="0.05" />
        <span class="unit">%/年</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="dcaMgmtFeeNote">按持仓市值每日计提（QQQ ≈ 0.20%/年）</span>
      </label>
      <label class="form-field" for="${id("custodyFee")}">
       <span class="field-label" data-i18n="dcaCustodyFee">托管费</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.01">
        <input id="${id("custodyFee")}" type="number" value="0.05" min="0" step="0.01" />
        <span class="unit">%/年</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="dcaCustodyFeeNote">与基金管理费一并按年计提（默认 0.05%）</span>
      </label>
      <label class="form-field" for="${id("riskFree")}">
       <span class="field-label" data-i18n="dcaRiskFree">无风险利率</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.25">
        <input id="${id("riskFree")}" type="number" value="2" min="0" step="0.25" />
        <span class="unit">%</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="dcaRiskFreeNote">用于夏普比率计算（默认 2%）</span>
      </label>
      <label class="form-field" for="${id("buyDay")}">
       <span class="field-label" data-i18n="dcaBuyDay">每月定投日</span>
       <div class="input-with-unit has-stepper" data-step-fallback="1">
        <input id="${id("buyDay")}" type="number" value="0" min="0" max="28" step="1" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="dcaBuyDayNote">0 = 按期距天数定投；1-28 = 每月固定日（如 1 号 / 15 号）</span>
      </label>
      <div class="form-field">
       <label class="field-label" for="${id("startDateTrigger")}" data-i18n="fieldStart">开始日期</label>
       <div class="date-picker" data-input="${id("startDate")}" data-placeholder="选择日期">
        <input id="${id("startDate")}" type="date" aria-hidden="true" tabindex="-1" />
        <button id="${id("startDateTrigger")}" class="date-trigger" type="button" aria-haspopup="dialog" aria-expanded="false">
         <span class="date-icon" aria-hidden="true"></span>
         <span class="date-text">选择日期</span>
        </button>
       </div>
      </div>
      <div class="form-field">
       <label class="field-label" for="${id("endDateTrigger")}" data-i18n="fieldEnd">结束日期</label>
       <div class="date-picker" data-input="${id("endDate")}" data-placeholder="选择日期">
        <input id="${id("endDate")}" type="date" aria-hidden="true" tabindex="-1" />
        <button id="${id("endDateTrigger")}" class="date-trigger" type="button" aria-haspopup="dialog" aria-expanded="false">
         <span class="date-icon" aria-hidden="true"></span>
         <span class="date-text">选择日期</span>
        </button>
       </div>
      </div>
      <div class="form-field form-field--full">
       <span class="field-label" data-i18n="identityLabel">投资身份</span>
       <div class="asset-tabs identity-tabs" role="group" aria-label="投资身份">
        <button class="chip identity-tab is-active" type="button" data-identity="cn" data-i18n="identityCn">中国投资者</button>
        <button class="chip identity-tab" type="button" data-identity="us" data-i18n="identityUs">美国投资者</button>
       </div>
       <span class="field-note" data-i18n="identityNote">中国投资者按股息税 10% + 换汇成本 0.3% 估算；美国投资者按股息税 15%</span>
      </div>
      <div class="form-field form-field--action">
       <button id="${id("runBtn")}" class="btn btn-run" data-i18n="runBtn">开始回测</button>
      </div>
     </div>
    </section>
    ${klineCardHtml(prefix, true)}
    <div class="charts-divider"></div>
    <div class="chart-block">
     <div class="details-head">
      <h4 data-i18n="chartTitle">资金走势</h4>
      <div class="muted small-text" id="${id("chartHint")}" data-i18n="chartHint">图例可切换，悬停查看详细数据，滚轮缩放时间轴，双击重置视图</div>
     </div>
     <div class="chart-legend" id="${id("chartLegend")}">
      <button class="legend-item is-active" type="button" data-series="invested">
       <span class="swatch swatch-invested"></span>
       <span data-i18n="legendInvested">累计投入</span>
      </button>
      <button class="legend-item is-active" type="button" data-series="value">
       <span class="swatch swatch-value"></span>
       <span data-i18n="legendValue">持仓市值</span>
      </button>
      <button class="legend-item is-active" type="button" data-series="lump">
       <span class="swatch swatch-lump"></span>
       <span data-i18n="legendLump">一次性买入</span>
      </button>
     </div>
     <canvas id="${id("resultChart")}" class="funds-canvas" width="900" height="360" aria-label="定投资金走势" role="img"></canvas>
     <div id="${id("chartTooltip")}" class="chart-tooltip" hidden></div>
     <div class="muted small-text" id="${id("chartStatus")}">等待计算完成后显示。</div>
    </div>
    </section>
    <section class="card roi-chart-card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="roiChartTitle">收益率走势</h3>
      </div>
      <p class="title-note" data-i18n="roiChartHint">持有市值/投入资金</p>
     </div>
     <canvas id="${id("roiChart")}" class="roi-canvas" width="900" height="200" aria-label="收益率走势" role="img"></canvas>
     <div id="${id("roiTooltip")}" class="chart-tooltip" hidden></div>
     <div class="muted small-text" id="${id("roiStatus")}">等待计算完成后显示。</div>
    </section>
    <section class="card">
     <div class="card-section-title card-section-title--with-action">
      <div class="title-main">
       <h3 data-i18n="resultTitle">结果</h3>
      </div>
      <div class="title-actions">
       <button id="${id("resultExpandToggle")}" class="link-btn" type="button" data-i18n="expandAll">展开全部</button>
       <button id="${id("dcaViewToggle")}" class="link-btn" type="button" data-i18n="viewSimple">简洁视图</button>
      </div>
     </div>
     <div class="result-hero" id="${id("resultHero")}" hidden>
      <div class="result-hero-item"><span class="field-label" data-i18n="sumCost">投入本金</span><strong data-field="heroCost">—</strong></div>
      <div class="result-hero-item"><span class="field-label" data-i18n="sumValue">期末总资产</span><strong data-field="heroValue">—</strong></div>
      <div class="result-hero-item"><span class="field-label" data-i18n="profitTitle">期末总收益</span><strong data-field="heroProfit">—</strong></div>
      <div class="result-hero-item"><span class="field-label" data-i18n="sumXirr">XIRR</span><strong data-field="heroXirr">—</strong></div>
      <div class="result-hero-item"><span class="field-label" data-i18n="sumMaxDrawdown">最大回撤</span><strong data-field="heroDd">—</strong></div>
       <div class="result-hero-item"><span class="field-label" data-i18n="sumBestYear">最佳年份</span><strong data-field="heroBest">—</strong></div>
       <div class="result-hero-item"><span class="field-label" data-i18n="sumWorstYear">最差年份</span><strong data-field="heroWorst">—</strong></div>
       <div class="result-hero-item"><span class="field-label" data-i18n="sumRecover">回本时间</span><strong data-field="heroRecover">—</strong></div>
      </div>
     <p class="result-legend" data-i18n="dcaResultLegend">最终点 = 期末结算值</p>
     <div class="result-summary" id="${id("resultSummarySimple")}" hidden>
      <div class="summary-top">
       <div class="summary-highlight">
        <div class="summary-title" data-i18n="roiTitle">定投收益率</div>
        <div class="summary-value summary-accent" data-field="roiPct">—</div>
       </div>
       <div class="summary-highlight">
        <div class="summary-title" data-i18n="profitTitle">期末总收益</div>
        <div class="summary-value" data-field="profitValue">—</div>
       </div>
      </div>
      <div class="summary-grid">
       <div class="summary-row"><span class="summary-label" data-i18n="sumCost">投入本金</span><span class="summary-figure" data-field="cost">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="sumTotalRoi">总体收益率</span><span class="summary-figure" data-field="roiPct">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="sumValue">期末总资产</span><span class="summary-figure" data-field="value">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="sumCagr">年化收益率</span><span class="summary-figure" data-field="cagr">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="sumBuys">买入次数</span><span class="summary-figure" data-field="buys">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="sumUnits">持有份额</span><span class="summary-figure" data-field="units">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="sumInitial">建仓金额</span><span class="summary-figure" data-field="initial">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="sumFees">累计手续费</span><span class="summary-figure" data-field="fees">—</span></div>
      </div>
     </div>
     <div class="result-table-wrap collapsed" id="${id("resultSummary")}">
      <table class="dca-table result-table">
       <thead>
        <tr>
         <th class="align-left">数据名</th>
         <th class="align-right">最终点</th>
         <th class="align-left">备注（计算公式）</th>
        </tr>
       </thead>
       <tbody>
         <tr><td data-i18n="roiTitle">定投收益率</td><td class="align-right" data-field="roiPct">—</td><td class="note-cell" data-i18n="dcaNoteRoi">定投收益率 = (期末总资产 − 投入本金) ÷ 投入本金</td></tr>
         <tr><td data-i18n="sumTotalRoi">总体收益率</td><td class="align-right" data-field="roiPct">—</td><td class="note-cell" data-i18n="dcaNoteTotalRoi">总体收益率 = 定投收益率（期末总资产 ÷ 投入本金 − 1）</td></tr>
        <tr><td data-i18n="profitTitle">期末总收益</td><td class="align-right" data-field="profitValue">—</td><td class="note-cell" data-i18n="dcaNoteProfit">期末总收益 = 期末总资产 − 投入本金</td></tr>
        <tr><td data-i18n="sumCost">投入本金</td><td class="align-right" data-field="cost">—</td><td class="note-cell" data-i18n="dcaNoteCost">投入本金 = 建仓金额 + Σ 各期定投金额</td></tr>
        <tr><td data-i18n="sumValue">期末总资产</td><td class="align-right" data-field="value">—</td><td class="note-cell" data-i18n="dcaNoteValue">期末总资产 = 持有份额 × 最新收盘价</td></tr>
        <tr><td data-i18n="sumCagr">年化收益率</td><td class="align-right" data-field="cagr">—</td><td class="note-cell" data-i18n="dcaNoteCagr">CAGR = (期末价 ÷ 期初价)^(1/年数) − 1</td></tr>
        <tr class="is-extra"><td>买入次数</td><td class="align-right" data-field="buys">—</td><td class="note-cell" data-i18n="dcaNoteBuys">买入次数 = 建仓（若开启）+ 各期定投次数</td></tr>
        <tr class="is-extra"><td>持有份额</td><td class="align-right" data-field="units">—</td><td class="note-cell" data-i18n="dcaNoteUnits">持有份额 = Σ(各期金额 − 手续费 ÷ 当日收盘价)</td></tr>
        <tr class="is-extra"><td>建仓金额</td><td class="align-right" data-field="initial">—</td><td class="note-cell" data-i18n="dcaNoteInitial">建仓金额 = 起始日一次性买入金额</td></tr>
        <tr class="is-extra"><td>累计手续费</td><td class="align-right" data-field="fees">—</td><td class="note-cell" data-i18n="dcaNoteFees">累计手续费 = Σ 各笔买入手续费（费率 × 金额，单次最低下限）</td></tr>
        <tr class="is-extra"><td data-i18n="mgMaxDrawdown">最大回撤</td><td class="align-right" data-field="maxDrawdown">—</td><td class="note-cell" data-i18n="dcaNoteDrawdown">最大回撤 = 持仓市值曲线峰值到谷底的最大跌幅（含各期投入）</td></tr>
        <tr class="is-extra"><td>XIRR 现金流年化</td><td class="align-right" data-field="xirr">—</td><td class="note-cell" data-i18n="dcaNoteXirr">XIRR = 按每笔投入与期末资产的时间加权收益率（IRR），比简单收益率更准确</td></tr>
        <tr class="is-extra"><td>一次性买入收益</td><td class="align-right" data-field="lumpRoi">—</td><td class="note-cell" data-i18n="dcaNoteLump">一次性买入 = 首笔买入日将全部投入一次性买入并持有到期（基准对比）</td></tr>
        <tr class="is-extra"><td>现金收益</td><td class="align-right" data-field="cashRoi">—</td><td class="note-cell" data-i18n="dcaNoteCash">现金 = 全部投入未投资，收益率恒为 0（基准对比）</td></tr>
        <tr class="is-extra"><td>实际收益率（扣通胀）</td><td class="align-right" data-field="realRoi">—</td><td class="note-cell" data-i18n="dcaNoteReal">实际收益率 = (1 + XIRR) ÷ (1 + 年通胀率) − 1</td></tr>
        <tr class="is-extra"><td>最大连续亏损</td><td class="align-right" data-field="lossDays">—</td><td class="note-cell" data-i18n="dcaNoteLossDays">期间收益为负的最长连续天数</td></tr>
        <tr class="is-extra"><td data-i18n="mgRecoverDays">回本时间</td><td class="align-right" data-field="recoverDays">—</td><td class="note-cell" data-i18n="dcaNoteRecover">最大回撤谷底后市值恢复到回撤前峰值所需天数（未恢复显示 —）</td></tr>
        <tr class="is-extra"><td>年化波动率</td><td class="align-right" data-field="vol">—</td><td class="note-cell" data-i18n="dcaNoteVol">期间收益率的年化标准差</td></tr>
        <tr class="is-extra"><td>夏普比率</td><td class="align-right" data-field="sharpe">—</td><td class="note-cell" data-i18n="dcaNoteSharpe">夏普 = (XIRR − 无风险利率) ÷ 年化波动率</td></tr>
        <tr class="is-extra"><td>Sortino 比率</td><td class="align-right" data-field="sortino">—</td><td class="note-cell" data-i18n="dcaNoteSortino">Sortino = (XIRR − 无风险利率) ÷ 下行波动率</td></tr>
        <tr class="is-extra"><td>年度管理/托管费</td><td class="align-right" data-field="annualFeeCost">—</td><td class="note-cell" data-i18n="dcaNoteAnnualFee">按持仓市值每日计提的年化费用（管理费 + 托管费）</td></tr>
        <tr class="is-extra"><td>实际购买力</td><td class="align-right" data-field="realValue">—</td><td class="note-cell" data-i18n="dcaNoteRealValue">期末资产按年通胀率折算的当前购买力</td></tr>
        <tr class="is-extra"><td>累计分红（税前现金）</td><td class="align-right" data-field="divIncome">—</td><td class="note-cell" data-i18n="dcaNoteDivIncome">回测区间内实际收到的现金分红合计（每股分红 × 持有份额，由前复权与不复权价差计算）</td></tr>
        <tr class="is-extra"><td>分红再投资收益</td><td class="align-right" data-field="divReinvestGain">—</td><td class="note-cell" data-i18n="dcaNoteDivReinvest">分红未取出而是按市价再买入产生的额外收益（复权口径 vs 未复投口径差值）</td></tr>
        <tr class="is-extra"><td>未复投分红</td><td class="align-right" data-field="divCash">—</td><td class="note-cell" data-i18n="dcaNoteDivCash">若分红全部留作现金不进行再投资，期末手上持有的分红现金（税前）</td></tr>
        <tr class="is-extra"><td>价格上涨收益</td><td class="align-right" data-field="capGain">—</td><td class="note-cell" data-i18n="dcaNoteCapGain">未复投口径期末市值 − 投入本金 − 累计分红（纯价格变动贡献）</td></tr>
        <tr class="is-extra"><td>手续费影响</td><td class="align-right" data-field="feeImpact">—</td><td class="note-cell" data-i18n="dcaNoteFeeImpact">交易手续费对期末资产的拉低（无手续费口径 − 有手续费口径）</td></tr>
        <tr class="is-extra"><td>管理/托管费影响</td><td class="align-right" data-field="mgmtImpact">—</td><td class="note-cell" data-i18n="dcaNoteMgmtImpact">年度管理/托管费对期末资产的拉低（无管理费口径 − 含管理费口径）</td></tr>
        <tr class="is-extra"><td>股息税影响</td><td class="align-right" data-field="taxImpact">—</td><td class="note-cell" data-i18n="dcaNoteTaxImpact">按投资身份适用税率扣缴的股息税（税后分红 − 税前分红）</td></tr>
        <tr class="is-extra"><td>换汇成本影响</td><td class="align-right" data-field="fxImpact">—</td><td class="note-cell" data-i18n="dcaNoteFxImpact">中国投资者每次换汇按投入金额 0.3% 估算的成本</td></tr>
       </tbody>
      </table>
     </div>
      <p class="result-message" id="${id("resultMessage")}">等待回测开始。</p>
      <div id="${id("dcaExtras")}"></div>
    </section>
    <section class="card">
     <div class="card-section-title card-section-title--with-action">
      <div class="title-main">
       <h3 data-i18n="detailTitle">定投明细</h3>
      </div>
      <button id="${id("tableToggle")}" class="link-btn" type="button" data-i18n="expandAll">展开全部</button>
     </div>
     <div id="${id("tableContainer")}" class="table-container collapsed">
      <div class="empty muted">尚无交易数据。</div>
     </div>
    </section>
    <section class="card glossary-card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="glossaryTitle">名词注释</h3>
      </div>
     </div>
     <div id="${id("glossary")}" class="glossary-body"></div>
    </section>
  `;
}
