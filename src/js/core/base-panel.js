/**
 * ============================================================
 * 面板基类（base-panel.js）
 * 解决三面板(定投/马丁格尔/网格)复制粘贴问题：
 *   - 通用绑定(步进器/费率预设/借贷利率预设/日历/分栏拖动)
 *   - 通用状态(series/symbol/currency/range/loading)
 *   - 通用方法(setStatus/setPrice/setQuoteSource/formatMoney)
 *   - 子类只覆写 panel-specific 的部分(回测/结果/扩展)
 *
 * 用法：
 *   class GridPanel extends BasePanel {
 *     constructor(scope, prefix) {
 *       super(scope, prefix);
 *       this.setupGridSpecific();
 *     }
 *   }
 * ============================================================
 */
class BasePanel {
  /**
   * @param {HTMLElement} scope - 面板容器
   * @param {string} prefix - 元素 ID 前缀(用于多面板共存)
   */
  constructor(scope, prefix) {
    this.scope = scope;
    this.prefix = prefix;

    // 通用状态
    this.state = {
      series: [],
      dividends: [],
      lastResult: null,
      currentAsset: null,
      currentRangeKey: "5y",
      loading: false,
    };

    // 货币格式化(由子类或 initCurrency 注入)
    this.currency = { code: "CNY", fmt0: null, fmt2: null };
    this.fmt = (v, d = 2) => this._defaultFormat(v, d);

    // 工具引用(从 Deps 拉,便于 mock)
    this.utils = Deps.get("Utils");
    this.widgets = Deps.get("Widgets");
    this.text = () => Deps.get("Text");
    this.i18n = () => Deps.get("I18n");

    // 初始化基础结构(子类可覆写 setupBindings)
    this.$ = (q) => scope.querySelector(q.replace(/^#/, `#${prefix}`));
    this.$$ = (q) => Array.from(scope.querySelectorAll(q));

    this.setupCommonBindings();
  }

  /** 通用绑定(三个面板都用,默认安装) */
  setupCommonBindings() {
    if (this.widgets?.setupStepButtons) {
      this.widgets.setupStepButtons(this.scope);
    }
    if (this.widgets?.setupSplitResizer && this.scope.querySelector(".split-resizer")) {
      const storageKey = this._getStorageKey();
      this.widgets.setupSplitResizer(
        this.scope,
        storageKey,
        this.utils?.debounce(() => this.refreshCharts?.(), 60)
      );
    }
    this.scope.querySelectorAll(".date-picker").forEach((picker) => {
      if (window.bindDatePicker) window.bindDatePicker(picker);
    });
    this.setupLanguageRefresh();
  }

  /** 各面板的分栏 localStorage key(子类可覆写) */
  _getStorageKey() {
    return `dca-split-w-${this.constructor.name.toLowerCase()}`;
  }

  /** 语言切换时重新渲染 i18n + 日期显示 + 节点引用 */
  setupLanguageRefresh() {
    // 子类可覆写 onLangChange 来添加面板特定的刷新
  }

  /** 刷新所有图表(子类必须实现) */
  refreshCharts() {
    // 子类覆写
  }

  /** 通用状态显示 */
  setStatus(message) {
    const el = this.$("#apiStatus");
    if (!el) return;
    if (message === undefined) return;
    el.textContent = message;
    el.hidden = !message;
  }

  setQuoteSource(info) {
    const el = this.$("#priceSource");
    if (!el) return;
    if (info?.name) {
      el.textContent = info.name;
      el.hidden = false;
    } else {
      el.textContent = "";
      el.hidden = true;
    }
  }

  setQuoteTimestamp(ts) {
    const el = this.$("#quoteTimestamp");
    if (!el) return;
    el.textContent = ts ? String(ts) : "";
    el.hidden = !ts;
  }

  setPrice(value, digits = 4) {
    const el = this.$("#priceNow");
    if (!el) return;
    el.textContent = Number.isFinite(value) ? this.fmt(value, digits) : "—";
  }

  /** 默认货币格式化(子类可覆写 fmt) */
  _defaultFormat(v, d) {
    if (this.utils?.formatCurrencyValue) {
      return this.utils.formatCurrencyValue(v, d, this.currency);
    }
    return String(v);
  }

  /** 数字输入读取(空值/NaN 兜底为 0) */
  readNumber(input, fallback = 0) {
    if (!input) return fallback;
    const v = Number(input.value);
    return Number.isFinite(v) ? v : fallback;
  }

  /** 安全的 checkbox 读取 */
  readChecked(input) {
    return !!(input && input.checked);
  }

  /** 渲染结果字段:简洁卡片 + 详细表格共用 [data-field] */
  renderFields(fields, result) {
    this.scope.querySelectorAll("[data-field]").forEach((el) => {
      const key = el.dataset.field;
      if (fields[key] != null) {
        el.textContent = fields[key];
        this._applyFieldStyle(el, key, result);
      }
    });
  }

  /** 子类可覆写以自定义结果字段样式 */
  _applyFieldStyle(el, key, result) {
    // 默认无操作
  }
}

/** 注册到依赖容器,供子类引用 */
Deps.register("PanelBase", BasePanel);
