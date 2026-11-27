/**
 * ============================================================
 * publish.js — 生成「可分享 / 可发布」版本
 * ------------------------------------------------------------
 * 作用：拷贝整个项目到同级目录「…最终版-dist/」，发布该目录即可。
 *       自动剔除本地私密文件 src/js/core/private-apis.local.js（含私有端点），
 *       绝不外泄。
 *       注意：src/js/core/private-apis.js 是公开的空模板，会随产物保留 ——
 *       index.html 引用它，保留才不会 404。
 *
 * 用法（在项目根目录执行，无需任何依赖）：
 *   node publish.js
 * ============================================================
 */
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
// 输出到根目录的【同级目录】（桌面上的「…最终版-dist」），避免拷贝进自身子目录报错，
// 且发布产物不混入源码仓库。
const OUT = path.join(ROOT, "..", path.basename(ROOT) + "-dist");

// 发布时剔除的对象（目录名 / 文件名 / 后缀）
const EXCLUDE_NAMES = new Set([".git", "node_modules", "dist-publish", ".workbuddy", "tmp", "temp"]);
const EXCLUDE_FILES = new Set(["private-apis.local.js"]); // 私有端点：发布时剔除
const EXCLUDE_EXT = new Set([".log"]);

function shouldExclude(src) {
  const base = path.basename(src);
  if (EXCLUDE_NAMES.has(base)) return true;
  if (EXCLUDE_FILES.has(base)) return true;
  if (EXCLUDE_EXT.has(path.extname(src))) return true;
  return false;
}

try {
  if (fs.existsSync(OUT)) fs.rmSync(OUT, { recursive: true, force: true });
  fs.cpSync(ROOT, OUT, { recursive: true, filter: (src) => !shouldExclude(src) });
  console.log("✅ 已生成可发布版本：" + OUT);
  console.log("   已剔除私有文件：src/js/core/private-apis.local.js（你的私有端点不会外泄）");
  console.log("   公开模板 src/js/core/private-apis.js 保留在产物中，页面不会因此 404。");
  console.log("   下一步：部署该「…最终版-dist」目录（而非源码根目录）即完成安全发布。");
} catch (e) {
  console.error("❌ 生成发布版本失败：", e && e.message ? e.message : e);
  process.exit(1);
}
