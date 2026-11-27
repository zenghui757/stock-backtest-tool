/**
 * ============================================================
 * 网格交易面板模板（grid-template.js）
 * gridTemplateHtml(prefix)：标的选择（共享）+ 网格参数卡（华泰式：
 * 网格类型/买卖阈值/上下界/等股/建仓/投入/杠杆/手续费/最小份额）
 * + 网格预览 + K线卡 + 收益率走势卡 + 结果卡 + 操作明细 + 名词注释。
 * ============================================================
 */
function gridTemplateHtml(prefix) {
  const id = (name) => `${prefix}${name}`;
  return `<div class="split-layout">
    <div class="split-left">
     ${symbolCardHtml(prefix, false)}
     ${pureKlineCardHtml(prefix)}
    </div>
    <div class="split-resizer" title="拖动调整标的选择与参数栏宽度" aria-hidden="true"></div>
    <div class="split-right">
    <section class="card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="gridTitle">网格交易策略参数</h3>
      </div>
      <p class="title-note" data-i18n="gridNote">参照华泰网格策略：滚动基准价，跌买涨卖，捕捉震荡行情价差</p>
     </div>
           <div class="asset-tabs range-tabs dca-preset-tabs" role="group" aria-label="历史区间">
       <span class="field-label preset-label" data-i18n="rangeLabel">历史区间</span>
       <button class="chip range-tab is-active" type="button" data-range="5y" data-i18n="range5y">近5年</button>
       <button class="chip range-tab" type="button" data-range="3y" data-i18n="range3y">近3年</button>
       <button class="chip range-tab" type="button" data-range="1y" data-i18n="range1y">近1年</button>
      </div>
<div class="asset-tabs range-tabs grid-type-tabs" role="group" aria-label="网格类型">
      <span class="field-label preset-label" data-i18n="gridGridType">网格类型</span>
      <button class="chip range-tab is-active" type="button" data-grid-type="pct" data-i18n="gridPct">比例</button>
      <button class="chip range-tab" type="button" data-grid-type="diff" data-i18n="gridDiff">差价</button>
     </div>
     <div class="param-grid">
      <label class="form-field" for="${id("gridBuyThreshold")}">
       <span class="field-label" data-i18n="gridBuyThreshold">买入阈值</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("gridBuyThreshold")}" type="number" value="1" min="0" step="0.1" />
        <span class="unit" id="${id("gridBuyUnit")}"></span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridBuyThresholdNote">价格较基准下跌该阈值时买入（差价 = 价格；比例 = %）</span>
      </label>
      <label class="form-field" for="${id("gridSellThreshold")}">
       <span class="field-label" data-i18n="gridSellThreshold">卖出阈值</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("gridSellThreshold")}" type="number" value="1" min="0" step="0.1" />
        <span class="unit" id="${id("gridSellUnit")}"></span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridSellThresholdNote">价格较基准上涨该阈值时卖出（差价 = 价格；比例 = %）</span>
      </label>
      <label class="form-field" for="${id("gridUpperBound")}">
       <span class="field-label" data-i18n="gridUpperBound">网格上界</span>
       <div class="input-with-unit has-stepper" data-step-fallback="1">
        <input id="${id("gridUpperBound")}" type="number" value="5000" min="0" step="100" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridUpperBoundNote">价格高于上界不再交易（0 = 不限制）</span>
      </label>
      <label class="form-field" for="${id("gridLowerBound")}">
       <span class="field-label" data-i18n="gridLowerBound">网格下界</span>
       <div class="input-with-unit has-stepper" data-step-fallback="1">
        <input id="${id("gridLowerBound")}" type="number" value="800" min="0" step="100" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridLowerBoundNote">价格低于下界不再交易（0 = 不限制）</span>
      </label>
      <label class="form-field" for="${id("gridTradeShares")}">
       <span class="field-label" data-i18n="gridTradeShares">单次交易份额</span>
       <div class="input-with-unit has-stepper" data-step-fallback="100">
        <input id="${id("gridTradeShares")}" type="number" value="0.01" min="0" step="0.01" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridTradeSharesNote">每次买入/卖出固定份额（等股交易），需 ≥ 最小交易份额</span>
      </label>
      <label class="form-field" for="${id("gridInitialShares")}">
       <span class="field-label" data-i18n="gridInitialShares">建仓份额</span>
       <div class="input-with-unit has-stepper" data-step-fallback="100">
        <input id="${id("gridInitialShares")}" type="number" value="1" min="0" step="0.1" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridInitialSharesNote">起始持仓份额，以基准价建仓（0 = 不建仓）</span>
      </label>
      <label class="form-field" for="${id("gridMinQty")}">
       <span class="field-label" data-i18n="gridMinQty">最小交易份额</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.01">
        <input id="${id("gridMinQty")}" type="number" value="0.01" min="0.0000001" step="0.0001" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridMinQtyNote">当前标的最小交易份额，随资产类型自动填充（美股 0.01 / A股 100 / 基金 0.01 / 币 0.0001）</span>
      </label>
      <div class="form-field form-field--full">
       <div class="fee-presets">
        <span class="field-label" data-i18n="gridFeePresets">费率预设</span>
        <button class="chip range-tab" type="button" data-fee-preset="em" title="佣金 0.025%（万2.5），最低 5 元">东方财富</button>
        <button class="chip range-tab" type="button" data-fee-preset="binance" title="现货 0.10%，最低 0.1">Binance 普通</button>
        <button class="chip range-tab" type="button" data-fee-preset="binance-vip" title="现货 0.05%（VIP），最低 0.1">Binance VIP</button>
       </div>
      </div>
      <label class="form-field" for="${id("gridFeeRate")}">
       <span class="field-label" data-i18n="gridFeeRate">手续费率</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.01">
        <input id="${id("gridFeeRate")}" type="number" value="0.01" min="0" step="0.01" />
        <span class="unit">%</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridFeeRateNote">每笔买卖按成交金额扣除的手续费比例（默认 0.01%）</span>
      </label>
      <label class="form-field" for="${id("gridMinFee")}">
       <span class="field-label" data-i18n="gridMinFee">单次最低手续费</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("gridMinFee")}" type="number" value="0.1" min="0" step="0.1" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridMinFeeNote">单笔手续费下限（低于该值按该值收取，默认 0.1）</span>
      </label>
      <div class="form-field form-field--full">
       <div class="switch-row">
        <label class="switch-field">
         <input type="checkbox" id="${id("gridLeverageToggle")}" class="switch-input" />
         <span class="switch-track"></span>
         <span class="field-label" data-i18n="gridLeverage">杠杆</span>
        </label>
        <div class="input-with-unit has-stepper leverage-input" data-step-fallback="1" id="${id("gridLeverageWrap")}" hidden>
         <input id="${id("gridLeverage")}" type="number" value="3" min="1" max="10" step="1" />
         <div class="input-stepper">
          <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
          <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
         </div>
         <button type="button" id="${id("gridLeverageClear")}" class="num-clear" title="重置为默认 3×">×</button>
        </div>
        <div class="form-field form-field--full borrow-rate-block" id="${id("gridBorrowBlock")}" hidden>
         <div class="fee-presets">
          <span class="field-label" data-i18n="gridBorrowPresets">借贷利率预设</span>
          <button class="chip range-tab" type="button" data-borrow-preset="binance" title="Binance 杠杆借款 ≈ 5.5%/年">Binance</button>
          <button class="chip range-tab" type="button" data-borrow-preset="okx" title="OKX 杠杆借款 ≈ 6%/年">OKX</button>
          <button class="chip range-tab" type="button" data-borrow-preset="bybit" title="Bybit 杠杆借款 ≈ 7.2%/年">Bybit</button>
          <button class="chip range-tab" type="button" data-borrow-preset="bitget" title="Bitget 杠杆借款 ≈ 8%/年">Bitget</button>
          <button class="chip range-tab" type="button" data-borrow-preset="custom" title="默认 5%/年">默认 5%</button>
         </div>
         <label class="field-label" for="${id("gridBorrowRate")}" data-i18n="gridBorrowRate">借贷年化利率</label>
         <div class="input-with-unit has-stepper" data-step-fallback="0.1">
          <input id="${id("gridBorrowRate")}" type="number" value="5" min="0" max="100" step="0.1" />
          <span class="unit">%</span>
          <div class="input-stepper">
           <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
           <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
          </div>
         </div>
         <span class="field-note" data-i18n="gridBorrowRateNote">杠杆模式下按年收取的借款利率；借款本金 = 名义仓位价值 − 你的保证金，未持仓时按 0 计息（默认 5%）</span>
        </div>
        <span class="field-note" data-i18n="gridLeverageNote">杠杆倍数 1-10，名义份额 = 份额 × 杠杆；开启后在K线图上显示爆仓价</span>
       </div>
      </div>
     </div>
     <div class="form-field form-field--full">
      <div class="switch-row">
       <label class="switch-field">
        <input type="checkbox" id="${id("gridExitToggle")}" class="switch-input" />
        <span class="switch-track"></span>
        <span class="field-label" data-i18n="gridExit">止盈止损</span>
       </label>
       <span class="field-note" data-i18n="gridExitNote">总体收益率达到阈值，或价格触及止盈/止损价时全部清仓退场</span>
      </div>
     </div>
     <label class="form-field" for="${id("gridExitRoi")}" id="${id("gridExitRoiField")}" hidden>
      <span class="field-label" data-i18n="gridExitRoi">总体收益率达到</span>
      <div class="input-with-unit has-stepper" data-step-fallback="1">
        <input id="${id("gridExitRoi")}" type="number" value="20" min="-100000" step="1" />
       <span class="unit">%</span>
       <div class="input-stepper">
        <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
        <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
       </div>
      </div>
       <span class="field-note" data-i18n="gridExitRoiNote">总体收益率达到该值即全部清仓（正=止盈，负=止损；负值可跌破 -100%，如 -200%）</span>
     </label>
     <label class="form-field" for="${id("gridExitHigh")}" id="${id("gridExitHighField")}" hidden>
      <span class="field-label" data-i18n="gridExitHigh">止盈价格</span>
      <div class="input-with-unit has-stepper" data-step-fallback="1">
       <input id="${id("gridExitHigh")}" type="number" value="0" min="0" step="1" />
       <div class="input-stepper">
        <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
        <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
       </div>
      </div>
      <span class="field-note" data-i18n="gridExitHighNote">价格涨到该值即全部清仓（0 = 不启用）</span>
     </label>
     <label class="form-field" for="${id("gridExitLow")}" id="${id("gridExitLowField")}" hidden>
      <span class="field-label" data-i18n="gridExitLow">止损价格</span>
      <div class="input-with-unit has-stepper" data-step-fallback="1">
       <input id="${id("gridExitLow")}" type="number" value="0" min="0" step="1" />
       <div class="input-stepper">
        <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
        <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
       </div>
      </div>
      <span class="field-note" data-i18n="gridExitLowNote">价格跌破该值即全部清仓（0 = 不启用）</span>
     </label>
     <div class="param-grid">
      <label class="form-field" for="${id("gridInvest")}">
       <span class="field-label" data-i18n="gridInvest">投入资金</span>
       <div class="input-with-unit has-stepper" data-step-fallback="1000">
        <input id="${id("gridInvest")}" type="number" value="7000" min="0" step="100" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridInvestNote">账户总资金，用于建仓与后续买入</span>
      </label>
      <label class="form-field" for="${id("gridReserved")}">
       <span class="field-label" data-i18n="gridReserved">预留保证金</span>
       <div class="input-with-unit has-stepper" data-step-fallback="1000">
        <input id="${id("gridReserved")}" type="number" value="0" min="0" step="1000" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridReservedNote">从投入资金中预留，不参与买入；最大投入 = 投入资金 − 预留保证金（自动计算）；预留保证金只降爆仓风险，按预留保证金利率每日计息</span>
      </label>
      <label class="form-field" for="${id("gridReservedRate")}">
       <span class="field-label" data-i18n="gridReservedRate">预留保证金利率</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("gridReservedRate")}" type="number" value="2" min="0" max="100" step="0.1" />
        <span class="unit">%</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="gridReservedRateNote">预留保证金放在快捷理财的年化利率（默认 2%/年，按日复利），其收益单独列示，不计入策略收益率</span>
      </label>

      <div class="form-field">
       <label class="field-label" for="${id("gridStartDateTrigger")}" data-i18n="fieldStart">开始日期</label>
       <div class="date-picker" data-input="${id("gridStartDate")}" data-placeholder="选择日期">
        <input id="${id("gridStartDate")}" type="date" aria-hidden="true" tabindex="-1" />
        <button id="${id("gridStartDateTrigger")}" class="date-trigger" type="button" aria-haspopup="dialog" aria-expanded="false">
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
       <button id="${id("gridRunBtn")}" class="btn btn-run" data-i18n="gridRun">开始回测</button>
      </div>
     </div>
    </section>
    <section class="card">
     <div class="grid-preview-block">
      <div class="details-head">
       <h4 data-i18n="gridPreview">网格预览</h4>
       <div class="muted small-text" data-i18n="gridPreviewNote">根据当前参数实时计算</div>
      </div>
      <div class="preview-grid">
       <div class="preview-item">
        <span class="field-label" data-i18n="gridBasePrice">基准价</span>
        <strong id="${id("pvBasePrice")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" data-i18n="gridBuyTrigger">买入触发价</span>
        <strong id="${id("pvBuyTrigger")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" data-i18n="gridSellTrigger">卖出触发价</span>
        <strong id="${id("pvSellTrigger")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" data-i18n="gridInitCost">建仓金额</span>
        <strong id="${id("pvInitCost")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" data-i18n="gridOneCost">单笔交易金额</span>
        <strong id="${id("pvOneCost")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" data-i18n="gridPerGridProfit">单笔网格利润</span>
        <strong id="${id("pvProfit")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" id="${id("pvMinInvestLabel")}" data-i18n="gridMinInvest">所需最小投资金额</span>
        <strong id="${id("pvMinInvest")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" data-i18n="gridMinInvest10">最小资金（网格10）</span>
        <strong id="${id("pvMinInvest10")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" data-i18n="gridMinInvest50">最小资金（网格50）</span>
        <strong id="${id("pvMinInvest50")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" data-i18n="gridMinInvest100">最小资金（网格100）</span>
        <strong id="${id("pvMinInvest100")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" data-i18n="gridMaxReserved">预留保证金最大额</span>
        <strong id="${id("pvMaxReserved")}">—</strong>
       </div>
       <div class="preview-item">
        <span class="field-label" data-i18n="gridMaxBuys">预计可买入次数</span>
        <strong id="${id("pvMaxBuys")}">—</strong>
       </div>
      </div>
      <p class="field-note" data-i18n="gridMinInvestNote">= 建仓金额 + N × 单笔交易金额（含手续费）；杠杆模式下份额为名义撬动份额，按名义金额 ÷ 杠杆计算所需资金</p>
     </div>
    </section>
    ${klineCardHtml(prefix, true)}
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
      <button id="${id("gridViewToggle")}" class="link-btn" type="button" data-i18n="viewSimple">简洁视图</button>
     </div>
     <div id="${id("gridWarning")}" class="liq-warning" hidden>
      <strong data-i18n="liqWarnTitle">⚠ 强平！</strong>
      <span data-i18n="liqWarnText">保证金不足以覆盖亏损，账户权益归零（爆仓）。</span>
     </div>
     <p class="result-legend" data-i18n="gridLegend">红虚线 = 基准价，绿虚线 = 买入触发价，蓝虚线 = 卖出触发价，黄虚线 = 网格上下界；B 为买入，S 为卖出，红色「爆」为强平</p>
     <div class="result-summary" id="${id("gridResultSimple")}" hidden>
      <div class="summary-top">
       <div class="summary-highlight">
        <div class="summary-title" data-i18n="gridProfit">总套利金额</div>
        <div class="summary-value summary-accent" data-field="gridProfit">—</div>
       </div>
       <div class="summary-highlight">
        <div class="summary-title" data-i18n="gridRoi">收益率</div>
        <div class="summary-value" data-field="gridRoi">—</div>
       </div>
      </div>
      <div class="summary-grid">
       <div class="summary-row"><span class="summary-label" data-i18n="gridBuys">买入次数</span><span class="summary-figure" data-field="gridBuys">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="gridSells">卖出次数</span><span class="summary-figure" data-field="gridSells">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="gridSkips">跳过次数</span><span class="summary-figure" data-field="gridSkips">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="gridEndEquity">期末权益</span><span class="summary-figure" data-field="gridEquity">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="gridCash">期末现金</span><span class="summary-figure" data-field="gridCash">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="gridUnits">期末持仓份额</span><span class="summary-figure" data-field="gridUnits">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="gridFees">累计手续费</span><span class="summary-figure" data-field="gridFees">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="gridInterestTotal">累计借贷利息</span><span class="summary-figure" data-field="gridInterest">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="gridReservedEnd">预留保证金(期末)</span><span class="summary-figure" data-field="gridReservedEnd">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="gridReservedInterest">预留理财收益</span><span class="summary-figure" data-field="gridReservedInterest">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="gridTotalRoiAll">账户总收益率</span><span class="summary-figure" data-field="gridTotalRoiAll">—</span></div>
      </div>
      <p class="summary-note" data-i18n="gridNoteRoi">收益率 = 期末权益 ÷ 投入资金 − 1（投入资金固定）</p>
     </div>
     <div class="result-table-wrap" id="${id("gridResult")}">
      <table class="dca-table result-table">
       <thead>
        <tr>
         <th class="align-left">数据名</th>
         <th class="align-right">最终点</th>
         <th class="align-left">备注（计算公式）</th>
        </tr>
       </thead>
       <tbody>
        <tr><td>总套利金额</td><td class="align-right" data-field="gridProfit">—</td><td class="note-cell" data-i18n="gridNoteProfit">总套利金额 = Σ(卖出回收 − 卖出部分持仓成本)；套利利润不参与复投</td></tr>
        <tr><td>收益率</td><td class="align-right" data-field="gridRoi">—</td><td class="note-cell" data-i18n="gridNoteRoi">收益率 = 期末权益 ÷ 投入资金 − 1（投入资金固定）</td></tr>
        <tr><td>买入次数</td><td class="align-right" data-field="gridBuys">—</td><td class="note-cell" data-i18n="gridNoteBuys">买入次数 = 触发买入且现金充足的成交次数</td></tr>
        <tr><td>卖出次数</td><td class="align-right" data-field="gridSells">—</td><td class="note-cell" data-i18n="gridNoteSells">卖出次数 = 触发卖出且持仓足够的成交次数</td></tr>
        <tr><td>跳过次数</td><td class="align-right" data-field="gridSkips">—</td><td class="note-cell" data-i18n="gridNoteSkips">跳过次数 = 触发但无法成交（卖出仓位不足 / 买入现金不足）</td></tr>
        <tr><td>期末权益</td><td class="align-right" data-field="gridEquity">—</td><td class="note-cell" data-i18n="gridNoteEquity">期末权益 = 现金 + 持仓份额 × (最新价 − 持仓均价)（爆仓则为 0）</td></tr>
        <tr><td>期末现金</td><td class="align-right" data-field="gridCash">—</td><td class="note-cell" data-i18n="gridNoteCash">期末现金 = 投入资金 − 建仓花费 − Σ买入 + Σ卖出回收</td></tr>
        <tr><td>期末持仓份额</td><td class="align-right" data-field="gridUnits">—</td><td class="note-cell" data-i18n="gridNoteUnits">期末持仓份额 = 建仓份额 + Σ买入 − Σ卖出（杠杆模式为名义份额）</td></tr>
        <tr><td>占用保证金</td><td class="align-right" data-field="gridMargin">—</td><td class="note-cell" data-i18n="gridNoteMargin">占用保证金 = 建仓花费 + Σ买入花费 − Σ卖出释放</td></tr>
        <tr><td>可用保证金</td><td class="align-right" data-field="gridFree">—</td><td class="note-cell" data-i18n="gridNoteFree">可用保证金 = 期末权益 − 占用保证金</td></tr>
        <tr><td>累计手续费</td><td class="align-right" data-field="gridFees">—</td><td class="note-cell" data-i18n="gridNoteFees">累计手续费 = Σ(买入 + 卖出手续费)，费率 × 成交金额，单次最低下限</td></tr>
        <tr><td>累计借贷利息</td><td class="align-right" data-field="gridInterest">—</td><td class="note-cell" data-i18n="gridNoteInterest">累计借贷利息 = Σ 每日借款本金 × 年化利率 ÷ 365（杠杆关闭时为 0）</td></tr>
        <tr><td>预留保证金(期末)</td><td class="align-right" data-field="gridReservedEnd">—</td><td class="note-cell" data-i18n="gridNoteReservedEnd">预留保证金(期末) = 预留本金 + 理财收益；只降爆仓风险，不买股，不计入策略收益率分母</td></tr>
        <tr><td>预留理财收益</td><td class="align-right" data-field="gridReservedInterest">—</td><td class="note-cell" data-i18n="gridNoteReservedInterest">预留保证金理财收益 = 预留本金按年化利率(默认 2%/年) ÷ 365.2425 每日复利累计</td></tr>
        <tr><td>账户总收益率</td><td class="align-right" data-field="gridTotalRoiAll">—</td><td class="note-cell" data-i18n="gridNoteTotalRoiAll">账户总收益率 = 账户总盈亏 ÷ 投入资金(含预留)，反映全部初始资金的综合回报</td></tr>
        <tr><td>基准价</td><td class="align-right" data-field="gridAnchor">—</td><td class="note-cell" data-i18n="gridNoteAnchor">基准价随每笔成交滚动更新为成交价</td></tr>
        <tr><td>强平日期</td><td class="align-right" data-field="gridLiqDate">—</td><td class="note-cell" data-i18n="gridNoteLiq">强平价 = 持仓均价 − 账户权益 ÷ 持仓份额（仅杠杆模式）</td></tr>
        <tr><td>强平价</td><td class="align-right" data-field="gridLiqPrice">—</td><td class="note-cell" data-i18n="gridNoteLiq">强平价 = 持仓均价 − 账户权益 ÷ 持仓份额（仅杠杆模式）</td></tr>
        <tr><td>累计分红（税前）</td><td class="align-right" data-field="gridDivIncome">—</td><td class="note-cell" data-i18n="gridNoteDivIncome">按除息日持仓份额 × 每股分红累计（由前复权与不复权价差计算）</td></tr>
        <tr><td>股息税</td><td class="align-right" data-field="gridDivTax">—</td><td class="note-cell" data-i18n="gridNoteDivTax">按投资身份适用税率扣缴的股息税</td></tr>
        <tr><td>最大回撤</td><td class="align-right" data-field="gridMaxDd">—</td><td class="note-cell" data-i18n="gridNoteMaxDd">账户权益曲线的最大回撤（含浮盈口径）</td></tr>
        <tr><td>回本时间</td><td class="align-right" data-field="gridRecover">—</td><td class="note-cell" data-i18n="gridNoteRecover">最大回撤谷底后权益恢复到回撤前峰值所需天数（未恢复显示 —）</td></tr>
       </tbody>
      </table>
     </div>
     <p class="result-message" id="${id("gridResultMsg")}" data-i18n="gridResultSummaryMsg">等待回测开始。</p>
     <div id="${id("gridExtras")}"></div>
    </section>
    <section class="card">
     <div class="card-section-title card-section-title--with-action">
      <div class="title-main">
       <h3 data-i18n="gridEventsTitle">操作明细</h3>
      </div>
      <button id="${id("gridEventsToggle")}" class="link-btn" type="button" data-i18n="mgExpand">展开</button>
     </div>
     <div id="${id("gridEventsTable")}" class="table-container mg-events-body collapsed">
      <div class="empty muted">尚无操作记录。</div>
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
    </div>
   </div>
  `;
}

