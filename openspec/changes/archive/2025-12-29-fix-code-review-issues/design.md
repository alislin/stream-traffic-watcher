## 上下文

`CODE_REVIEW.md` 报告了 `feature/mutil-panel` 分支的多个代码质量问题。审查代码后发现部分问题已存在解决方案，但仍有以下问题需要修复：

**已自动解决的问题**：
- ✅ 配置启用状态检查（`getEnabledConfigs` 已过滤）
- ✅ 配置 schema 验证（`validateConfig` 已存在）
- ✅ 未使用的导入（代码中已无 fs/path 导入）

**仍需修复的问题**：
- ❌ `runTaskNow` 缺少配置启用状态检查
- ❌ `formatTrayStatus` 缺少 null/error 处理
- ❌ `getTrayStatusCounts` 存在冗余逻辑
- ⚠️ 调度器防重复启动需确认

## 目标

修复代码审查中发现的剩余问题，提升代码健壮性和可维护性。

## 决策

### 1. 配置启用状态检查

**问题**：`scheduler.js:runTaskNow()` 方法（第279-288行）直接运行任务，未检查配置是否启用。

**决策**：在 `runTaskNow` 方法中添加启用状态检查。

```javascript
async runTaskNow(configId) {
  const config = loadConfig({...});
  const configItem = config.configs?.find((c) => c.id === configId);
  if (!configItem) {
    this.logger.error(`配置不存在 [${configId}]`);
    return;
  }
  if (configItem.enabled === false) {
    this.logger.log(`配置已禁用，跳过手动刷新 [${configId}]`);
    return;
  }
  await this.runTask(configItem);
}
```

### 2. formatTrayStatus 错误处理

**问题**：`registry.js:formatTrayStatus()` 未处理 `data` 为 `null` 或 `data.error` 的情况，可能导致崩溃。

**决策**：添加错误处理逻辑，返回离线状态文本。

```javascript
export function formatTrayStatus(panelType, data, config) {
  // 处理错误情况
  if (!data || data.error) {
    const icon = getStatusIcon("error");
    return `${icon} ${config.name}: 离线或错误`;
  }
  // ... 原有逻辑
}
```

### 3. getTrayStatusCounts 逻辑简化

**问题**：`registry.js:437-438` 存在冗余逻辑。

**原代码**：
```javascript
if (health.status === "warning" || health.status === "critical") warning++;
else if (health.status === "abundant" || health.status === "very-healthy" || health.status === "healthy") normal++;
else normal++;
```

**决策**：简化 else 分支。

```javascript
if (health.status === "warning" || health.status === "critical") warning++;
else normal++;
```

### 4. 调度器防重复启动检查

**问题**：审查报告提到 `startAllSchedulers` 需要防重复检查。

**分析**：当前 `scheduleConfig()` 方法（第142-160行）已有检查：
```javascript
if (this.tasks.has(id)) {
  this.stopTask(id);
}
```

**决策**：当前实现已足够，无需额外修改。

## 风险与权衡

| 问题 | 风险 | 缓解措施 |
|------|------|----------|
| 配置启用检查 | 手动刷新禁用配置 | 添加检查并记录日志 |
| 托盘状态错误 | 数据为空时崩溃 | 添加空值检查返回默认值 |

## 迁移计划

所有修改为向后兼容的错误处理增强，不影响现有功能。

1. 添加配置启用检查 → 记录日志但不报错
2. 添加托盘状态错误处理 → 返回"离线或错误"文本
3. 简化状态判断逻辑 → 不改变行为，仅移除冗余代码

## 开放问题

- 是否需要在 UI 层面也禁用禁用配置的刷新按钮？
