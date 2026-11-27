/**
 * ============================================================
 * publish.js — 生成「可分享 / 可发布」版本
 * ------------------------------------------------------------
 * 作用：把整个项目拷贝到同级目录「…最终版-dist/」，部署那个目录即可。
 *       只剔除仓库元数据、依赖和日志，源码与配置原样带走
 *       （项目不含任何密钥，optional-apis.js 里的接口都是公开的）。
 *
 * 用法（在项目根目录执行，无需任何依赖）：
 *   node publish.js     # 等价于 npm run publish
 * ============================================================
 */
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
// 输出到根目录的【同级目录】，避免拷贝进自身子目录报错，发布产物也不混入源码仓库。
const OUT = path.join(ROOT, "..", path.basename(ROOT) + "-dist");

// 发布时剔除的对象（目录名 / 文件名 / 后缀）
const EXCLUDE_NAMES = new Set([".git", "node_modules", "dist-publish", ".workbuddy", ".vscode", ".idea", "tmp", "temp"]);
const EXCLUDE_FILES = new Set([]);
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
  const n = countFiles(OUT);
  console.log("✅ 已生成可发布版本：" + OUT);
  console.log("   共 " + n + " 个文件，源码与配置完整保留（不含 .git / node_modules / 日志）。");
  console.log("   下一步：把「…-dist」目录整个丢给任意静态服务器即完成部署。");
} catch (e) {
  console.error("❌ 生成发布版本失败：", e && e.message ? e.message : e);
  process.exit(1);
}

function countFiles(dir) {
  let n = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countFiles(path.join(dir, entry.name)) : 1;
  }
  return n;
}
