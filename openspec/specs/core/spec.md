# core Specification

## Purpose
TBD - created by archiving change fix-code-review-issues. Update Purpose after archive.
## Requirements
### Requirement: 手动刷新启用状态检查
Scheduler SHALL 在手动刷新时检查配置是否已启用。

#### Scenario: 配置不存在
- **WHEN** 调用 `runTaskNow` 时配置 ID 不存在
- **THEN** 记录错误日志并返回，不执行任务

#### Scenario: 配置已禁用
- **WHEN** 调用 `runTaskNow` 时配置 `enabled` 为 `false`
- **THEN** 记录日志"配置已禁用，跳过手动刷新"并返回

#### Scenario: 配置已启用
- **WHEN** 调用 `runTaskNow` 时配置 `enabled` 为 `true`
- **THEN** 正常执行任务

---

### Requirement: 托盘状态错误处理
`formatTrayStatus` 函数 SHALL 正确处理 null 或 error 数据。

#### Scenario: 数据为空或错误时返回离线状态
- **WHEN** `data` 为 `null` 或 `data.error` 存在
- **THEN** 返回格式 `✕ 配置名称: 离线或错误`

#### Scenario: 正常数据返回正确格式
- **WHEN** `data` 有效且无错误
- **THEN** 返回正常的格式化状态文本

---

### Requirement: 状态统计逻辑简化
`getTrayStatusCounts` SHALL 使用简化的状态判断逻辑。

#### Scenario: 简化状态分类
- **WHEN** 健康状态为 `warning` 或 `critical`
- **THEN** 计为 `warning` 数量
- **WHEN** 健康状态为其他有效状态
- **THEN** 计为 `normal` 数量（无需列出所有正常状态）

