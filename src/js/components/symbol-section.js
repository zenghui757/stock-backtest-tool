/**
 * ============================================================
 * 标的选择模块（symbol-section.js，定投与马丁格尔面板共用）
 * createSymbolSection(scope, prefix, ctx)：
 * - 资产/区间页签、数据源选择、快捷 chips、联想搜索
 * - 指标（1/3/5年年化）、实时报价
 * ctx = { pState, loadSeries(options), setStatus(message) }
 * 返回 { updateMetrics, getSymbol, setSymbolDisplay, ensureSymbolValue,
 *        renderSourceOptions, bindSymbolChips, loadQuoteInfo,
 *        clearSuggestions, finalize(asset, autoRun) }
 * ============================================================
 */
function createSymbolSection(scope, prefix, ctx) {
  const { pState } = ctx;
  const $ = (q) => scope.querySelector(q.replace(/^#/, `#${prefix}`));
  const $$ = (q) => Array.from(scope.querySelectorAll(q));

  const symbolInput = $(`#symbolInput`);
  const symbolOptions = $(`#symbolOptions`);
  const suggestPanel = $(`#fundSuggest`);
  const symbolChips = scope.querySelector(".symbol-row .chips");
  const assetTabButtons = $$(".asset-tab");
  const rangeTabButtons = $$(".range-tab");
  const metricsContainer = $(`#metrics`);
  const sourceSelect = $(`#sourceSelect`);
  const metricBlocks = metricsContainer
    ? Array.from(metricsContainer.querySelectorAll(".metric"))
    : [];

  // ====== 指标（1/3/5 年年化） ======
  function updateMetrics(series) {
    if (!metricBlocks.length) return;
    metricBlocks.forEach((block) => {
      const valueEl = block.querySelector(".metric-value");
      if (!valueEl) return;
      valueEl.classList.remove("positive", "negative");
      const years = Number(block.dataset.window);
      const result = annualizedReturn(series, years);
      if (result === null) {
        valueEl.textContent = "—";
        return;
      }
      valueEl.textContent = formatPercent(result);
      if (result > 0) valueEl.classList.add("positive");
      if (result < 0) valueEl.classList.add("negative");
    });
  }

  // ====== 标的交互 ======
  function getSymbol() {
    const raw = (symbolInput?.value || "").trim();
    if (!raw) return "";
    const first = raw.split(/\s+/)[0].toUpperCase();
    const codeMatch = first.match(/^(\d{6})$/);
    if (codeMatch) return codeMatch[1];
    return first;
  }

  function setSymbolDisplay(code, name) {
    if (!symbolInput) return;
    const trimmed = (code || "").trim();
    if (!trimmed) return;
    if (name) {
      symbolInput.value = `${trimmed} ${name}`;
    } else {
      symbolInput.value = trimmed;
    }
  }

  function renderSymbolOptions(list) {
    if (!symbolOptions) return;
    symbolOptions.innerHTML = (list || [])
      .map((value) => `<option value="${value}"></option>`)
      .join("");
  }

  function renderSymbolChips(list) {
    if (!symbolChips) return;
    const html = (list || [])
      .map((item) => {
        const label = item.t || item.text || item.code || "";
        const queryAttr = item.q ? ` data-query="${item.q}"` : "";
        const codeAttr = item.c ? ` data-code="${item.c}"` : "";
        return `<button class="chip sym" type="button"${queryAttr}${codeAttr}>${label}</button>`;
      })
      .join("");
    symbolChips.innerHTML = html;
  }

  function renderFundSuggestions(list) {
    if (!suggestPanel) return;
    syncSuggestWidth();
    if (!Array.isArray(list) || !list.length) {
      suggestPanel.hidden = true;
      suggestPanel.innerHTML = "";
      return;
    }
    const html = list
      .map((item) => {
        const name = item.name || "";
        const code = item.code || "";
        const type = item.fundType || "";
        const suffixAttr = item.suffix ? ` data-suffix="${item.suffix}"` : "";
        const prefixAttr = item.prefix ? ` data-prefix="${item.prefix}"` : "";
        return `<button type="button" class="suggestion-item" data-code="${code}" data-name="${name}"${suffixAttr}${prefixAttr}>
          <span class="suggestion-name">${name}</span>
          <span class="suggestion-meta">
            <span>${code}</span>
            ${type ? `<span>${type}</span>` : ""}
          </span>
        </button>`;
      })
      .join("");
    suggestPanel.innerHTML = html;
    suggestPanel.hidden = false;
  }

  function syncSuggestWidth() {
    if (!suggestPanel || !symbolInput) return;
    const rect = symbolInput.getBoundingClientRect();
    suggestPanel.style.width = `${rect.width}px`;
    suggestPanel.style.maxWidth = `${rect.width}px`;
  }

  function showSuggestionsForKeyword(keyword) {
    if (!symbolInput || !suggestPanel) return;
    const kw = (keyword || "").trim();
    if (kw.length < 2) {
      renderFundSuggestions([]);
      return;
    }
    syncSuggestWidth();
    const promise =
      pState.currentAsset === "fund"
        ? searchFund(kw)
        : pState.currentAsset === "cn"
        ? searchCnStocks(kw)
        : pState.currentAsset === "crypto"
        ? searchCrypto(kw)
        : searchUsStocks(kw);
    promise.then((list) => renderFundSuggestions(list)).catch(() => renderFundSuggestions([]));
  }

  function pickSuggestion(el) {
    if (!el || !symbolInput) return;
    const code = el.dataset.code;
    const name = el.dataset.name;
    if (!code) return;
    const suffix = el.dataset.suffix;
    if (suffix) usSuffixCache.set(code, suffix);
    const prefix = el.dataset.prefix;
    if (prefix) cnPrefixCache.set(code, prefix);
    setSymbolDisplay(code, name);
    renderFundSuggestions([]);
    ctx.loadSeries();
  }

  function bindSymbolChips() {
    scope.querySelectorAll(".chip.sym").forEach((b) => {
      b.addEventListener("click", () => {
        if (!symbolInput) return;
        const query = (b.dataset.query || "").trim();
        const code = (b.dataset.code || b.textContent || "").trim();
        if (query) {
          symbolInput.value = query;
          renderFundSuggestions([]);
          showSuggestionsForKeyword(query);
          symbolInput.focus();
          return;
        }
        if (code) {
          setSymbolDisplay(code);
          renderFundSuggestions([]);
          ctx.loadSeries();
        }
      });
    });
  }

  function setAssetTabActive(nextAsset) {
    assetTabButtons.forEach((btn) => {
      const isActive = btn.dataset.asset === nextAsset;
      btn.classList.toggle("is-active", isActive);
    });
  }

  function setRangeTabActive(nextRange) {
    rangeTabButtons.forEach((btn) => {
      const isActive = btn.dataset.range === nextRange;
      btn.classList.toggle("is-active", isActive);
    });
  }

  function renderSourceOptions(asset) {
    if (!sourceSelect) return;
    const sources = SOURCE_CONFIG[asset] || [];
    sourceSelect.innerHTML = sources
      .map((s) => `<option value="${s.id}">${s.label[IS_EN ? "en" : "zh"]}</option>`)
      .join("");
    const pref = readSourcePref(asset);
    const valid = sources.some((s) => s.id === pref);
    pState.source = valid ? pref : SOURCE_DEFAULT[asset] || (sources[0] && sources[0].id) || "";
    sourceSelect.value = pState.source;
    sourceSelect.disabled = sources.length <= 1;
  }

  function applyAssetMode(nextAsset, options = {}) {
    if (!symbolInput) return;
    pState.currentAsset = nextAsset;
    const cfg = ASSET_CONFIG[nextAsset] || ASSET_CONFIG.us;
    applyCurrencyCode(cfg.currency, pState.currency);
    symbolInput.placeholder = getAssetPlaceholder(nextAsset);
    renderSymbolOptions(cfg.symbols);
    renderSymbolChips(cfg.chips);
    bindSymbolChips();
    setAssetTabActive(nextAsset);
    renderSourceOptions(nextAsset);
    const nextSymbol = cfg.defaultSymbol;
    symbolInput.value = nextSymbol;
    renderFundSuggestions([]);
    if (options.runLoad !== false) {
      ctx.loadSeries();
    }
  }

  function ensureSymbolValue(sym) {
    if (symbolInput) {
      const current = (symbolInput.value || "").trim();
      if (current.startsWith(sym + " ") && current.length > sym.length + 1) {
        return;
      }
      symbolInput.value = sym;
    }
  }

  // ====== 行情拉取 ======
  async function loadQuoteInfo(sym, asset) {
    if (asset === "us") {
      try {
        const q = await fetchUsQuote(sym);
        return { name: q.name, price: q.price, timestamp: q.datetime };
      } catch (e) {
        return null;
      }
    }
    if (asset === "cn") {
      try {
        const q = await fetchCnQuote(sym);
        cnNameCache.set(q.sym, q.name);
        return { name: q.name, price: q.price, timestamp: q.datetime };
      } catch (e) {
        return null;
      }
    }
    if (asset === "crypto") {
      try {
        const q = await fetchCryptoQuote(sym);
        return { name: q.name, price: q.price, timestamp: "" };
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  // ====== 事件绑定 ======
  if (sourceSelect) {
    sourceSelect.addEventListener("change", () => {
      pState.source = sourceSelect.value || SOURCE_DEFAULT[pState.currentAsset];
      saveSourcePref(pState.currentAsset, pState.source);
      ctx.loadSeries();
    });
  }

  assetTabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextAsset = btn.dataset.asset || "us";
      if (nextAsset !== pState.currentAsset) {
        applyAssetMode(nextAsset);
      }
    });
  });

  rangeTabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!btn.dataset.range) return;
      const key = btn.dataset.range || "5y";
      if (key !== pState.currentRangeKey) {
        pState.currentRangeKey = key;
        setRangeTabActive(key);
        ctx.loadSeries();
      }
    });
  });

  if (symbolInput) {
    symbolInput.addEventListener("change", () => ctx.loadSeries());
    symbolInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (suggestPanel && !suggestPanel.hidden) {
          const first = suggestPanel.querySelector(".suggestion-item");
          if (first) {
            pickSuggestion(first);
            return;
          }
        }
        ctx.loadSeries();
      }
    });
  }

  if (symbolInput && suggestPanel) {
    const suggestPanelHost =
      (symbolInput && symbolInput.closest(".symbol-row")) || suggestPanel.parentElement || null;
    if (suggestPanelHost) {
      if (!suggestPanelHost.contains(suggestPanel)) {
        suggestPanelHost.appendChild(suggestPanel);
      }
      suggestPanelHost.style.position = "relative";
    }
    const triggerSuggest = debounce(() => {
      const kw = symbolInput.value || "";
      showSuggestionsForKeyword(kw);
    }, 200);

    symbolInput.addEventListener("input", () => triggerSuggest());

    suggestPanel.addEventListener("click", (event) => {
      const target = event.target.closest(".suggestion-item");
      if (!target) return;
      pickSuggestion(target);
    });
    suggestPanel.addEventListener("mousedown", (event) => {
      const target = event.target.closest(".suggestion-item");
      if (!target) return;
      event.preventDefault();
      pickSuggestion(target);
    });

    scope.addEventListener("click", (event) => {
      if (
        suggestPanel.hidden ||
        suggestPanel.contains(event.target) ||
        symbolInput.contains(event.target)
      ) {
        return;
      }
      renderFundSuggestions([]);
    });

    window.addEventListener("resize", () => syncSuggestWidth());
    syncSuggestWidth();
  }

  return {
    updateMetrics,
    getSymbol,
    setSymbolDisplay,
    ensureSymbolValue,
    renderSourceOptions,
    bindSymbolChips,
    loadQuoteInfo,
    clearSuggestions: () => renderFundSuggestions([]),
    finalize(asset, autoRun) {
      if (!symbolInput) {
        if (ctx.setStatus) ctx.setStatus(TEXT.statusMissingInput);
        return;
      }
      if (assetTabButtons.length) {
        applyAssetMode(asset, { runLoad: false });
      }
      symbolInput.value = (ASSET_CONFIG[asset] || ASSET_CONFIG.us).defaultSymbol;
      ctx.loadSeries({ autoRun });
    },
  };
}
