## ADDED Requirements

### Requirement: 多配置托盘数据读取

Electron 应用 SHALL 从 `/api/configs` 获取所有配置，并按配置读取数据。

#### Scenario: 获取配置列表
- **WHEN** 应用启动或刷新托盘数据
- **THEN** 系统 SHALL 请求 `/api/configs` 获取所有配置
- **AND** 系统 SHALL 只处理 `enabled: true` 的配置

#### Scenario: 按配置读取数据
- **WHEN** 获取到配置列表
- **THEN** 系统 SHALL 为每个配置请求 `/data/{configId}/current.json`
- **AND** 系统 SHALL 根据配置的 `panel` 类型解析数据

#### Scenario: 处理请求错误
- **WHEN** 配置数据请求失败
- **THEN** 系统 SHALL 将该配置标记为 `error` 状态
- **AND** 系统 SHALL 继续处理其他配置

---

### Requirement: 流量面板托盘显示

流量面板 SHALL 在托盘 tooltip 中显示标准化的流量信息。

#### Scenario: 流量数据格式化
- **WHEN** 配置 `panel` 为 `traffic`
- **THEN** 系统 SHALL 显示 `{名称}`
- **AND** 系统 SHALL 显示 `已用: {percent}% ({used}/{limit})`
- **AND** 系统 SHALL 显示 `剩余: {remaining} ({days}天)`

#### Scenario: 进度条显示
- **WHEN** 流量面板数据显示
- **THEN** 系统 SHALL 使用 Unicode 字符显示简易进度条
- **AND** 系统 SHALL 根据使用率改变显示样式

#### Example:
```
宽带 1:
  已用 ██████████░░░░ 50% (500GB/1TB)
  剩余 500GB, 15 天后重置
```

---

### Requirement: 模型配额面板托盘显示

模型配额面板 SHALL 在托盘 tooltip 中显示配额状态。

#### Scenario: 模型名称显示
- **WHEN** 配置 `panel` 为 `model-remain`
- **THEN** 系统 SHALL 显示配置名称
- **AND** 系统 SHALL 列出所有模型的配额状态

#### Scenario: 配额状态显示
- **WHEN** 模型数据可用
- **THEN** 系统 SHALL 显示 `{模型名}: 剩余 {usageCount}/{totalCount}`
- **AND** 系统 SHALL 计算并显示剩余比例

#### Example:
```
API 配额:
  MiniMax-M2: 剩余 105/600 (18%)
  2小时26分后重置
```

---

### Requirement: 多配置状态聚合

托盘图标 SHALL 聚合所有配置的状态并显示摘要。

#### Scenario: 状态统计
- **WHEN** 所有配置数据已获取
- **THEN** 系统 SHALL 统计正常、警告、错误配置数量
- **AND** 系统 SHALL 计算聚合状态

#### Scenario: 聚合状态规则
- **WHEN** 统计完成
- **THEN** 系统 SHALL 按以下规则判断聚合状态：
  - 0 错误 + 0 警告 → 正常 (绿色)
  - ≥1 错误 → 错误 (红色)
  - ≥1 警告 → 警告 (黄色)

#### Scenario: 聚合摘要显示
- **WHEN** 聚合状态确定
- **THEN** 系统 SHALL 在 tooltip 底部显示摘要
- **AND** 格式: `全部正常 | X 警告 | Y 错误`

---

### Requirement: 首次启动数据迁移

Electron 应用首次启动时 SHALL 自动迁移旧数据。

#### Scenario: 迁移检测
- **WHEN** 应用启动且 `data/config.json` 不存在
- **THEN** 系统 SHALL 执行数据迁移流程
- **AND** 系统 SHALL 显示迁移进度

#### Scenario: url.txt 迁移
- **WHEN** `url.txt` 文件存在
- **THEN** 系统 SHALL 读取 URL 并创建默认配置 (id: default)
- **AND** 系统 SHALL 设置 `interval: 30`

#### Scenario: 旧数据迁移
- **WHEN** `data/data.json` 文件存在
- **THEN** 系统 SHALL 创建 `data/default/` 目录
- **AND** 系统 SHALL 迁移文件到 `data/default/data.json`

#### Scenario: 迁移完成
- **WHEN** 迁移完成
- **THEN** 系统 SHALL 创建 `data/config.json`
- **AND** 系统 SHALL 备份旧文件到 `data/backup-YYYYMMDD/`

---

### Requirement: 托盘右键菜单

托盘上下文菜单 SHALL 提供常用操作。

#### Scenario: 默认菜单项
- **WHEN** 用户右键点击托盘图标
- **THEN** 系统 SHALL 显示以下菜单项：
  - `显示` - 打开应用窗口
  - `刷新全部` - 触发所有配置刷新
  - `设置` - 打开配置管理页面
  - `退出` - 退出应用

#### Scenario: 刷新全部
- **WHEN** 用户点击 `刷新全部`
- **THEN** 系统 SHALL 向每个配置的 WebSocket 端点发送刷新请求
- **AND** 系统 SHALL 刷新托盘数据

#### Scenario: 打开设置
- **WHEN** 用户点击 `设置`
- **THEN** 系统 SHALL 在默认浏览器打开 `/settings.html`

---

### Requirement: 托盘数据定时刷新

托盘数据 SHALL 按设定间隔自动刷新。

#### Scenario: 刷新间隔
- **WHEN** 应用运行中
- **THEN** 系统 SHALL 每 5 分钟刷新一次托盘数据
- **AND** 系统 SHALL 在刷新后更新托盘 tooltip

#### Scenario: 手动刷新
- **WHEN** 用户点击 `刷新全部` 菜单项
- **THEN** 系统 SHALL 立即刷新所有配置数据
- **AND** 系统 SHALL 立即更新托盘 tooltip
