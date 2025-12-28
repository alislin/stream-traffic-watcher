## 1. 创建导出模块

- [x] 1.1 创建 `src/utils.js` 导出文件
- [x] 1.2 从 `src/panels/registry.js` 导出工具函数
- [x] 1.3 从 `src/config.js` 导出字段操作函数

## 2. 创建 API 模块

- [x] 2.1 创建 `src/api.js` 独立 API 请求模块
- [x] 2.2 提取 `fetchData` 函数从 scheduler.js
- [x] 2.3 添加 `createRequestConfig` 辅助函数

## 3. 修改打包配置

- [x] 3.1 添加 `utils` 入口点到 rollup.config.mjs
- [x] 3.2 配置 `utils.cjs` 输出规则

## 4. 更新现有代码

- [x] 4.1 更新 scheduler.js 使用新的 api.js 模块
- [x] 4.2 更新 utils.js 导出 API 函数

## 5. 更新 electron-app

- [x] 5.1 从打包产物导入工具函数替代本地实现
- [x] 5.2 移除重复的 `formatBytes`, `calculateRemainingDays` 实现

## 6. 测试验证

- [x] 6.1 验证打包产物包含 utils.cjs
- [x] 6.2 验证 electron-app 可正确导入使用
