/**
 * ============================================================
 * 杠杆模拟器模板（leverage-template.js）
 * leverageTemplateHtml(prefix)：组装「符号选择 + 杠杆参数 + 双K线对比 +
 * 结果指标 + 名词注释」的完整面板模板。
 * 复用 templates.js 的 symbolCardHtml（标的选择/行情/指标）。
 * ============================================================
 */
function leverageTemplateHtml(prefix) {
  const id = (name) => `${prefix}${name}`;
  return `
    ${symbolCardHtml(prefix, true)}
    <section class="card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="lvParamsTitle">杠杆参数</h3>
      </div>
      <p class="title-note" data-i18n="lvParamsNote">设定杠杆倍数与年费，模拟按日重置的杠杆虚拟标的</p>
     </div>
     <div class="param-grid">
      <label class="form-field" for="${id("leverage")}">
       <span class="field-label" data-i18n="lvLeverage">杠杆倍数</span>
       <select id="${id("leverage")}">
        <option value="2">2x</option>
        <option value="3" selected>3x</option>
        <option value="5">5x</option>
       </select>
      </label>
      <label class="form-field" for="${id("direction")}">
       <span class="field-label" data-i18n="lvDirection">方向</span>
       <select id="${id("direction")}">
        <option value="long" selected>做多</option>
        <option value="short">做空</option>
       </select>
      </label>
      <label class="form-field" for="${id("annualFee")}">
       <span class="field-label" data-i18n="lvAnnualFee">杠杆年费%</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("annualFee")}" type="number" value="1" min="0" step="0.1" />
        <span class="unit">%</span>
       </div>
       <span class="field-note" data-i18n="lvAnnualFeeNote">按日计提（复利），默认 1%</span>
      </label>
      <div class="form-field form-field--action">
       <button id="${id("runBtn")}" class="btn btn-run" data-i18n="lvRun">开始模拟</button>
      </div>
     </div>
    </section>
    <section class="card charts-card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="lvKlineTitle">K线对比</h3>
      </div>
      <p class="title-note" data-i18n="lvKlineNote">上：标的；下：杠杆虚拟标的（按日重置）</p>
     </div>
     <div class="kline-toolbar">
      <div class="asset-tabs range-tabs kline-tabs" role="group" aria-label="K线周期">
       <button class="chip kline-tab is-active" type="button" data-gran="day" data-i18n="granDay">日</button>
       <button class="chip kline-tab" type="button" data-gran="week" data-i18n="granWeek">周</button>
       <button class="chip kline-tab" type="button" data-gran="year" data-i18n="granYear">年</button>
      </div>
      <div class="kline-nav-controls" role="group" aria-label="K线缩放移动">
       <button id="${id("klineZoomOut")}" class="kline-nav-btn" type="button" title="缩小">-</button>
       <button id="${id("klinePanLeft")}" class="kline-nav-btn" type="button" title="左移">&lt;</button>
       <button id="${id("klinePanRight")}" class="kline-nav-btn" type="button" title="右移">&gt;</button>
       <button id="${id("klineZoomIn")}" class="kline-nav-btn" type="button" title="放大">+</button>
      </div>
     </div>
     <div class="lv-kline-block">
      <div class="lv-kline-head">
       <span data-i18n="lvUnderlying">标的</span>
       <button id="${id("underlyingFullscreen")}" class="kline-nav-btn lv-fs" type="button" title="全屏">⛶</button>
      </div>
      <canvas id="${id("underlyingKline")}" class="kline-canvas" width="900" height="300" aria-label="标的K线" role="img"></canvas>
      <div class="muted small-text" id="${id("underlyingStatus")}"></div>
     </div>
     <div class="charts-divider"></div>
     <div class="lv-kline-block">
      <div class="lv-kline-head">
       <span data-i18n="lvLeveraged">杠杆虚拟标的</span>
       <button id="${id("leveragedFullscreen")}" class="kline-nav-btn lv-fs" type="button" title="全屏">⛶</button>
      </div>
      <canvas id="${id("leveragedKline")}" class="kline-canvas" width="900" height="300" aria-label="杠杆虚拟标的K线" role="img"></canvas>
      <div class="muted small-text" id="${id("leveragedStatus")}"></div>
     </div>
    </section>
    <section class="card">
     <div class="card-section-title card-section-title--with-action">
      <div class="title-main">
       <h3 data-i18n="lvResultTitle">模拟结果</h3>
      </div>
     </div>
     <div class="metrics" id="${id("resultMetrics")}">
      <div class="metric"><span class="metric-label" data-i18n="lvEndIndex">期末净值（期初=100）</span><span class="metric-value" data-field="lvEndIndex">—</span></div>
      <div class="metric"><span class="metric-label" data-i18n="lvReturn">杠杆收益率</span><span class="metric-value" data-field="lvReturn">—</span></div>
      <div class="metric"><span class="metric-label" data-i18n="lvUnderReturn">标的收益率</span><span class="metric-value" data-field="lvUnderReturn">—</span></div>
      <div class="metric"><span class="metric-label" data-i18n="lvMaxDD">最大回撤</span><span class="metric-value" data-field="lvMaxDD">—</span></div>
      <div class="metric"><span class="metric-label" data-i18n="lvFeeDrag">年费损耗</span><span class="metric-value" data-field="lvFeeDrag">—</span></div>
      <div class="metric"><span class="metric-label" data-i18n="lvExcess">超额收益（杠杆−标的）</span><span class="metric-value" data-field="lvExcess">—</span></div>
     </div>
     <p class="result-message" id="${id("resultMessage")}">等待模拟开始。</p>
     <p class="muted small-text" data-i18n="lvNoteFee">杠杆 ETF 按日重置，长期受复利费用与波动拖累；仅供研究演示，非真实金融产品。</p>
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
