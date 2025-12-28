## 1. 基础设施

- [x] 1.1 实现配置加载和解析函数 (使用 `get()` 函数请求 `/api/configs`)
- [x] 1.2 实现多配置状态聚合逻辑

## 2. 托盘数据处理

- [x] 2.1 重构 `getFlowData()` 为 `getAllConfigsData()`，使用 `get()` 函数请求 `/api/configs` 和 `/data/:id/current.json`
- [x] 2.2 复用 `formatBytes`, `calculateRemainingDays` 工具函数 (从 `app/utils.cjs` 导入)
- [x] 2.3 复用 `calculateModelHealth` 工具函数 (从 `app/utils.cjs` 导入)
- [x] 2.4 复用 `calculateTrafficHealth` 工具函数 (从 `app/utils.cjs` 导入)

## 3. 托盘 Tooltip 渲染

- [x] 3.1 实现多配置 Tooltip 模板
- [x] 3.2 实现状态图标显示
- [x] 3.3 实现时间显示

## 4. 右键菜单增强

- [x] 4.1 添加"刷新全部"菜单项
- [x] 4.2 添加"打开设置"菜单项
- [x] 4.3 实现菜单点击处理

## 5. 集成测试

- [x] 5.1 测试多配置托盘显示
- [x] 5.2 测试状态聚合逻辑
- [x] 5.3 测试右键菜单功能

## 6. 文档

- [x] 6.1 更新 README.md (Electron 应用部分)
