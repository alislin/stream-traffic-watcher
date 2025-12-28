# 变更：导出核心工具函数

## 为什么

当前核心项目 (`src/`) 中定义了多个工具函数，但仅在模块内部使用，未对外导出。这导致：

- **代码重复**: `electron-starter.js` 和前端需要复制这些函数的实现
- **维护困难**: 修改函数逻辑需要同步更新多处代码
- **复用性差**: 其他项目无法复用这些工具函数

## 什么变化

### 1. 新增导出模块 `src/utils.js`

创建统一的工具函数导出模块，包含所有可复用的函数：

```javascript
// src/utils.js
export { formatBytes } from './panels/registry.js';
export { calculateRemainingDays } from './panels/registry.js';
export { getFieldValue, setFieldValue } from './config.js';
// ... 更多函数
```

### 2. 修改打包配置 `rollup.config.mjs`

添加新入口并导出工具函数：

```javascript
export default {
  input: {
    server: 'server.js',
    app: 'app.js',
    utils: 'src/utils.js',  // 新增
  },
  output: {
    dir: 'dist',
    format: 'cjs',
    entryFileNames: '[name].cjs',
  },
  // ...
};
```

### 3. 打包产物

| 文件 | 内容 |
|------|------|
| `dist/server.cjs` | 服务器主模块 (flowServer) |
| `dist/app.cjs` | 应用入口 |
| `dist/utils.cjs` | 工具函数导出 (新增) |

### 4. 工具函数清单

| 函数 | 位置 | 用途 |
|------|------|------|
| `formatBytes` | registry.js | 格式化字节大小 |
| `calculateRemainingDays` | registry.js | 计算剩余天数 |
| `getFieldValue` | config.js | 获取嵌套字段值 |
| `setFieldValue` | config.js | 设置嵌套字段值 |
| `calculateDelta` | registry.js | 计算累计值增量 |
| `calculateTrafficHealth` | registry.js | 计算流量健康度 |
| `calculateModelHealth` | registry.js | 计算模型配额可用度 |
| `PanelRegistry` | registry.js | 面板注册中心 |

### 5. API 模块清单

| 函数 | 位置 | 用途 |
|------|------|------|
| `fetchData` | api.js | 通用 HTTP 请求函数 |
| `createRequestConfig` | api.js | 创建请求配置 |

## 影响

- **新增文件**: `src/utils.js`, `src/api.js`
- **修改文件**: `rollup.config.mjs`, `src/scheduler.js`
- **受影响模块**: electron-app, neu-app
- **兼容性**: 向后兼容，不影响现有功能

## 任务清单

### 1. 创建导出模块
- [ ] 1.1 创建 `src/utils.js` 导出文件
- [ ] 1.2 从 `src/panels/registry.js` 导出工具函数
- [ ] 1.3 从 `src/config.js` 导出字段操作函数

### 2. 创建 API 模块
- [ ] 2.1 创建 `src/api.js` 独立 API 请求模块
- [ ] 2.2 提取 `fetchData` 函数从 scheduler.js
- [ ] 2.3 添加 `createRequestConfig` 辅助函数

### 3. 修改打包配置
- [ ] 3.1 添加 `utils` 入口点到 rollup.config.mjs
- [ ] 3.2 配置 `utils.cjs` 输出规则

### 4. 更新现有代码
- [ ] 4.1 更新 scheduler.js 使用新的 api.js 模块
- [ ] 4.2 更新 utils.js 导出 API 函数

### 5. 更新 electron-app
- [ ] 5.1 从打包产物导入工具函数替代本地实现
- [ ] 5.2 移除重复的 `formatBytes`, `calculateRemainingDays` 实现

### 6. 测试验证
- [ ] 6.1 验证打包产物包含 utils.cjs
- [ ] 6.2 验证 electron-app 可正确导入使用

## 待解决问题

- [ ] 是否需要导出 PanelRegistry？还是只导出工具函数？
- [ ] utils.cjs 的最小导出集是什么？
