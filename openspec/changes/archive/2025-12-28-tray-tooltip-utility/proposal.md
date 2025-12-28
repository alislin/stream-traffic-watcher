# 变更：将 Tray 提示信息生成逻辑提取到核心项目

## 为什么

当前 tray（系统托盘）提示信息的生成逻辑在 `apps/electron-app/electron-starter.js` 中实现（第 243-361 行），包含以下函数：

- `getStatusIcon(status)` - 获取状态图标
- `formatConfigStatus(panelType, data, config)` - 格式化配置状态文本
- `getStatusCounts(configs, dataMap)` - 获取聚合状态计数

这些逻辑与 UI 展示无关，应提取到核心项目 `src/` 供其他应用（Neutralinojs、Web）复用。

## 什么变化

### 1. 新增托盘状态工具函数

在 `src/panels/registry.js` 中添加以下函数：

```javascript
/**
 * 获取状态图标
 * @param {string} status - 状态类型
 * @returns {string} 状态图标
 */
export function getStatusIcon(status) {
  if (status === "warning" || status === "critical" || status === "low") return "⚠";
  if (status === "abundant" || status === "very-healthy" || status === "healthy" || status === "sufficient") return "✓";
  if (status === "normal") return "✓";
  return "✕";
}

/**
 * 格式化托盘状态文本
 * @param {string} panelType - 面板类型 (traffic, model-remain, simple, custom)
 * @param {object} data - 配置数据
 * @param {object} config - 完整配置对象 (用于获取 display)
 * @returns {string} 格式化后的状态文本
 */
export function formatTrayStatus(panelType, data, config) {
  // 实现现有 formatConfigStatus 的逻辑
}

/**
 * 获取托盘状态统计
 * @param {Array} configs - 配置列表
 * @param {object} dataMap - 数据映射 {configId: data}
 * @returns {object} { normal, warning, error }
 */
export function getTrayStatusCounts(configs, dataMap) {
  // 实现现有 getStatusCounts 的逻辑
}
```

### 2. 更新工具函数导出

在 `src/utils.js` 中导出新增的托盘状态函数：

```javascript
export { getStatusIcon, formatTrayStatus, getTrayStatusCounts } from './panels/registry.js';
```

### 3. 更新 electron-app 使用核心函数

修改 `apps/electron-app/electron-starter.js`：

```javascript
import { getStatusIcon, formatTrayStatus, getTrayStatusCounts } from '../../dist/utils.cjs';

// 移除本地函数定义
// function getStatusIcon(status) { ... }
// function formatConfigStatus(panelType, data, config) { ... }
// function getStatusCounts(configs, dataMap) { ... }

// 调用核心函数
const icon = getStatusIcon(health.status);
const statusText = formatTrayStatus(panelType, data, config);
const statusCounts = getTrayStatusCounts(configs, dataMap);
```

### 4. 工具函数清单

| 函数 | 位置 | 用途 |
|------|------|------|
| `getStatusIcon` | registry.js | 获取状态图标 |
| `formatTrayStatus` | registry.js | 格式化托盘状态文本 |
| `getTrayStatusCounts` | registry.js | 统计各状态数量 |

### 5. 依赖关系

- 使用 `calculateTrafficHealth()` - 已存在
- 使用 `calculateModelHealth()` - 已存在
- 使用 `calculateRemainingDays()` - 已存在
- 使用 `formatBytes()` - 已存在

## 影响

- **修改文件**: `src/panels/registry.js`, `src/utils.js`, `apps/electron-app/electron-starter.js`
- **受影响模块**: electron-app, neu-app（可复用托盘状态逻辑）
- **兼容性**: 向后兼容，不影响现有功能

## 任务清单

### 1. 添加托盘状态函数到 registry.js

- [ ] 1.1 添加 `getStatusIcon(status)` 函数
- [ ] 1.2 添加 `formatTrayStatus(panelType, data, config)` 函数
- [ ] 1.3 添加 `getTrayStatusCounts(configs, dataMap)` 函数

### 2. 更新 utils.js 导出

- [ ] 2.1 在 `src/utils.js` 中导出新增的托盘状态函数

### 3. 更新 electron-app

- [ ] 3.1 从 `../../dist/utils.cjs` 导入托盘状态函数
- [ ] 3.2 移除 `apps/electron-app/electron-starter.js` 中的本地函数实现
- [ ] 3.3 更新函数调用位置使用核心函数

### 4. 测试验证

- [ ] 4.1 运行 `npm run rollup` 构建成功
- [ ] 4.2 验证 electron-app 托盘提示信息显示正确
- [ ] 4.3 验证所有状态类型（normal, warning, error）的图标和文本正确

## 待解决问题

- [ ] 是否需要为 Neutralinojs 应用提供类似的托盘功能支持？
