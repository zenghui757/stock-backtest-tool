/**
 * ============================================================
 * 语言 / 主题 / 涨跌颜色运行时（i18n-runtime.js）
 * initLang / switchLanguage：语言状态与 localStorage 持久化。
 * applyI18n：按 data-i18n / data-i18n-title 应用静态文案。
 * initColorMode / applyColorMode：涨跌颜色模式。
 * refreshFormatters：重建数字/货币格式化器。
 * ============================================================
 */
function refreshFormatters() {
  numberFmt2 = new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  applyCurrencyCode(globalCurrencyState.code);
}

function initLang() {
  let saved = null;
  try {
    saved = localStorage.getItem(LANG_KEY);
  } catch (e) {
    // ignore
  }
  if (saved === "en" || saved === "zh") {
    IS_EN = saved === "en";
  } else {
    IS_EN = /^en/i.test((navigator.language || "") || "");
  }
  LOCALE = IS_EN ? "en-US" : "zh-CN";
  TEXT = IS_EN ? TEXT_EN : TEXT_ZH;
  refreshFormatters();
}

function applyI18n(scope = document) {
  const dict = I18N_HTML[IS_EN ? "en" : "zh"] || I18N_HTML.zh;
  scope.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (key && dict[key] != null) el.textContent = dict[key];
  });
  scope.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.dataset.i18nTitle;
    if (key && dict[key] != null) el.title = dict[key];
  });
  if (scope === document || scope === document.body) {
    const langSelect = document.querySelector("#langSelect");
    if (langSelect) langSelect.value = IS_EN ? "en" : "zh";
    document.documentElement.lang = IS_EN ? "en" : "zh-CN";
    if (dict.pageTitle) document.title = dict.pageTitle;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && dict.metaDescription) {
      metaDesc.setAttribute("content", dict.metaDescription);
    }
  }
  const colorBtn = document.querySelector("#colorModeToggle");
  if (colorBtn) {
    colorBtn.innerHTML = getColorModeLabelHtml();
  }
  const compareCols = document.querySelector("#compareCols");
  if (compareCols && !compareCols.hidden) {
    compareCols.querySelectorAll("option").forEach((o, i) => {
      o.textContent = IS_EN ? `${o.value} cols` : `${o.value} 栏`;
    });
  }
}

function getAssetPlaceholder(asset) {
  const cfg = ASSET_CONFIG[asset] || ASSET_CONFIG.us;
  const p = cfg.placeholder || {};
  return p[IS_EN ? "en" : "zh"] || p.zh || "";
}

function initColorMode() {
  let saved = null;
  try {
    saved = localStorage.getItem(COLOR_KEY);
  } catch (e) {
    // ignore
  }
  if (saved === "green-up" || saved === "red-up") {
    colorMode = saved;
  }
  applyColorMode();
}

function applyColorMode(mode) {
  if (mode) colorMode = mode;
  if (colorMode === "red-up") {
    document.documentElement.setAttribute("data-color", "red-up");
  } else {
    document.documentElement.removeAttribute("data-color");
  }
  const btn = document.querySelector("#colorModeToggle");
  if (btn) btn.innerHTML = getColorModeLabelHtml();
}

// 涨跌颜色按钮文字（红/绿两字按实际颜色着色）
function getColorModeLabelHtml() {
  if (IS_EN) {
    const red = '<span class="cm-red">Red</span>';
    const green = '<span class="cm-green">Green</span>';
    return colorMode === "red-up" ? `${red} Up / ${green} Down` : `${green} Up / ${red} Down`;
  }
  const red = '<span class="cm-red">红</span>';
  const green = '<span class="cm-green">绿</span>';
  return colorMode === "red-up" ? `${red}涨${green}跌` : `${green}涨${red}跌`;
}

function switchLanguage(next) {
  IS_EN = next === "en";
  LOCALE = IS_EN ? "en-US" : "zh-CN";
  TEXT = IS_EN ? TEXT_EN : TEXT_ZH;
  try {
    localStorage.setItem(LANG_KEY, IS_EN ? "en" : "zh");
  } catch (e) {
    // ignore
  }
  refreshFormatters();
  applyI18n(document.body);
}
