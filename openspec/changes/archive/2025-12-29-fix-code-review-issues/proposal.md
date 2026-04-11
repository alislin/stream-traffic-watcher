# 变更：修复代码审查中的问题

## 为什么

`CODE_REVIEW.md` 报告了 `feature/mutil-panel` 分支存在的多个问题，包括：
- 配置启用状态检查缺失
- 错误处理不完整
- 状态判断逻辑冗余
- 调度器重复启动风险
- 未使用的导入
- 缺少配置验证

这些问题可能导致禁用配置仍被调度、数据异常时崩溃、代码冗余等问题。

## 变更内容

- 在 `scheduler.js` 中添加配置启用状态检查
- 完善 `formatTrayStatus` 的错误处理
- 简化 `getTrayStatusCounts` 的状态判断逻辑
- 在 `startAllSchedulers` 中添加防重复启动检查
- 清理 `registry.js` 中未使用的导入
- 添加配置 schema 验证函数

## 影响

- 受影响的能力：core/scheduler, core/config, core/registry
- 受影响的代码文件：
  - `src/scheduler.js`
  - `src/panels/registry.js`
  - `src/config.js`
- 风险等级：低（修复现有缺陷，不改变行为）
