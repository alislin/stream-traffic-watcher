# 变更：Electron 应用适配多配置架构

## 为什么

当前 Electron 应用 (`apps/electron-app/`) 仍使用旧版数据结构和单配置逻辑，与已完成的多配置重构 (`refactor-multi-config`) 不兼容：

- **托盘数据读取**: 直接请求 `/data/data.json`，需要改为按配置读取
- **托盘显示**: 固定显示流量信息，需要支持多面板类型
- **首次启动迁移**: 需要自动执行数据迁移流程
- **多配置支持**: 托盘图标需要聚合所有配置状态

## 什么变化

### 1. 托盘数据读取重构

**旧逻辑** (单配置):
```javascript
// electron-starter.js:117-163
http.get(`http://${hostname}:${port}/data/data.json`, ...)
```

**新逻辑** (多配置):
```javascript
// 获取所有启用的配置
const response = await fetch('/api/configs');
const configs = await response.json();

// 按配置聚合状态到托盘
for (const config of configs.enabled) {
  const data = await fetch(`/data/${config.id}/current.json`);
  // 根据 panel 类型渲染
}
```

### 2. 托盘 Tooltip 格式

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

**多配置新格式**:
```
[配置名称]
  流量监控: 已用 50%, 剩余 15 天
  状态: 正常

[配置名称 2]
  模型配额: MiniMax-M2 剩余 105 次
  状态: 警告

----------------------
最后更新: 2024-01-15 10:30:00
全部正常 | 1 警告
```

### 3. 状态指示灯

| 状态 | 颜色 | 触发条件 |
|------|------|----------|
| 正常 | 绿色 | 所有配置无错误 |
| 警告 | 黄色 | ≥1 配置为 warning |
| 错误 | 红色 | ≥1 配置为 error 或离线 |

### 4. 首次启动数据迁移

Electron 应用首次启动时自动执行迁移：

```javascript
// electron-starter.js
async function ensureMigration() {
  const configPath = path.join(dataDir, 'config.json');

  if (!fs.existsSync(configPath)) {
    // 执行迁移
    await migrateFromOldFormat();
  }
}

async function migrateFromOldFormat() {
  // 1. 读取 url.txt
  // 2. 创建默认配置 (id: default)
  // 3. 迁移 data/data.json 到 data/default/data.json
  // 4. 创建 data/config.json
}
```

### 5. 右键菜单增强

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
- **新增模块**: `apps/electron-app/src/tray-handler.js` (托盘数据处理)
- **依赖**: 多配置 API (`/api/configs`, `/data/:id/*.json`) 已实现
- **兼容性**: 需要执行 `npm run rollup` 重新打包

> **调试备注**：工具函数 (`formatBytes`, `calculateRemainingDays`, `calculateTrafficHealth`, `calculateModelHealth`) 在核心项目 `src/panels/registry.js` 中已定义，但当前打包后未导出。本迭代保持 electron-starter.js 独立实现这些函数，不修改核心代码。后续迭代可考虑在核心项目添加工具函数导出或修改打包配置。

## 任务清单

### 1. 基础设施
- [ ] 1.1 创建 `apps/electron-app/src/tray-handler.js` 模块
- [ ] 1.2 实现配置加载和解析函数
- [ ] 1.3 实现多配置状态聚合逻辑

### 2. 托盘数据处理
- [ ] 2.1 重构 `getFlowData()` 为 `getAllConfigsData()`
- [x] 2.2 流量面板数据格式化 (`formatBytes`, `calculateRemainingDays`) - 核心已有，electron-starter.js 复用
- [ ] 2.3 实现模型配额面板数据格式化
- [ ] 2.4 实现简单/自定义面板数据格式化

### 3. 托盘 Tooltip 渲染
- [ ] 3.1 实现多配置 Tooltip 模板
- [ ] 3.2 实现状态颜色和图标显示
- [ ] 3.3 实现聚合状态摘要（正常/警告/错误数量）

### 4. 首次启动迁移
- [ ] 4.1 添加迁移检测逻辑
- [ ] 4.2 实现 `url.txt` 到默认配置迁移
- [ ] 4.3 实现旧数据目录迁移
- [ ] 4.4 添加迁移进度提示

### 5. 右键菜单增强
- [ ] 5.1 添加"刷新全部"菜单项
- [ ] 5.2 添加"打开设置"菜单项
- [ ] 5.3 实现菜单点击处理

### 6. 集成测试
- [ ] 6.1 测试单配置迁移
- [ ] 6.2 测试多配置托盘显示
- [ ] 6.3 测试状态聚合逻辑
- [ ] 6.4 测试右键菜单功能

### 7. 文档
- [ ] 7.1 更新 README.md (Electron 应用部分)
- [ ] 7.2 编写迁移说明
