/**
 * ============================================================
 * 全局 UI（app.js）
 * wire()：DOMContentLoaded 后执行一次。
 * - 共享日历初始化
 * - 头部控件：主题切换、语言切换、涨跌颜色切换、字体大小
 * - 页签切换（定投回测 / 马丁格尔 / 复利计算器）
 * - 对比模式管理：buildPanels 重建 2-4 栏面板，空白区域双向抓取拖动
 * - 滚动控制（↑/↓ 悬浮按钮）、窗口 resize 重绘
 * - 名词注释渲染（calc 页签）
 * ============================================================
 */
function wire() {
  initCalendarShared();

  const themeToggle = $("#themeToggle");
  const langSelect = $("#langSelect");
  const colorModeToggle = $("#colorModeToggle");
  const fontSizeSelect = $("#fontSizeSelect");
  const compareToggle = $("#compareToggle");
  const compareCols = $("#compareCols");
  const tabButtons = document.querySelectorAll("[data-tab-target]");
  const tabSelect = document.getElementById("tabSelect");
  const tabPanels = document.querySelectorAll(".tab-panel");
  const scrollControls = $(".scroll-controls");
  const scrollTopBtn = $("#scrollTopBtn");
  const scrollBottomBtn = $("#scrollBottomBtn");
  const calc = createCalcSection();
  const root = document.documentElement;
  let activeTabId = "panel-dca";

  // ====== 面板管理 ======
  const dcaContent = $("#dcaContent");
  const martingaleContent = $("#martingaleContent");
  const gridContent = $("#gridContent");
  const leverageContent = $("#leverageContent");
  let martingalePanel = null;
  let gridPanel = null;
  let leveragePanel = null;
  let panels = [];
  let compareMode = false;
  let compareDrag = null;

  function clearCompareDrag() {
    if (compareDrag) {
      document.removeEventListener("mousemove", compareDrag.onMove);
      document.removeEventListener("mouseup", compareDrag.onUp);
      compareDrag = null;
    }
  }

  function destroyPanels() {
    panels.forEach((p) => {
      try {
        p.destroy && p.destroy();
      } catch (e) {
        // ignore
      }
    });
    panels = [];
    clearCompareDrag();
  }

  function buildPanels() {
    if (!dcaContent) return;
    destroyPanels();
    dcaContent.innerHTML = "";
    const dcaPanelEl = document.getElementById("panel-dca");
    if (dcaPanelEl) dcaPanelEl.classList.toggle("compare-active", compareMode);
    if (compareMode) {
      const cols = Math.min(4, Math.max(2, Number(compareCols?.value) || 2));
      const grid = document.createElement("div");
      grid.className = `compare-grid cols-${cols}`;
      dcaContent.appendChild(grid);
      for (let i = 0; i < cols; i++) {
        const col = document.createElement("div");
        col.className = "compare-col";
        col.innerHTML = panelTemplateHtml(`c${i}-`);
        grid.appendChild(col);
        const panel = createDcaPanel(col, `c${i}-`);
        panels.push(panel);
      }
      // 按住空白区域双向抓取：水平拖动网格，垂直拖动页面
      clearCompareDrag();
      let drag = null;
      const onMove = (e) => {
        if (!drag) return;
        const dx = drag.startX - e.clientX;
        const dy = drag.startY - e.clientY;
        grid.scrollLeft = drag.startScroll + dx;
        window.scrollTo(0, drag.startPageY + dy);
      };
      const onUp = () => {
        if (!drag) return;
        drag = null;
        grid.classList.remove("dragging");
      };
      grid.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        if (
          e.target.closest(
            "button, input, select, textarea, a, canvas, .switch-field, .chip, .legend-item, .date-trigger, .suggestion-item"
          )
        ) {
          return;
        }
        drag = {
          startX: e.clientX,
          startY: e.clientY,
          startScroll: grid.scrollLeft,
          startPageY: window.scrollY,
        };
        grid.classList.add("dragging");
        e.preventDefault();
      });
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
      compareDrag = { onMove, onUp };
    } else {
      dcaContent.innerHTML = panelTemplateHtml("");
      const panel = createDcaPanel(dcaContent, "");
      panels.push(panel);
    }
    applyI18n(document.body);
    requestAnimationFrame(() => {
      panels.forEach((p) => p.refreshCharts());
      if (compareMode) {
        const grid = dcaContent.querySelector(".compare-grid");
        if (grid) grid.scrollLeft = 0;
      }
    });
  }

  if (compareToggle) {
    compareToggle.addEventListener("change", () => {
      compareMode = compareToggle.checked;
      if (compareCols) compareCols.hidden = !compareMode;
      buildPanels();
    });
  }
  if (compareCols) {
    compareCols.addEventListener("change", () => {
      if (compareMode) buildPanels();
    });
  }

  // ====== 主题 ======
  function applyTheme(theme) {
    const isDay = theme === "day";
    if (isDay) {
      root.setAttribute("data-theme", "day");
    } else {
      root.removeAttribute("data-theme");
    }
    if (themeToggle) {
      const iconEl = themeToggle.querySelector(".theme-icon");
      const textEl = themeToggle.querySelector(".visually-hidden");
      if (iconEl) iconEl.textContent = isDay ? "☀" : "☾";
      if (textEl) textEl.textContent = isDay ? TEXT.themeToNight : TEXT.themeToDay;
      themeToggle.classList.toggle("is-day", isDay);
      themeToggle.setAttribute("aria-pressed", String(isDay));
    }
  }
  function readSavedTheme() {
    try {
      return localStorage.getItem(THEME_KEY);
    } catch {
      return null;
    }
  }
  function saveTheme(theme) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }
  function initTheme() {
    const saved = readSavedTheme();
    if (saved === "day" || saved === "night") {
      applyTheme(saved);
      return;
    }
    const prefersLight =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    applyTheme(prefersLight ? "day" : "night");
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const now = root.getAttribute("data-theme") === "day" ? "day" : "night";
      const next = now === "day" ? "night" : "day";
      applyTheme(next);
      saveTheme(next);
      if (typeof logInfo === "function") logInfo("界面", (IS_EN ? "Theme: " : "主题：") + (next === "day" ? (IS_EN ? "Day" : "日间") : (IS_EN ? "Night" : "夜间")));
      panels.forEach((p) => p.onThemeOrColorChange());
      if (martingalePanel) martingalePanel.onThemeOrColorChange();
      if (gridPanel) gridPanel.onThemeOrColorChange();
      if (leveragePanel) leveragePanel.onThemeOrColorChange();
      calc.draw();
    });
  }

  if (langSelect) {
    langSelect.addEventListener("change", () => {
      switchLanguage(langSelect.value);
      if (typeof logInfo === "function") logInfo("界面", (IS_EN ? "Language: " : "语言：") + (langSelect.value === "en" ? "English" : "中文"));
      applyTheme(root.getAttribute("data-theme") === "day" ? "day" : "night");
      panels.forEach((p) => p.onLangChange());
      if (martingalePanel) martingalePanel.onLangChange();
      if (gridPanel) gridPanel.onLangChange();
      if (leveragePanel) leveragePanel.onLangChange();
      renderGlossary(document.getElementById("calcGlossary"), "calc");
      calc.draw();
    });
  }

  // ====== 字体大小控制（页面缩放，布局等比缩放） ======
  const FONT_KEY = "dca-font-size";
  function applyFontSize(pct) {
    const v = Math.min(150, Math.max(75, Number(pct) || 100));
    document.documentElement.style.zoom = v / 100;
    try {
      localStorage.setItem(FONT_KEY, String(v));
    } catch (e) {
      // ignore
    }
    return v;
  }
  if (fontSizeSelect) {
    let saved = 100;
    try {
      saved = Number(localStorage.getItem(FONT_KEY)) || 100;
    } catch (e) {
      // ignore
    }
    saved = Math.min(150, Math.max(75, saved));
    fontSizeSelect.value = String(saved);
    applyFontSize(saved);
    fontSizeSelect.addEventListener("change", () => {
      applyFontSize(fontSizeSelect.value);
      panels.forEach((p) => p.refreshCharts());
      if (martingalePanel) martingalePanel.refreshCharts();
      if (gridPanel) gridPanel.refreshCharts();
      if (leveragePanel) leveragePanel.refreshCharts();
      calc.draw();
    });
  }

  if (colorModeToggle) {
    colorModeToggle.addEventListener("click", () => {
      const next = colorMode === "red-up" ? "green-up" : "red-up";
      applyColorMode(next);
      try {
        localStorage.setItem(COLOR_KEY, next);
      } catch (e) {
        // ignore
      }
      panels.forEach((p) => p.onThemeOrColorChange());
      if (martingalePanel) martingalePanel.onThemeOrColorChange();
      if (gridPanel) gridPanel.onThemeOrColorChange();
      if (leveragePanel) leveragePanel.onThemeOrColorChange();
    });
  }

  // ====== 标签页 ======
  function setActiveTab(tabId) {
    if (!tabId || !tabPanels.length) {
      if (scrollControls) scrollControls.hidden = true;
      return;
    }
    const targetPanel = Array.from(tabPanels).find((panel) => panel.id === tabId);
    if (!targetPanel) {
      if (scrollControls) scrollControls.hidden = true;
      return;
    }
    activeTabId = tabId;
    tabButtons.forEach((btn) => {
      const isActive = btn.dataset.tabTarget === tabId;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
    if (tabSelect) tabSelect.value = tabId;
    tabPanels.forEach((panel) => {
      const isActive = panel.id === tabId;
      panel.classList.toggle("is-active", isActive);
      panel.toggleAttribute("hidden", !isActive);
    });
    if (tabId === "panel-calc") {
      calc.draw();
    } else if (tabId === "panel-dca") {
      panels.forEach((p) => p.refreshCharts());
    } else if (tabId === "panel-martingale") {
      if (martingalePanel) martingalePanel.refreshCharts();
    } else if (tabId === "panel-grid") {
      if (gridPanel) gridPanel.refreshCharts();
    } else if (tabId === "panel-leverage") {
      if (leveragePanel) leveragePanel.refreshCharts();
    }
    if (scrollControls) {
      if (tabId === "panel-dca") {
        scrollControls.hidden = false;
        toggleScrollControls();
      } else {
        scrollControls.hidden = true;
      }
    }
  }
  if (tabSelect) {
    tabSelect.addEventListener("change", () => {
      const target = tabSelect.value;
      if (target && target !== activeTabId) {
        setActiveTab(target);
        // 移动端：切换功能后回到顶部（页头下拉为吸顶导航，不受影响）
        if (window.matchMedia("(max-width: 767px)").matches) {
          window.scrollTo({ top: 0, behavior: "auto" });
        }
      }
    });
  }

  // ====== 滚动控制 ======
  function toggleScrollControls() {
    if (!scrollControls || scrollControls.hidden) return;
    const shouldShow = window.scrollY > 200;
    scrollControls.classList.toggle("hidden", !shouldShow);
  }
  toggleScrollControls();
  window.addEventListener("scroll", toggleScrollControls, { passive: true });
  function smoothScrollTo(targetY) {
    window.scrollTo({ top: targetY, behavior: "smooth" });
  }
  if (scrollTopBtn) {
    scrollTopBtn.addEventListener("click", () => smoothScrollTo(0));
  }
  if (scrollBottomBtn) {
    scrollBottomBtn.addEventListener("click", () => {
      const bottom = document.documentElement.scrollHeight - window.innerHeight;
      smoothScrollTo(bottom);
    });
  }

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      panels.forEach((p) => p.refreshCharts());
      if (martingalePanel) martingalePanel.refreshCharts();
      if (gridPanel) gridPanel.refreshCharts();
      if (leveragePanel) leveragePanel.refreshCharts();
      calc.draw();
    }, 150);
  });

  initTheme();
  setActiveTab(activeTabId);
  calc.recompute();
  renderGlossary(document.getElementById("calcGlossary"), "calc");
  buildPanels();
  if (martingaleContent) {
    martingaleContent.innerHTML = martingaleTemplateHtml("mg-");
    martingalePanel = createMartingalePanel(martingaleContent, "mg-");
  }
  if (gridContent) {
    gridContent.innerHTML = gridTemplateHtml("g-");
    gridPanel = createGridPanel(gridContent, "g-");
  }
  if (leverageContent) {
    leverageContent.innerHTML = leverageTemplateHtml("lv-");
    leveragePanel = createLeveragePanel(leverageContent, "lv-");
  }
}
