/**
 * ============================================================
 * 马丁格尔策略面板模板（martingale-template.js）
 * martingaleTemplateHtml：策略参数卡 + K线卡 + 结果卡 +
 * 操作明细（可拖动调整高度）+ 名词注释。
 * ============================================================
 */
// 参数搜索范围的一行（min / max / step 三个小输入框）
function optRangeRow(id, labelKey, suffix, dmin, dmax, dstep) {
  const minId = id(`mgOpt${suffix}Min`);
  const maxId = id(`mgOpt${suffix}Max`);
  const stepId = id(`mgOpt${suffix}Step`);
  return `<div class="opt-range-row">
    <span class="field-label" data-i18n="${labelKey}">${labelKey}</span>
    <div class="opt-range-inputs">
      <input id="${minId}" type="number" value="${dmin}" aria-label="min" />
      <span class="opt-sep">~</span>
      <input id="${maxId}" type="number" value="${dmax}" aria-label="max" />
      <span class="opt-sep">/</span>
      <input id="${stepId}" type="number" value="${dstep}" aria-label="step" />
    </div>
  </div>`;
}

function martingaleTemplateHtml(prefix) {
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
       <h3 data-i18n="rangeCardTitle">历史区间</h3>
      </div>
     </div>
           <div class="asset-tabs range-tabs dca-preset-tabs" role="group" aria-label="历史区间">
       <span class="field-label preset-label" data-i18n="rangeLabel">历史区间</span>
       <button class="chip range-tab is-active" type="button" data-range="5y" data-i18n="range5y">近5年</button>
       <button class="chip range-tab" type="button" data-range="3y" data-i18n="range3y">近3年</button>
       <button class="chip range-tab" type="button" data-range="1y" data-i18n="range1y">近1年</button>
      </div>
    </section>
    <section class="card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="dateCardTitle">日期选择</h3>
      </div>
     </div>
     <div class="param-grid">
      <div class="form-field form-field--full">
       <div class="date-range">
        <div class="date-range-item">
         <label class="field-label" for="${id("mgStartDateTrigger")}" data-i18n="fieldStart">开始日期</label>
         <div class="date-picker" data-input="${id("mgStartDate")}" data-placeholder="选择日期">
          <input id="${id("mgStartDate")}" type="date" aria-hidden="true" tabindex="-1" />
          <button id="${id("mgStartDateTrigger")}" class="date-trigger" type="button" aria-haspopup="dialog" aria-expanded="false">
           <span class="date-icon" aria-hidden="true"></span>
           <span class="date-text">选择日期</span>
          </button>
         </div>
        </div>
        <div class="date-range-item">
         <label class="field-label" for="${id("mgEndDateTrigger")}" data-i18n="fieldEnd">结束日期</label>
         <div class="date-picker" data-input="${id("mgEndDate")}" data-placeholder="选择日期">
          <input id="${id("mgEndDate")}" type="date" aria-hidden="true" tabindex="-1" />
          <button id="${id("mgEndDateTrigger")}" class="date-trigger" type="button" aria-haspopup="dialog" aria-expanded="false">
           <span class="date-icon" aria-hidden="true"></span>
           <span class="date-text">选择日期</span>
          </button>
         </div>
        </div>
       </div>
       <span class="field-note" data-i18n="mgDateRangeNote">开始日默认以开盘价建仓；填写结束日期则在该日平仓全部仓位，留空则期末保留持仓</span>
      </div>

     </div>
    </section>
    <section class="card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="feeCardTitle">费率与预留保证金</h3>
      </div>
     </div>
     <div class="param-grid">
      <div class="form-field form-field--full">
       <div class="fee-presets">
        <span class="field-label" data-i18n="feePresets">费率预设</span>
        <button class="chip range-tab" type="button" data-fee-preset="em" title="佣金 0.025%（万2.5），最低 5 元">东方财富</button>
        <button class="chip range-tab" type="button" data-fee-preset="binance" title="现货 0.10%，最低 0.1">Binance 普通</button>
        <button class="chip range-tab" type="button" data-fee-preset="binance-vip" title="现货 0.05%（VIP），最低 0.1">Binance VIP</button>
       </div>
      </div>
      <label class="form-field" for="${id("mgFeeRate")}">
       <span class="field-label" data-i18n="dcaFeeRate">手续费率</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.01">
        <input id="${id("mgFeeRate")}" type="number" value="0.01" min="0" step="0.01" />
        <span class="unit">%</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="mgFeeRateNote">每笔开仓/加仓/平仓按成交金额扣除的手续费比例</span>
      </label>
      <label class="form-field" for="${id("mgMinFee")}">
       <span class="field-label" data-i18n="dcaMinFee">单次最低手续费</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("mgMinFee")}" type="number" value="0.1" min="0" step="0.1" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="dcaMinFeeNote">单笔手续费的下限（低于该值按该值收取）</span>
      </label>
      <label class="form-field" for="${id("mgReserved")}">
       <span class="field-label" data-i18n="mgReserved">预留保证金</span>
       <div class="input-with-unit has-stepper" data-step-fallback="100">
        <input id="${id("mgReserved")}" type="number" value="0" min="0" step="100" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="mgReservedNote">不用于买股，只作为多余保证金降低爆仓风险；默认放在快捷理财，按预留保证金利率每日计息</span>
      </label>
      <label class="form-field" for="${id("mgReservedRate")}">
       <span class="field-label" data-i18n="mgReservedRate">预留保证金利率</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("mgReservedRate")}" type="number" value="2" min="0" max="100" step="0.1" />
        <span class="unit">%</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="mgReservedRateNote">预留保证金放在快捷理财的年化利率（默认 2%/年，按日复利），其收益单独列示，不计入策略收益率</span>
      </label>

     </div>
    </section>
    <section class="card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="mgLeverage">杠杆</h3>
      </div>
     </div>
     <div class="param-grid">
      <div class="form-field form-field--full">
       <div class="switch-row">
        <label class="switch-field">
         <input type="checkbox" id="${id("mgLeverageToggle")}" class="switch-input" />
         <span class="switch-track"></span>
         <span class="field-label" data-i18n="mgLeverage">杠杆</span>
        </label>
        <div class="input-with-unit has-stepper leverage-input" data-step-fallback="1" id="${id("mgLeverageWrap")}" hidden>
         <input id="${id("mgLeverage")}" type="number" value="3" min="1" max="10" step="1" />
         <div class="input-stepper">
          <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
          <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
         </div>
         <button type="button" id="${id("mgLeverageClear")}" class="num-clear" title="重置为默认 3×">×</button>
        </div>
        <div class="form-field form-field--full borrow-rate-block" id="${id("mgBorrowBlock")}" hidden>
         <div class="fee-presets">
          <span class="field-label" data-i18n="mgBorrowPresets">借贷利率预设</span>
          <button class="chip range-tab" type="button" data-borrow-preset="binance" title="Binance 杠杆借款 ≈ 5.5%/年">Binance</button>
          <button class="chip range-tab" type="button" data-borrow-preset="okx" title="OKX 杠杆借款 ≈ 6%/年">OKX</button>
          <button class="chip range-tab" type="button" data-borrow-preset="bybit" title="Bybit 杠杆借款 ≈ 7.2%/年">Bybit</button>
          <button class="chip range-tab" type="button" data-borrow-preset="bitget" title="Bitget 杠杆借款 ≈ 8%/年">Bitget</button>
          <button class="chip range-tab" type="button" data-borrow-preset="custom" title="默认 5%/年">默认 5%</button>
         </div>
         <label class="field-label" for="${id("mgBorrowRate")}" data-i18n="mgBorrowRate">借贷年化利率</label>
         <div class="input-with-unit has-stepper" data-step-fallback="0.1">
          <input id="${id("mgBorrowRate")}" type="number" value="5" min="0" max="100" step="0.1" />
          <span class="unit">%</span>
          <div class="input-stepper">
           <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
           <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
          </div>
         </div>
         <span class="field-note" data-i18n="mgBorrowRateNote">杠杆模式下按年收取的借款利率；借款本金 = 名义仓位价值 − 你的保证金，未持仓时按 0 计息（默认 5%）</span>
        </div>
       <span class="field-note" data-i18n="mgLeverageNote">杠杆倍数 1-10，开仓/加仓按杠杆放大仓位</span>
      </div>
     </div>

     </div>
    </section>
    <section class="card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="mgExit">止盈止损</h3>
      </div>
     </div>
     <div class="param-grid">
     <div class="form-field form-field--full">
      <div class="switch-row">
       <label class="switch-field">
        <input type="checkbox" id="${id("mgExitToggle")}" class="switch-input" />
        <span class="switch-track"></span>
        <span class="field-label" data-i18n="mgExit">止盈止损</span>
       </label>
       <span class="field-note" data-i18n="mgExitNote">总体收益率达到阈值，或价格触及止盈/止损价时全部清仓退场</span>
      </div>
     </div>
     <label class="form-field" for="${id("mgExitRoi")}" id="${id("mgExitRoiField")}" hidden>
      <span class="field-label" data-i18n="mgExitRoi">总体收益率达到</span>
      <div class="input-with-unit has-stepper" data-step-fallback="1">
        <input id="${id("mgExitRoi")}" type="number" value="20" min="-100000" step="1" />
       <span class="unit">%</span>
       <div class="input-stepper">
        <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
        <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
       </div>
      </div>
       <span class="field-note" data-i18n="mgExitRoiNote">总体收益率达到该值即全部清仓（正=止盈，负=止损；预留保证金推低爆仓线，负值可跌破 -100%，如 -200%）</span>
     </label>
     <label class="form-field" for="${id("mgExitHigh")}" id="${id("mgExitHighField")}" hidden>
      <span class="field-label" data-i18n="mgExitHigh">止盈价格</span>
      <div class="input-with-unit has-stepper" data-step-fallback="1">
       <input id="${id("mgExitHigh")}" type="number" value="0" min="0" step="1" />
       <div class="input-stepper">
        <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
        <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
       </div>
      </div>
      <span class="field-note" data-i18n="mgExitHighNote">价格涨到该值即全部清仓（0 = 不启用）</span>
     </label>
     <label class="form-field" for="${id("mgExitLow")}" id="${id("mgExitLowField")}" hidden>
      <span class="field-label" data-i18n="mgExitLow">止损价格</span>
      <div class="input-with-unit has-stepper" data-step-fallback="1">
       <input id="${id("mgExitLow")}" type="number" value="0" min="0" step="1" />
       <div class="input-stepper">
        <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
        <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
       </div>
      </div>
      <span class="field-note" data-i18n="mgExitLowNote">价格跌破该值即全部清仓（0 = 不启用）</span>
     </label>

     </div>
    </section>
<section class="card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="paramCardTitle">参数设置</h3>
      </div>
      <p class="title-note" data-i18n="paramCardNote">马丁格尔核心参数：加仓触发、止盈、建仓与加仓金额等</p>
     </div>

<div class="param-grid">
      <label class="form-field" for="${id("mgDrop")}">
       <span class="field-label" data-i18n="mgDrop">加仓触发跌幅</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("mgDrop")}" type="number" value="2" min="0.2" max="50" step="0.1" />
        <span class="unit">%</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="mgDropNote">相对上次买入价跌幅触发加仓（0.2-50%）</span>
      </label>
      <label class="form-field" for="${id("mgTp")}">
       <span class="field-label" data-i18n="mgTp">周期止盈目标(TP)</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("mgTp")}" type="number" value="5" min="0.2" max="1000" step="0.1" />
        <span class="unit">%</span>
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="mgTpNote">全部持仓浮动收益率（按加权平均成本）达标即平仓（0.2-1000%）</span>
      </label>
      <label class="form-field" for="${id("mgInitial")}">
       <span class="field-label" data-i18n="mgInitial">建仓金额</span>
       <div class="input-with-unit has-stepper" data-step-fallback="100">
        <input id="${id("mgInitial")}" type="number" value="1000" min="0" step="100" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="mgInitialNote">起始日以开盘价买入</span>
      </label>


      <label class="form-field" for="${id("mgAddBase")}">
       <span class="field-label" data-i18n="mgAddBase">加仓金额</span>
       <div class="input-with-unit has-stepper" data-step-fallback="100">
        <input id="${id("mgAddBase")}" type="number" value="200" min="0" step="100" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="mgAddBaseNote">第 n 次加仓金额 = 加仓金额 × 倍数^n</span>
      </label>
      <label class="form-field" for="${id("mgAddMult")}">
       <span class="field-label" data-i18n="mgAddMult">加仓倍数</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("mgAddMult")}" type="number" value="1.1" min="0.1" max="10" step="0.1" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="mgAddMultNote">加仓金额按倍数递增（0.1-10）</span>
      </label>
      <label class="form-field" for="${id("mgGapMult")}">
       <span class="field-label" data-i18n="mgGapMult">加仓间距倍数</span>
       <div class="input-with-unit has-stepper" data-step-fallback="0.1">
        <input id="${id("mgGapMult")}" type="number" value="1.1" min="0.1" max="10" step="0.1" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="mgGapMultNote">下一次加仓价差 = 上次价差 × 倍数（0.1-10）</span>
      </label>
      <label class="form-field" for="${id("mgMaxAdds")}">
       <span class="field-label" data-i18n="mgMaxAdds">最大加仓次数</span>
       <div class="input-with-unit has-stepper" data-step-fallback="1">
        <input id="${id("mgMaxAdds")}" type="number" value="10" min="0" max="100" step="1" />
        <div class="input-stepper">
         <button type="button" class="step-btn" data-direction="1" aria-label="增加数值">▲</button>
         <button type="button" class="step-btn" data-direction="-1" aria-label="减少数值">▼</button>
        </div>
       </div>
       <span class="field-note" data-i18n="mgMaxAddsNote">单周期最多加仓次数（0-100）</span>
      </label>

      <div class="form-field form-field--full">
       <div class="switch-row">
        <label class="switch-field">
         <input type="checkbox" id="${id("mgReinvest")}" class="switch-input" />
         <span class="switch-track"></span>
         <span class="field-label" data-i18n="mgReinvest">利润复投</span>
        </label>
        <span class="field-note" data-i18n="mgReinvestNote">仅当单周期利润大于最小加仓金额时启用</span>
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
     </div>
     <div class="min-funds-box" id="${id("mgMinFundsBox")}">
      <div class="min-funds-head">
       <span class="field-label" data-i18n="mgMinFunds">预设总投入</span>
       <strong class="min-funds-value" id="${id("mgMinFundsValue")}">—</strong>
      </div>
      <span class="field-note" data-i18n="mgMinFundsNote">按当前参数计算：建仓金额 + 各次补仓金额（含倍数递增）之和</span>
     </div>
    </section>
    <section class="card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="mgOptTitle">自动寻找最优参数</h3>
      </div>
      <p class="title-note" data-i18n="mgOptNote">在设定范围内随机搜索，按目标函数寻找更优的马丁格尔参数组合（参考 martin-binance 的 Optuna 寻参思路）</p>
     </div>
     <div class="param-grid">
      <label class="form-field" for="${id("mgOptObjective")}">
       <span class="field-label" data-i18n="mgOptObjective">优化目标</span>
       <select id="${id("mgOptObjective")}" class="opt-select">
        <option value="roi" data-i18n="mgOptObjRoi">总体收益率最大化</option>
        <option value="profit" data-i18n="mgOptObjProfit">期末权益最大化</option>
        <option value="sharpe" data-i18n="mgOptObjSharpe">收益回撤比最大化</option>
        <option value="dd" data-i18n="mgOptObjDd">最大回撤最小化</option>
       </select>
      </label>
      <label class="form-field" for="${id("mgOptTrials")}">
       <span class="field-label" data-i18n="mgOptTrials">搜索次数</span>
       <div class="input-with-unit has-stepper" data-step-fallback="50">
        <input id="${id("mgOptTrials")}" type="number" value="200" min="20" max="2000" step="50" />
       </div>
       <span class="field-note" data-i18n="mgOptTrialsNote">随机搜索的试验组合数（20-2000，越多越准越慢）</span>
      </label>
     </div>
     <details class="opt-ranges">
      <summary data-i18n="mgOptRanges">参数搜索范围（min / max / 步长）</summary>
      <div class="opt-range-grid">
       ${optRangeRow(id, "mgOptDrop", "Drop", "0.5", "10", "0.1")}
       ${optRangeRow(id, "mgOptTp", "Tp", "1", "30", "0.5")}
       ${optRangeRow(id, "mgOptInitial", "Initial", "500", "5000", "100")}
       ${optRangeRow(id, "mgOptAddBase", "AddBase", "100", "1000", "50")}
       ${optRangeRow(id, "mgOptAddMult", "AddMult", "1", "2", "0.05")}
       ${optRangeRow(id, "mgOptGapMult", "GapMult", "1", "2", "0.05")}
       ${optRangeRow(id, "mgOptMaxAdds", "MaxAdds", "3", "20", "1")}
      </div>
      <span class="field-note" data-i18n="mgOptRangesNote">把某参数 min 与 max 设为相同值即可固定该参数不参与寻优；留空则该参数固定为当前表单值</span>
     </details>
     <div class="form-field form-field--action">
      <button id="${id("mgOptRun")}" class="btn btn-run" data-i18n="mgOptRun">开始寻优</button>
      <button id="${id("mgOptApply")}" class="btn btn-secondary" data-i18n="mgOptApply" hidden>应用最优参数</button>
     </div>
     <p class="result-message" id="${id("mgOptStatus")}" data-i18n="mgOptIdle">填写范围后点击「开始寻优」。</p>
     <div id="${id("mgOptBest")}" class="opt-best"></div>
     <div id="${id("mgOptImportance")}" class="opt-importance"></div>
     <div id="${id("mgOptTable")}" class="opt-table-wrap"></div>
    </section>
    <section class="card">
     <div class="card-section-title">
      <div class="title-main">
       <h3 data-i18n="mgRun">回测</h3>
      </div>
     </div>
     <div class="param-grid">
      <div class="form-field form-field--action">
       <button id="${id("mgRunBtn")}" class="btn btn-run" data-i18n="mgRun">开始回测</button>
      </div>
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
      <button id="${id("mgViewToggle")}" class="link-btn" type="button" data-i18n="viewSimple">简洁视图</button>
     </div>
     <div id="${id("mgWarning")}" class="liq-warning" hidden>
      <strong data-i18n="liqWarnTitle">⚠ 爆仓！</strong>
      <span data-i18n="liqWarnText">保证金不足以覆盖亏损，账户权益归零。</span>
     </div>
     <p class="result-legend" id="${id("mgResultLegend")}" data-i18n="mgResultLegend">预警点 = 回测中触及的最危险点（强平价按当日最低价、峰值按历史最高）；最终点 = 期末结算值</p>
     <div class="result-summary" id="${id("mgResultSimple")}" hidden>
      <div class="summary-top">
       <div class="summary-highlight">
        <div class="summary-title" data-i18n="mgEndEquity">账户权益</div>
        <div class="summary-value summary-accent" data-field="mgEndEquity">—</div>
       </div>
       <div class="summary-highlight">
        <div class="summary-title" data-i18n="mgTotalPnl">总盈亏</div>
        <div class="summary-value" data-field="mgTotalPnl">—</div>
       </div>
      </div>
       <div class="summary-grid">
        <div class="summary-row"><span class="summary-label" data-i18n="mgTotalRoi" data-i18n-title="mgTotalRoiTip" title="总体收益率 = (期末权益 − 预留保证金) ÷ 预设总投入 − 1；预留越多爆仓线越低，亏损可跌破 -100%">总体收益率</span><span class="summary-figure" data-field="mgTotalRoi">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgTrades">交易次数</span><span class="summary-figure" data-field="mgTrades">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgAdds">加仓次数</span><span class="summary-figure" data-field="mgAdds">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgCycles">完成周期数</span><span class="summary-figure" data-field="mgCycles">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgLiqCount">强平次数</span><span class="summary-figure" data-field="mgLiqCount">—</span></div>
       <div class="summary-row" hidden><span class="summary-label" data-i18n="mgLiqDate">强平日期</span><span class="summary-figure" data-field="mgLiqDate">—</span></div>
       <div class="summary-row" hidden><span class="summary-label" data-i18n="mgLiqPrice">强平价</span><span class="summary-figure" data-field="mgLiqPrice">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgLeverageUsed">使用杠杆</span><span class="summary-figure" data-field="mgLeverageUsed">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgUnits">持仓数量</span><span class="summary-figure" data-field="mgUnits">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgMarginUsed">持仓保证金</span><span class="summary-figure" data-field="mgMarginUsed">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgMaxMargin">最大持仓保证金</span><span class="summary-figure" data-field="mgMaxMargin">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgMaxMarginPct">最大保证金占用率</span><span class="summary-figure" data-field="mgMaxMarginPct">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgFreeMargin">可用保证金</span><span class="summary-figure" data-field="mgFreeMargin">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgReservedUsed">预留保证金(期末)</span><span class="summary-figure" data-field="mgReservedUsed">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgReservedInterest">预留理财收益</span><span class="summary-figure" data-field="mgReservedInterest">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgTotalRoiAll">账户总收益率</span><span class="summary-figure" data-field="mgTotalRoiAll">—</span></div>
       <div class="summary-row"><span class="summary-label" data-i18n="mgInterestTotal">累计借贷利息</span><span class="summary-figure" data-field="mgInterest">—</span></div>
       </div>
        <p class="summary-note" data-i18n="mgTotalRoiNote">总体收益率 = (期末权益 − 预留保证金) ÷ 预设总投入 − 1（预设总投入 = 建仓金额 + 各次补仓金额，不含预留；预留保证金推低爆仓线，亏损可跌破 -100%）</p>
      </div>
      <div class="result-table-wrap" id="${id("mgResult")}">
      <table class="dca-table result-table">
       <thead>
        <tr>
         <th class="align-left">数据名</th>
         <th class="align-right">预警点</th>
         <th class="align-right">最终点</th>
         <th class="align-left">备注（计算公式）</th>
        </tr>
       </thead>
       <tbody>
         <tr hidden><td>强平日期</td><td class="align-right" data-field="mgLiqDate">—</td><td class="align-right">—</td><td class="note-cell" data-i18n="mgNoteLiqDate">触发：当日最低价触及强平价</td></tr>
         <tr hidden><td>强平价</td><td class="align-right" data-field="mgLiqPrice">—</td><td class="align-right">—</td><td class="note-cell" data-i18n="mgNoteLiqPrice">强平价 = 持仓均价 − 账户权益 ÷ 持仓数量</td></tr>
        <tr><td>最大持仓保证金</td><td class="align-right" data-field="mgMaxMargin">—</td><td class="align-right">—</td><td class="note-cell" data-i18n="mgNoteMaxMargin">峰值 = max(各次开仓/加仓后的持仓保证金)</td></tr>
        <tr><td>最大保证金占用率</td><td class="align-right" data-field="mgMaxMarginPct">—</td><td class="align-right">—</td><td class="note-cell" data-i18n="mgNoteMaxMarginPct">峰值 = max(持仓保证金 ÷ 账户权益 × 100%)</td></tr>
        <tr><td>账户权益</td><td class="align-right">—</td><td class="align-right" data-field="mgEndEquity">—</td><td class="note-cell" data-i18n="mgNoteEquity">账户权益 = 预设总投入 + 预留保证金 + 已实现盈亏（期末保留持仓时另含未实现盈亏）</td></tr>
        <tr><td>总盈亏</td><td class="align-right">—</td><td class="align-right" data-field="mgTotalPnl">—</td><td class="note-cell" data-i18n="mgNotePnl">总盈亏 = 账户权益 − (预设总投入 + 预留保证金)</td></tr>
        <tr><td>总体收益率</td><td class="align-right">—</td><td class="align-right" data-field="mgTotalRoi">—</td><td class="note-cell" data-i18n="mgNoteTotalRoi">总体收益率 = (期末权益 − 预留保证金) ÷ 预设总投入 − 1</td></tr>
        <tr><td>交易次数</td><td class="align-right">—</td><td class="align-right" data-field="mgTrades">—</td><td class="note-cell" data-i18n="mgNoteTrades">交易次数 = 开仓次数 + 加仓次数</td></tr>
        <tr><td>加仓次数（不含建仓）</td><td class="align-right">—</td><td class="align-right" data-field="mgAdds">—</td><td class="note-cell" data-i18n="mgNoteAdds">加仓次数 = 触发加仓的事件数（首次建仓不计入）</td></tr>
        <tr><td>强平次数</td><td class="align-right">—</td><td class="align-right" data-field="mgLiqCount">—</td><td class="note-cell" data-i18n="mgNoteLiqCount">强平次数 = 爆仓事件数（0 或 1）</td></tr>
        <tr><td>完成周期数</td><td class="align-right">—</td><td class="align-right" data-field="mgCycles">—</td><td class="note-cell" data-i18n="mgNoteCycles">完成周期数 = 止盈平仓的事件数</td></tr>
        <tr><td>使用杠杆</td><td class="align-right">—</td><td class="align-right" data-field="mgLeverageUsed">—</td><td class="note-cell" data-i18n="mgNoteLeverage">名义仓位 = 占用保证金 × 杠杆</td></tr>
        <tr><td>持仓数量</td><td class="align-right">—</td><td class="align-right" data-field="mgUnits">—</td><td class="note-cell" data-i18n="mgNoteUnits">持仓数量 = Σ(保证金 × 杠杆 ÷ 成交价)，期末保留时为期末值</td></tr>
        <tr><td>持仓保证金</td><td class="align-right">—</td><td class="align-right" data-field="mgMarginUsed">—</td><td class="note-cell" data-i18n="mgNoteMargin">持仓保证金 = Σ 各次开仓/加仓保证金（期末保留时为期末值）</td></tr>
        <tr><td>可用保证金</td><td class="align-right">—</td><td class="align-right" data-field="mgFreeMargin">—</td><td class="note-cell" data-i18n="mgNoteFree">可用保证金 = 账户权益 − 持仓保证金</td></tr>
        <tr><td>预留保证金(期末)</td><td class="align-right">—</td><td class="align-right" data-field="mgReservedUsed">—</td><td class="note-cell" data-i18n="mgNoteReserved">预留保证金(期末) = 预留本金 + 理财收益；只降爆仓风险，不买股，不计入策略收益率分母</td></tr>
        <tr><td>预留保证金理财收益</td><td class="align-right">—</td><td class="align-right" data-field="mgReservedInterest">—</td><td class="note-cell" data-i18n="mgNoteReservedInterest">预留保证金理财收益 = 预留本金 × 年化利率 ÷ 365.2425 按日复利（默认 2%/年）</td></tr>
        <tr><td>账户总收益率</td><td class="align-right">—</td><td class="align-right" data-field="mgTotalRoiAll">—</td><td class="note-cell" data-i18n="mgNoteTotalRoiAll">账户总收益率 = 账户总盈亏 ÷ (预设总投入 + 预留保证金)，反映全部初始资金的综合回报</td></tr>
        <tr><td>累计借贷利息</td><td class="align-right">—</td><td class="align-right" data-field="mgInterest">—</td><td class="note-cell" data-i18n="mgNoteInterest">累计借贷利息 = Σ 每日借款本金 × 年化利率 ÷ 365（杠杆关闭时为 0）</td></tr>
        <tr><td>累计分红（税前）</td><td class="align-right">—</td><td class="align-right" data-field="mgDivIncome">—</td><td class="note-cell" data-i18n="mgNoteDivIncome">按除息日持仓份额 × 每股分红累计（由前复权与不复权价差计算）</td></tr>
        <tr><td>股息税</td><td class="align-right">—</td><td class="align-right" data-field="mgDivTax">—</td><td class="note-cell" data-i18n="mgNoteDivTax">按投资身份适用税率扣缴的股息税</td></tr>
        <tr><td>最大回撤</td><td class="align-right">—</td><td class="align-right" data-field="mgMaxDd">—</td><td class="note-cell" data-i18n="mgNoteMaxDd">账户权益曲线的最大回撤（含浮盈口径）</td></tr>
        <tr><td>回本时间</td><td class="align-right">—</td><td class="align-right" data-field="mgRecover">—</td><td class="note-cell" data-i18n="mgNoteRecover">最大回撤谷底后权益恢复到回撤前峰值所需天数（未恢复显示 —）</td></tr>
       </tbody>
      </table>
     </div>
     <p class="result-message" id="${id("mgResultMsg")}">等待回测开始。</p>
     <div id="${id("mgExtras")}"></div>
    </section>
    <section class="card">
     <div class="card-section-title card-section-title--with-action">
      <div class="title-main">
       <h3 data-i18n="mgEvents">操作明细</h3>
      </div>
      <button id="${id("mgEventsToggle")}" class="link-btn" type="button" data-i18n="mgCollapse">收起</button>
     </div>
     <div id="${id("mgEventsTable")}" class="table-container mg-events-body">
      <div class="empty muted">尚无操作记录。</div>
     </div>
     <div id="${id("mgEventsResizer")}" class="mg-resizer" title="拖动调整高度"></div>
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
