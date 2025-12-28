# 变更：Electron 应用适配多配置架构

## Why

当前 Electron 应用 (`apps/electron-app/`) 仍使用旧版数据结构和单配置逻辑，与已完成的多配置重构 (`refactor-multi-config`) 不兼容：

- **托盘数据读取**: 直接请求 `/data/data.json`，需要改为按配置读取
- **托盘显示**: 固定显示流量信息，需要支持多面板类型
- **多配置支持**: 托盘图标需要聚合所有配置状态

## What Changes

### 1. 托盘数据读取重构

**旧逻辑** (单配置):
```javascript
// electron-starter.js:117-163
http.get(`http://${hostname}:${port}/data/data.json`, ...)
```

**新逻辑** (多配置):
```javascript
// 从打包后的 utils.cjs 导入工具函数
import { get } from './app/utils.cjs';

// 获取所有启用的配置
const configs = await get(`http://${hostname}:${port}/api/configs`);

// 按配置聚合状态到托盘
for (const config of configs.configs) {
  if (config.enabled !== false) {
    const data = await get(`http://${hostname}:${port}/data/${config.id}/current.json`);
    // 根据 panel 类型渲染
  }
}
```

### 2. 复用核心项目导出的工具函数

核心项目已通过 `dist/utils.cjs` 导出以下工具函数，Electron 应用可直接复用：

| 函数 | 来源 | 用途 |
|------|------|------|
| `formatBytes` | registry.js | 格式化字节单位 |
| `calculateRemainingDays` | registry.js | 计算剩余天数 |
| `calculateTrafficHealth` | registry.js | 计算流量健康度 |
| `calculateModelHealth` | registry.js | 计算模型配额健康度 |
| `get`, `post`, `fetchData` | api.js | HTTP 请求 |

### 3. 托盘 Tooltip 格式

**单配置旧格式**:
```
总流量: 1.00 TB
已使用: 512.00 GB
剩余流量: 512.00 GB
剩余天数: 15
----------------------
今日已用: 5.00 GB
更新时间: 2024-01-15 10:30:00
```

**多配置新格式** (带状态图标):
```
✓ 默认配置: 已用 50%, 剩余15天 (充裕)
✓ 模型使用: 剩余 105/200次 (正常)
----------------------
更新: 10:30:00
```

**状态图标说明**:
| 图标 | 状态 |
|------|------|
| ✓ | 正常/充裕/充足/非常充裕 |
| ⚠ | 预警/偏低/危急 |
| ✕ | 离线或错误 |

### 4. 右键菜单增强

```
┌─────────────────────────────────┐
│  显示面板           ↗           │
│  ─────────────────────────     │
│  刷新全部           ↻           │
│  ─────────────────────────     │
│  设置               ⚙           │
│  ─────────────────────────     │
│  退出               ✕           │
└─────────────────────────────────┘
```

## 影响

- **修改文件**: `apps/electron-app/electron-starter.js`
- **依赖**: 多配置 API (`/api/configs`, `/data/:id/*.json`) 已实现
- **依赖**: 核心工具函数已通过 `app/utils.cjs` 导出，可直接导入使用
- **兼容性**: 需要执行 `npm run rollup` 重新打包

## 任务清单

### 1. 基础设施
- [x] 1.1 实现配置加载和解析函数 (使用 `get()` 函数请求 `/api/configs`)
- [x] 1.2 实现多配置状态聚合逻辑

### 2. 托盘数据处理
- [x] 2.1 重构 `getFlowData()` 为 `getAllConfigsData()`，使用 `get()` 函数
- [x] 2.2 复用 `formatBytes`, `calculateRemainingDays` 工具函数 (从 `app/utils.cjs` 导入)
- [x] 2.3 复用 `calculateModelHealth` 工具函数 (从 `app/utils.cjs` 导入)
- [x] 2.4 复用 `calculateTrafficHealth` 工具函数 (从 `app/utils.cjs` 导入)

### 3. 托盘 Tooltip 渲染
- [x] 3.1 实现多配置 Tooltip 模板
- [x] 3.2 实现状态图标显示
- [x] 3.3 实现时间显示

### 4. 右键菜单增强
- [x] 4.1 添加"刷新全部"菜单项
- [x] 4.2 添加"打开设置"菜单项
- [x] 4.3 实现菜单点击处理

### 5. 集成测试
- [x] 5.1 测试多配置托盘显示
- [x] 5.2 测试状态聚合逻辑
- [x] 5.3 测试右键菜单功能

### 6. 文档
- [x] 6.1 更新 README.md (Electron 应用部分)
