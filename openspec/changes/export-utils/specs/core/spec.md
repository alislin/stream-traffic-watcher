## ADDED Requirements

### Requirement: 工具函数导出模块

系统 SHALL 提供统一的工具函数导出模块 `src/utils.js`。

#### Scenario: 模块存在
- **WHEN** 应用需要使用工具函数
- **THEN** 系统 SHALL 提供 `src/utils.js` 作为导出入口

#### Scenario: 字节格式化函数导出
- **WHEN** 模块被导入
- **THEN** 系统 SHALL 导出 `formatBytes(bytes)` 函数
- **AND** 函数 SHALL 返回格式化后的字符串（如 "1.50 GB"）

#### Scenario: 剩余天数计算函数导出
- **WHEN** 模块被导入
- **THEN** 系统 SHALL 导出 `calculateRemainingDays(resetDay)` 函数
- **AND** 函数 SHALL 返回剩余天数

#### Scenario: 嵌套字段操作函数导出
- **WHEN** 模块被导入
- **THEN** 系统 SHALL 导出 `getFieldValue(data, fieldPath)` 函数
- **AND** 系统 SHALL 导出 `setFieldValue(data, fieldPath, value)` 函数

#### Scenario: 健康度计算函数导出
- **WHEN** 模块被导入
- **THEN** 系统 SHALL 导出 `calculateTrafficHealth(used, limit, resetDay)` 函数
- **AND** 系统 SHALL 导出 `calculateModelHealth(model)` 函数

---

### Requirement: 打包配置支持工具函数导出

打包工具 SHALL 将工具函数打包为独立的可导入模块。

#### Scenario: 打包产物包含 utils.cjs
- **WHEN** 运行 `npm run rollup`
- **THEN** 系统 SHALL 在 `dist/` 目录生成 `utils.cjs` 文件
- **AND** 文件 SHALL 包含所有导出的工具函数

#### Scenario: 工具函数可被外部导入
- **WHEN** 其他模块导入 `utils.cjs`
- **THEN** 系统 SHALL 可以使用 `require('./app/utils.cjs')` 导入
- **AND** 导出的函数 SHALL 与 `src/utils.js` 中定义的行为一致
