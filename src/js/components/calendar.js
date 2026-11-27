/**
 * ============================================================
 * 共享日期选择器（calendar.js）
 * 全局单例日历浮层：日/月/年三级视图、位置自适应、
 * 外部点击/ESC 关闭，通过 bindDatePicker 绑定任意日期触发器。
 * ============================================================
 */
const datePickerMap = new Map();
let calendarOverlay = null;
let calendarTitleYear = null;
let calendarTitleMonth = null;
let calendarGrid = null;
let calendarNavButtons = [];
let activeDateMeta = null;
let calendarMonth = new Date();
let calendarView = "date";

function initCalendarShared() {
  if (calendarOverlay) return;
  calendarMonth.setDate(1);
  calendarOverlay = document.createElement("div");
  calendarOverlay.className = "date-panel";
  calendarOverlay.hidden = true;
  calendarOverlay.innerHTML = `
    <div class="calendar-header">
      <div class="calendar-nav">
        <button type="button" data-step="-12" aria-label="${TEXT.calendarPrevYear}">«</button>
        <button type="button" data-step="-1" aria-label="${TEXT.calendarPrevMonth}">‹</button>
      </div>
      <div class="calendar-title">
        <button type="button" class="calendar-title-year" aria-label="${TEXT.calendarYearLabel}">2024</button>
        <span class="calendar-title-separator">/</span>
        <button type="button" class="calendar-title-month" aria-label="${TEXT.calendarMonthLabel}">01</button>
      </div>
      <div class="calendar-nav">
        <button type="button" data-step="1" aria-label="${TEXT.calendarNextMonth}">›</button>
        <button type="button" data-step="12" aria-label="${TEXT.calendarNextYear}">»</button>
      </div>
    </div>
    <div class="calendar-weekdays"></div>
    <div class="calendar-grid"></div>
  `;
  calendarOverlay.setAttribute("role", "dialog");
  calendarOverlay.setAttribute("aria-label", TEXT.calendarLabel);
  calendarOverlay.setAttribute("aria-modal", "false");
  document.body.appendChild(calendarOverlay);
  calendarTitleYear = calendarOverlay.querySelector(".calendar-title-year");
  calendarTitleMonth = calendarOverlay.querySelector(".calendar-title-month");
  calendarGrid = calendarOverlay.querySelector(".calendar-grid");
  calendarNavButtons = Array.from(calendarOverlay.querySelectorAll(".calendar-nav button"));

  function handleOutsideClick(event) {
    if (!activeDateMeta) return;
    if (
      calendarOverlay.contains(event.target) ||
      activeDateMeta.picker.contains(event.target)
    ) {
      return;
    }
    closeCalendar();
  }
  function handleKeydown(event) {
    if (event.key === "Escape") {
      closeCalendar();
    }
  }

  calendarNavButtons.forEach((btn) => {
    const step = Number(btn.dataset.step || 0);
    btn.addEventListener("click", () => {
      if (calendarView === "year") {
        const yearDelta = Math.abs(step) === 12 ? step / 12 : step;
        calendarMonth.setFullYear(calendarMonth.getFullYear() + yearDelta);
      } else if (calendarView === "month") {
        if (Math.abs(step) === 12) {
          calendarMonth.setFullYear(calendarMonth.getFullYear() + step / 12);
        } else {
          calendarMonth.setMonth(calendarMonth.getMonth() + step);
        }
      } else {
        calendarMonth.setMonth(calendarMonth.getMonth() + step);
      }
      renderCalendar();
    });
  });
  if (calendarTitleYear) {
    calendarTitleYear.addEventListener("click", () => {
      calendarView = "year";
      renderCalendar();
    });
  }
  if (calendarTitleMonth) {
    calendarTitleMonth.addEventListener("click", () => {
      calendarView = "month";
      renderCalendar();
    });
  }
  window.addEventListener("scroll", () => {
    if (!calendarOverlay.hidden && activeDateMeta) positionCalendar(activeDateMeta);
  }, { capture: true, passive: true });
  window.addEventListener("resize", () => {
    if (!calendarOverlay.hidden && activeDateMeta) positionCalendar(activeDateMeta);
  });
  document.addEventListener("mousedown", handleOutsideClick, true);
  document.addEventListener("touchstart", handleOutsideClick, true);
  document.addEventListener("keydown", handleKeydown);
}

function updateDateDisplay(input) {
  const meta = datePickerMap.get(input);
  if (!meta) return;
  const value = input.value;
  if (value) {
    const dateObj = parseLocalYMD(value);
    meta.text.textContent = fmtDateLocal(dateObj);
    meta.picker.classList.add("has-value");
  } else {
    meta.text.textContent = meta.placeholder;
    meta.picker.classList.remove("has-value");
  }
  // 清除按钮仅在已选日期时显示
  if (meta.clear) meta.clear.hidden = !value;
}

function positionCalendar(meta) {
  if (!meta) return false;
  const { trigger } = meta;
  // 兼容页面缩放（html zoom）：getBoundingClientRect 返回视觉坐标，
  // 而 fixed 定位按布局坐标解释，需按缩放系数换算
  const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
  const rect = trigger.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth * zoom;
  const viewportHeight = window.innerHeight * zoom;
  const offset = 8;
  const panelWidth = calendarOverlay.offsetWidth || 260;
  const panelHeight = calendarOverlay.offsetHeight || 300;
  const spaceBelow = viewportHeight - rect.bottom;
  const spaceAbove = rect.top;
  let openAbove = spaceBelow < panelHeight + offset && spaceAbove > spaceBelow;

  let top;
  if (openAbove) {
    top = rect.top - panelHeight - offset;
    if (top < offset) {
      openAbove = false;
    }
  }
  if (!openAbove) {
    top = rect.bottom + offset;
    if (top + panelHeight > viewportHeight - offset && spaceAbove > spaceBelow) {
      openAbove = true;
      top = rect.top - panelHeight - offset;
    }
  }
  if (openAbove) {
    top = Math.max(top, offset);
  } else {
    top = Math.min(top, viewportHeight - panelHeight - offset);
  }

  let left = rect.left + rect.width / 2 - panelWidth / 2;
  const minLeft = 12;
  const maxLeft = viewportWidth - panelWidth - 12;
  left = Math.min(Math.max(left, minLeft), maxLeft);

  calendarOverlay.style.top = `${top / zoom}px`;
  calendarOverlay.style.left = `${left / zoom}px`;

  const arrowCenter = rect.left + rect.width / 2;
  const arrowLeft = Math.min(Math.max(arrowCenter - left - 7, 9), panelWidth - 9);
  calendarOverlay.style.setProperty("--arrow-left", `${arrowLeft / zoom}px`);
  calendarOverlay.classList.toggle("is-above", openAbove);
  calendarOverlay.classList.toggle("is-opening-above", openAbove);
  return openAbove;
}

function renderCalendar() {
  if (!activeDateMeta) return;
  const { input } = activeDateMeta;
  const selectedDate = input.value ? parseLocalYMD(input.value) : null;
  const titleYear = IS_EN
    ? `${calendarMonth.getFullYear()}`
    : `${calendarMonth.getFullYear()} 年`;
  const titleMonth = IS_EN
    ? `${String(calendarMonth.getMonth() + 1).padStart(2, "0")}`
    : `${String(calendarMonth.getMonth() + 1).padStart(2, "0")} 月`;
  const decadeStart = Math.floor(calendarMonth.getFullYear() / 10) * 10;
  if (calendarTitleYear) {
    calendarTitleYear.textContent = titleYear;
    calendarTitleYear.classList.toggle("is-active", calendarView === "year");
    calendarTitleYear.setAttribute("aria-pressed", calendarView === "year" ? "true" : "false");
  }
  if (calendarTitleMonth) {
    calendarTitleMonth.textContent =
      calendarView === "year"
        ? IS_EN
          ? `${decadeStart} - ${decadeStart + 9}`
          : `${decadeStart} 年 - ${decadeStart + 9} 年`
        : titleMonth;
    calendarTitleMonth.classList.toggle("is-active", calendarView === "month");
    calendarTitleMonth.disabled = calendarView === "year";
    calendarTitleMonth.setAttribute(
      "aria-pressed",
      calendarView === "month" ? "true" : "false"
    );
  }
  calendarGrid.className = "calendar-grid";
  calendarOverlay.classList.toggle("is-date-view", calendarView === "date");
  calendarOverlay.classList.toggle("is-month-view", calendarView === "month");
  calendarOverlay.classList.toggle("is-year-view", calendarView === "year");
  calendarGrid.innerHTML = "";
  const weekdaysEl = calendarOverlay.querySelector(".calendar-weekdays");
  if (weekdaysEl) {
    weekdaysEl.innerHTML = TEXT.calendarWeekdays
      .map((d) => `<span>${d}</span>`)
      .join("");
  }
  if (calendarView === "date") {
    const start = new Date(calendarMonth);
    const firstDay = start.getDay();
    start.setDate(1 - firstDay);
    for (let i = 0; i < 42; i += 1) {
      const cellDate = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + i
      );
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "calendar-cell";
      if (cellDate.getMonth() !== calendarMonth.getMonth()) {
        cell.classList.add("is-muted");
      }
      const today = new Date();
      if (
        cellDate.getFullYear() === today.getFullYear() &&
        cellDate.getMonth() === today.getMonth() &&
        cellDate.getDate() === today.getDate()
      ) {
        cell.classList.add("is-today");
      }
      if (
        selectedDate &&
        cellDate.getFullYear() === selectedDate.getFullYear() &&
        cellDate.getMonth() === selectedDate.getMonth() &&
        cellDate.getDate() === selectedDate.getDate()
      ) {
        cell.classList.add("is-selected");
      }
      cell.textContent = String(cellDate.getDate());
      cell.addEventListener("click", () => selectDate(cellDate));
      calendarGrid.appendChild(cell);
    }
    return;
  }
  if (calendarView === "month") {
    calendarGrid.classList.add("is-month-grid");
    for (let i = 0; i < 12; i += 1) {
      const cellDate = new Date(calendarMonth.getFullYear(), i, 1);
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "calendar-cell";
      cell.textContent = `${i + 1}`.padStart(2, "0");
      if (
        selectedDate &&
        selectedDate.getFullYear() === cellDate.getFullYear() &&
        selectedDate.getMonth() === cellDate.getMonth()
      ) {
        cell.classList.add("is-selected");
      }
      cell.addEventListener("click", () => {
        calendarMonth.setMonth(i);
        calendarView = "date";
        renderCalendar();
      });
      calendarGrid.appendChild(cell);
    }
    return;
  }
  calendarGrid.classList.add("is-year-grid");
  const startYear = Math.floor(calendarMonth.getFullYear() / 10) * 10;
  for (let i = -1; i <= 10; i += 1) {
    const year = startYear + i;
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "calendar-cell";
    cell.textContent = String(year);
    if (i === -1 || i === 10) {
      cell.classList.add("is-muted");
    }
    if (selectedDate && selectedDate.getFullYear() === year) {
      cell.classList.add("is-selected");
    }
    cell.addEventListener("click", () => {
      calendarMonth.setFullYear(year);
      calendarView = "month";
      renderCalendar();
    });
    calendarGrid.appendChild(cell);
  }
}

function closeCalendar() {
  if (!activeDateMeta) return;
  calendarOverlay.classList.remove("is-open");
  calendarOverlay.classList.remove("is-opening-above");
  calendarOverlay.hidden = true;
  activeDateMeta.trigger.setAttribute("aria-expanded", "false");
  calendarOverlay.classList.remove("is-above");
  calendarOverlay.style.removeProperty("--arrow-left");
  activeDateMeta = null;
}

function openCalendar(input) {
  if (activeDateMeta) {
    closeCalendar();
  }
  const meta = datePickerMap.get(input);
  if (!meta) return;
  activeDateMeta = meta;
  const baseDate = input.value ? parseLocalYMD(input.value) : new Date();
  calendarMonth = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
  calendarView = "date";
  renderCalendar();
  calendarOverlay.hidden = false;
  calendarOverlay.classList.remove("is-open");
  calendarOverlay.classList.remove("is-opening-above");
  calendarOverlay.classList.remove("is-above");
  meta.trigger.setAttribute("aria-expanded", "true");
  positionCalendar(meta);
  requestAnimationFrame(() => {
    positionCalendar(meta);
    calendarOverlay.classList.add("is-open");
  });
}

function selectDate(dateObj) {
  if (!activeDateMeta) return;
  const iso = fmtDateLocal(dateObj);
  const { input, trigger } = activeDateMeta;
  input.value = iso;
  updateDateDisplay(input);
  const changeEvent = new Event("change", { bubbles: true });
  input.dispatchEvent(changeEvent);
  trigger.focus();
  closeCalendar();
}

function bindDatePicker(picker) {
  const input = picker.querySelector('input[type="date"]');
  const trigger = picker.querySelector(".date-trigger");
  const text = picker.querySelector(".date-text");
  if (!input || !trigger || !text) return;
  const placeholder = picker.dataset.placeholder || TEXT.datePlaceholder;
  text.textContent = placeholder;
  // 清除日期按钮：已选日期后显示，点击清除（如截止日期取消后恢复"期末保留持仓"）
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "date-clear";
  clear.textContent = "×";
  clear.title = IS_EN ? "Clear date" : "清除日期";
  clear.hidden = true;
  picker.appendChild(clear);
  const meta = { picker, trigger, text, placeholder, input, clear };
  datePickerMap.set(input, meta);
  updateDateDisplay(input);
  trigger.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    openCalendar(input);
    trigger.focus();
  });
  clear.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    input.value = "";
    updateDateDisplay(input);
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  input.addEventListener("change", () => updateDateDisplay(input));
}
