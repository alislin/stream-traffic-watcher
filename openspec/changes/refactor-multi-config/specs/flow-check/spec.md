## ADDED Requirements

### Requirement: 多配置支持

系统 SHALL 支持在单一配置文件中定义多个流量监控配置。

#### Scenario: 单配置兼容模式
- **WHEN** 配置文件格式为旧版（单 URL）
- **THEN** 系统 SHALL 自动迁移为新格式并正常运行

#### Scenario: 多配置加载
- **WHEN** 配置文件包含多个有效的 config 条目
- **THEN** 系统 SHALL 加载所有配置的数据

#### Scenario: 配置启用控制
- **WHEN** 配置项的 `enabled` 字段为 `false`
- **THEN** 系统 SHALL 在显示和请求时跳过该配置

---

### Requirement: 请求配置

每个配置 SHALL 包含完整的请求参数定义。

#### Scenario: 请求方法配置
- **WHEN** 配置指定 `request.method`
- **THEN** 系统 SHALL 使用指定方法发起请求（GET/POST/PUT/DELETE）

#### Scenario: 请求头配置
- **WHEN** 配置指定 `request.headers`
- **THEN** 系统 SHALL 在请求中包含指定的 HTTP 头

#### Scenario: 请求体配置
- **WHEN** 配置指定 `request.body`
- **THEN** 系统 SHALL 在请求中发送指定的请求体内容

#### Scenario: URL 配置
- **WHEN** 配置指定 `request.url`
- **THEN** 系统 SHALL 向指定的 URL 发起数据请求

---

### Requirement: 数据面板选择

每个配置 SHALL 指定使用的数据面板类型。

#### Scenario: 流量面板选择
- **WHEN** 配置指定 `panel` 为 `traffic`
- **THEN** 系统 SHALL 使用流量监控面板显示数据

#### Scenario: 模型配额面板选择
- **WHEN** 配置指定 `panel` 为 `model-remain`
- **THEN** 系统 SHALL 使用模型配额面板显示数据
- **AND** 系统 SHALL 支持列表型响应数据

#### Scenario: 简单面板选择
- **WHEN** 配置指定 `panel` 为 `simple`
- **THEN** 系统 SHALL 使用简单数值面板显示数据

#### Scenario: 自定义面板选择
- **WHEN** 配置指定 `panel` 为 `custom`
- **THEN** 系统 SHALL 使用自定义面板，根据 panelData 映射字段

---

### Requirement: 模型配额面板

模型配额面板 SHALL 支持显示模型名称、配额周期、使用量和剩余量。

#### Scenario: 列表字段配置
- **WHEN** 配置指定 `panelData.listField` 为 `model_remains`
- **THEN** 系统 SHALL 从响应数据中提取该字段作为模型列表

#### Scenario: 模型名称映射
- **WHEN** 配置指定 `panelData.fields.name` 为 `model_name`
- **THEN** 系统 SHALL 显示模型名称

#### Scenario: 时间周期映射
- **WHEN** 配置指定时间字段（startTime、endTime、remainingTime）
- **THEN** 系统 SHALL 显示周期开始/结束时间和剩余时间

#### Scenario: 使用量映射
- **WHEN** 配置指定 `usageCount` 和 `totalCount` 字段
- **THEN** 系统 SHALL 计算已使用配额 = totalCount - usageCount
- **AND** 系统 SHALL 计算剩余比例 = usageCount / totalCount * 100

#### Scenario: 模型列表显示
- **WHEN** 响应数据包含多个模型条目
- **THEN** 系统 SHALL 以列表形式展示所有模型
- **AND** 每个条目包含名称、周期、使用进度、剩余量

#### Scenario: 剩余时间计算
- **WHEN** 配置指定 `endTime` 字段
- **THEN** 系统 SHALL 计算 `remainingMs = endTime - currentTime`
- **AND** 系统 SHALL 显示格式化为「X 小时 Y 分钟后重置」

#### Scenario: 可用度评估
- **WHEN** 系统完成剩余配额和剩余时间计算
- **THEN** 系统 SHALL 计算已使用配额 = totalCount - usageCount
- **AND** 系统 SHALL 计算 `usedRate = usedCount / elapsedHours`
- **AND** 系统 SHALL 计算 `remainingRate = usageCount / remainingHours`
- **AND** 系统 SHALL 计算 `availability = remainingRate / usedRate`

#### Scenario: 可用度状态判断
- **WHEN** 系统计算完成可用度
- **THEN** 系统 SHALL 根据以下规则判断状态：
  - `availability > 0.8` → healthy（健康）
  - `0.5 < availability <= 0.8` → normal（正常）
  - `0.25 < availability <= 0.5` → warning（警告）
  - `availability <= 0.25` → critical（紧急）

---

### Requirement: 数据值类型

每个数据字段 SHALL 指定其值类型（累计值或使用值）。

#### Scenario: 累计值类型
- **WHEN** 字段配置为 `type: "cumulative"`
- **THEN** 系统 SHALL 计算并存储该字段的增量值
- **AND** 系统 SHALL 记录原始值和上次值用于增量计算

#### Scenario: 使用值类型
- **WHEN** 字段配置为 `type: "value"`
- **THEN** 系统 SHALL 直接使用原始值
- **AND** 系统 SHALL 不计算增量

#### Scenario: 累计值增量计算
- **WHEN** 系统获取新的累计值
- **THEN** 系统 SHALL 计算 `当前值 - 上次值` 得到增量
- **AND** 若增量小于 0（计数器重置），系统 SHALL 使用当前值作为增量

#### Scenario: 累计值增量存储
- **WHEN** 系统完成增量计算
- **THEN** 系统 SHALL 存储原始值、每日增量、每小时增量

---

### Requirement: 响应数据映射

每个配置 SHALL 定义响应数据的字段映射关系。

#### Scenario: 字段映射配置
- **WHEN** 配置定义了 `panelData.used.field` 为响应字段名
- **THEN** 系统 SHALL 从响应数据中按指定字段名提取对应值

#### Scenario: 字段类型配置
- **WHEN** 配置定义了 `panelData.used.type` 为累计值或使用值
- **THEN** 系统 SHALL 按指定类型处理该字段的数据

---

### Requirement: 配置隔离存储

每个配置的数据 SHALL 独立存储在隔离的目录中。

#### Scenario: 数据目录结构
- **WHEN** 配置 ID 为 `config-001`
- **THEN** 系统 SHALL 将数据存储在 `data/config-001/data.json`

#### Scenario: 每日数据隔离
- **WHEN** 记录每日流量数据
- **THEN** 系统 SHALL 按配置 ID 分别存储在独立目录

#### Scenario: 数据结构
- **WHEN** 存储累计值数据
- **THEN** 系统 SHALL 存储 `{ raw, dailyDelta, hourlyDelta, lastUpdated }`

---

### Requirement: 配置面板

系统 SHALL 提供纯前端的配置管理页面。

#### Scenario: 配置列表展示
- **WHEN** 用户访问配置管理页面
- **THEN** 系统 SHALL 展示所有配置的列表
- **AND** 列表包含名称、启用状态、请求方法、URL 摘要、面板类型

#### Scenario: 配置编辑
- **WHEN** 用户点击配置的编辑按钮
- **THEN** 系统 SHALL 打开配置编辑器
- **AND** 编辑器支持请求配置（Method、URL、Headers、Body）
- **AND** 编辑器支持数据面板选择
- **AND** 编辑器支持字段类型选择（累计值/使用值）

#### Scenario: 模型配额面板配置
- **WHEN** 用户选择 `model-remain` 面板类型
- **THEN** 编辑器 SHALL 显示列表字段配置
- **AND** 编辑器 SHALL 显示子字段映射配置（名称、时间、次数）
- **AND** 系统 SHALL 根据映射配置解析响应数据

#### Scenario: 新增配置
- **WHEN** 用户点击新增配置按钮
- **THEN** 系统 SHALL 创建新配置并打开编辑器

#### Scenario: 删除配置
- **WHEN** 用户确认删除配置
- **THEN** 系统 SHALL 删除配置及其所有相关数据目录

#### Scenario: 启用状态切换
- **WHEN** 用户切换配置的启用状态
- **THEN** 系统 SHALL 更新配置文件

#### Scenario: 配置导出
- **WHEN** 用户点击导出配置
- **THEN** 系统 SHALL 下载当前配置文件为 JSON 文件

#### Scenario: 配置导入
- **WHEN** 用户上传配置文件
- **THEN** 系统 SHALL 解析并导入配置

---

### Requirement: 连接测试

配置面板 SHALL 提供 API 连接测试功能。

#### Scenario: 测试连接
- **WHEN** 用户点击配置的测试按钮
- **THEN** 系统 SHALL 使用配置的请求参数发起测试请求
- **AND** 显示测试结果（成功/失败、状态码、响应预览）
