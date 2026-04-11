## 1. 实现

根据代码审查结果，需要修复以下问题：

- [ ] 1.1 添加配置启用状态检查（scheduler.js:runTaskNow）
- [ ] 1.2 完善 formatTrayStatus 错误处理（registry.js:376）
- [ ] 1.3 简化 getTrayStatusCounts 状态判断逻辑（registry.js:436-438）
- [ ] 1.4 添加 runTaskNow 的配置存在性检查

以下问题已由现有代码解决：
- ✅ 配置启用状态检查（getEnabledConfigs 已过滤）
- ✅ 配置 schema 验证（validateConfig 已存在）
- ✅ 未使用的导入（代码中已无 fs/path 导入）
- ✅ 调度器防重复启动（scheduleConfig 已有检查）

## 2. 验证

- [ ] 2.1 运行 `npm test` 确保测试通过
- [ ] 2.2 运行 `openspec validate fix-code-review-issues --strict` 验证提案
