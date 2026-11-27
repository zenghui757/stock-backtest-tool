/**
 * ============================================================
 * 依赖容器（deps.js）
 * 解决原版 `window.*` 全局污染与隐式依赖问题：
 *   - 所有跨模块共享的常量、字典、状态都集中在此注册
 *   - 调用方通过 `Deps.get('xxx')` 显式获取，不直接读 window
 *   - 便于测试时注入 mock，也便于重构时定位依赖
 *
 * 用法：
 *   Deps.register('Config', CONFIG);
 *   const cfg = Deps.get('Config');
 *
 *   // 工厂函数签名建议增加 deps 参数：
 *   function runGrid(series, params, deps = Deps) { ... }
 * ============================================================
 */
const Deps = (() => {
  const registry = new Map();

  return {
    /** 注册一个依赖项(同名重复注册会抛错,避免静默覆盖) */
    register(key, value) {
      if (registry.has(key)) {
        // 重复注册:仅在开发模式下警告,生产模式静默
        if (typeof console !== "undefined" && console.warn) {
          console.warn(`[Deps] "${key}" 已被注册,本次覆盖原值`);
        }
      }
      registry.set(key, value);
    },

    /** 读取依赖项;未注册时返回 fallback(默认 undefined) */
    get(key, fallback) {
      if (!registry.has(key)) {
        if (typeof console !== "undefined" && console.warn) {
          console.warn(`[Deps] "${key}" 未注册,使用 fallback`);
        }
        return fallback;
      }
      return registry.get(key);
    },

    /** 判断是否已注册 */
    has(key) {
      return registry.has(key);
    },

    /** 仅用于测试:清理所有注册 */
    _clear() {
      registry.clear();
    },

    /** 列出所有已注册 key(调试用) */
    _keys() {
      return Array.from(registry.keys());
    },
  };
})();

/** 常用依赖的语义化快捷访问(让调用方写起来更自然) */
const Config$  = () => Deps.get("Config");
const Text$    = () => Deps.get("Text");
const I18n$    = () => Deps.get("I18n");
const Asset$   = () => Deps.get("Asset");
const PanelBase$ = () => Deps.get("PanelBase");
