/**
 * ============================================================
 * 定投明细表格（dca-table.js）
 * dcaSetupTable(panel)：定义表格列配置与 renderTable（排序、
 * 展开/收起），绑定表头排序与展开按钮事件。
 * ============================================================
 */
function dcaSetupTable(panel) {
  const { pState, els } = panel;

  // ====== 表格列 ======
  const tableColumns = [
    {
      key: "index",
      label: TEXT.tableIndex,
      align: "center",
      sortable: false,
      className: "cell-index",
      render: (_entry, rowIndex) => rowIndex + 1,
    },
    {
      key: "date",
      label: TEXT.tableDate,
      align: "left",
      value: (entry) => entry.date.getTime(),
      render: (entry) => fmtDateLocal(entry.date),
    },
    {
      key: "amount",
      label: TEXT.tableAmount,
      align: "right",
      value: (entry) => entry.amount,
      render: (entry) => numberFmt2.format(entry.amount),
    },
    {
      key: "cumulativeInvested",
      label: TEXT.tableInvested,
      align: "right",
      value: (entry) => entry.cumulativeInvested,
      render: (entry) => numberFmt2.format(entry.cumulativeInvested),
    },
    {
      key: "price",
      label: TEXT.tablePrice,
      align: "right",
      value: (entry) => entry.price,
      render: (entry) => numberFmt2.format(entry.price),
    },
    {
      key: "unitsBought",
      label: TEXT.tableUnitsBought,
      align: "right",
      value: (entry) => entry.unitsBought,
      render: (entry) => numberFmt2.format(entry.unitsBought),
    },
    {
      key: "cumulativeUnits",
      label: TEXT.tableUnits,
      align: "right",
      value: (entry) => entry.cumulativeUnits,
      render: (entry) => numberFmt2.format(entry.cumulativeUnits),
    },
    {
      key: "positionValue",
      label: TEXT.tablePositionValue,
      align: "right",
      value: (entry) => entry.positionValue,
      render: (entry) => numberFmt2.format(entry.positionValue),
    },
    {
      key: "roi",
      label: TEXT.tableRoi,
      align: "right",
      value: (entry) => entry.roi,
      render: (entry) => formatPercent(entry.roi),
    },
  ];
  const tableColumnMap = Object.fromEntries(tableColumns.map((c) => [c.key, c]));

  function renderTable() {
    if (!els.tableContainer) return;
    if (!pState.tableEntries.length) {
      els.tableContainer.innerHTML = `<div class="empty muted">${TEXT.tableEmpty}</div>`;
      els.tableContainer.classList.remove("collapsed");
      if (els.tableToggle) {
        els.tableToggle.hidden = true;
        els.tableToggle.textContent = TEXT.tableExpandAll;
        els.tableToggle.setAttribute("aria-expanded", "false");
      }
      return;
    }

    const sortColumn = tableColumnMap[pState.tableSortKey];
    const sorted = pState.tableEntries.slice();
    if (sortColumn && sortColumn.sortable !== false && typeof sortColumn.value === "function") {
      sorted.sort((a, b) => {
        const va = sortColumn.value(a);
        const vb = sortColumn.value(b);
        if (va === vb) return 0;
        return (va > vb ? 1 : -1) * pState.tableSortDir;
      });
    }

    const rows = sorted
      .map((entry, idx) => {
        const rowClass = !pState.tableExpanded && idx >= 10 ? ' class="is-extra"' : "";
        const cells = tableColumns
          .map((col) => {
            const value = col.render ? col.render(entry, idx) : entry[col.key] ?? "";
            const align = col.align || "left";
            const extraClass = col.className ? ` ${col.className}` : "";
            return `<td class="align-${align}${extraClass}">${value}</td>`;
          })
          .join("");
        return `<tr${rowClass}>${cells}</tr>`;
      })
      .join("");

    const header = tableColumns
      .map((col) => {
        const isActive = pState.tableSortKey === col.key;
        const indicator = isActive ? (pState.tableSortDir === 1 ? "↑" : "↓") : "";
        const align = col.align || "left";
        const extraClass = col.className ? ` ${col.className}` : "";
        if (col.sortable === false || typeof col.value !== "function") {
          return `<th class="align-${align}${extraClass}">
  <span class="header-label">${col.label}</span>
</th>`;
        }
        return `<th class="align-${align}${extraClass}">
  <button class="sort-btn${isActive ? " is-active" : ""}" type="button" data-key="${col.key}">
    <span class="label">${col.label}</span>
    <span class="sort-indicator">${indicator}</span>
  </button>
</th>`;
      })
      .join("");

    els.tableContainer.innerHTML = `<div class="table-scroll">
  <table class="dca-table">
    <thead>
      <tr>
        ${header}
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>
</div>`;

    const hasExtra = sorted.length > 10;
    els.tableContainer.classList.toggle("collapsed", hasExtra && !pState.tableExpanded);

    if (els.tableToggle) {
      els.tableToggle.hidden = !hasExtra;
      els.tableToggle.textContent = pState.tableExpanded
        ? TEXT.tableCollapse
        : TEXT.tableExpandAllWithCount(pState.tableEntries.length);
      els.tableToggle.setAttribute("aria-expanded", String(pState.tableExpanded));
    }
  }

  if (els.tableToggle) {
    els.tableToggle.addEventListener("click", () => {
      pState.tableExpanded = !pState.tableExpanded;
      renderTable();
    });
  }
  if (els.tableContainer) {
    els.tableContainer.addEventListener("click", (event) => {
      const btn = event.target.closest(".sort-btn");
      if (!btn) return;
      const key = btn.dataset.key;
      if (!key || !tableColumnMap[key]) return;
      const targetColumn = tableColumnMap[key];
      if (targetColumn.sortable === false || typeof targetColumn.value !== "function") return;
      if (pState.tableSortKey === key) {
        pState.tableSortDir = pState.tableSortDir === 1 ? -1 : 1;
      } else {
        pState.tableSortKey = key;
        pState.tableSortDir = 1;
      }
      renderTable();
    });
  }

  panel.tableColumns = tableColumns;
  panel.renderTable = renderTable;
}
