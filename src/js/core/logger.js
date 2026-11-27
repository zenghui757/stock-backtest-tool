/**
 * ============================================================
 * 操作日志（logger.js）
 * 页面底部固定日志栏：每次操作（加载数据 / 回测 / 起点模拟 /
 * 界面切换 / 错误）都会追加一条记录。
 * API:
 *   logOp(category, message, type)   type: info|success|error
 *   logInfo / logSuccess / logError  快捷方式
 * ============================================================
 */
(function () {
  "use strict";
  var MAX = 300;
  var wrap = null;
  var list = null;

  function ts() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, "0"); };
    return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  }
  function isEn() {
    return typeof IS_EN !== "undefined" && !!IS_EN;
  }
  // 日志分类中英对照（消息正文在调用处已按 IS_EN 处理）
  var CATEGORY_EN = {
    "数据": "Data",
    "定投回测": "DCA Backtest",
    "网格回测": "Grid Backtest",
    "马丁回测": "Martingale",
    "起点模拟": "Start Sim",
    "界面": "UI",
    "错误": "Error",
  };
  function catLabel(category) {
    if (!isEn()) return category;
    return CATEGORY_EN[category] || category;
  }

  function ensure() {
    if (wrap) return;
    var en = isEn();
    wrap = document.createElement("div");
    wrap.id = "op-log";
    wrap.className = "op-log is-open";
    wrap.innerHTML =
      '<div class="op-log-head">' +
      '<span class="op-log-title">' + (en ? "📋 Operation Log" : "📋 操作日志") + "</span>" +
      '<span class="op-log-count"></span>' +
      '<span class="op-log-actions">' +
      '<button type="button" class="btn op-log-clear">' + (en ? "Clear" : "清空") + "</button>" +
      '<button type="button" class="btn op-log-toggle">' + (en ? "Collapse" : "收起") + "</button>" +
      "</span></div>" +
      '<div class="op-log-body"></div>';
    document.body.appendChild(wrap);
    list = wrap.querySelector(".op-log-body");
    wrap.querySelector(".op-log-toggle").addEventListener("click", function () {
      var open = wrap.classList.toggle("is-open");
      wrap.querySelector(".op-log-toggle").textContent = open ? (en ? "Collapse" : "收起") : (en ? "Expand" : "展开");
      document.body.classList.toggle("op-log-open", open);
    });
    wrap.querySelector(".op-log-clear").addEventListener("click", function () {
      list.innerHTML = "";
      updateCount();
    });
    document.body.classList.add("op-log-open");
  }

  function updateCount() {
    var c = wrap.querySelector(".op-log-count");
    if (c) c.textContent = list.children.length + (isEn() ? " entries" : " 条");
  }

  function logOp(category, message, type) {
    try {
      ensure();
      var item = document.createElement("div");
      item.className = "op-log-item op-log-" + (type || "info");
      var time = document.createElement("span");
      time.className = "op-log-time";
      time.textContent = ts();
      var cat = document.createElement("span");
      cat.className = "op-log-cat";
      cat.textContent = catLabel(category);
      var msg = document.createElement("span");
      msg.className = "op-log-msg";
      msg.textContent = String(message == null ? "" : message);
      item.appendChild(time);
      item.appendChild(cat);
      item.appendChild(msg);
      list.appendChild(item);
      while (list.children.length > MAX) list.removeChild(list.firstChild);
      // 新增日志自动滚动到最新一条
      list.scrollTop = list.scrollHeight;
      updateCount();
    } catch (e) {
      // 日志失败不影响业务
    }
  }

  window.logOp = logOp;
  window.logInfo = function (c, m) { logOp(c, m, "info"); };
  window.logSuccess = function (c, m) { logOp(c, m, "success"); };
  window.logError = function (c, m) { logOp(c, m, "error"); };
})();