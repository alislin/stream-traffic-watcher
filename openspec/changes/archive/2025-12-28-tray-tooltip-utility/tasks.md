## 1. 添加托盘状态函数到 registry.js

- [x] 1.1 添加 `getStatusIcon(status)` 函数
- [x] 1.2 添加 `formatTrayStatus(panelType, data, config)` 函数
- [x] 1.3 添加 `getTrayStatusCounts(configs, dataMap)` 函数

## 2. 更新 utils.js 导出

- [x] 2.1 在 `src/utils.js` 中导出新增的托盘状态函数

## 3. 更新 electron-app

- [x] 3.1 从 `./app/utils.cjs` 导入托盘状态函数
- [x] 3.2 移除 `apps/electron-app/electron-starter.js` 中的本地函数实现
- [x] 3.3 更新函数调用位置使用核心函数

## 4. 测试验证

- [x] 4.1 运行 `npm run rollup` 构建成功
- [x] 4.2 验证 electron-app 托盘提示信息显示正确
- [x] 4.3 验证所有状态类型（normal, warning, error）的图标和文本正确
