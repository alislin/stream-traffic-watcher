# 变更：重构主流程支持多配置多种数据模型

## 为什么

当前系统仅支持单一 API URL 和固定的数据模型（bw_counter_b、monthly_bw_limit_b 等）。用户需要：
- 监控多个流量账户（如家庭宽带、手机热点等）
- 监控 API 模型配额（如 MiniMax 模型额度）
- 每种配置使用不同的 API 接口和数据结构
- 可视化配置管理界面

## 什么变化

### 统一配置结构

```json
{
  "configs": [
    {
      "id": "unique-id",
      "name": "显示名称",
      "enabled": true,
      "interval": 30,
      "request": {
        "method": "GET",
        "url": "https://api.example.com/flow",
        "headers": {},
        "body": null
      },
      "panel": "traffic",
      "panelData": {
        "fields": {
          "used": { "field": "bw_counter_b", "type": "cumulative" },
          "limit": { "field": "monthly_bw_limit_b", "type": "value" },
          "resetDay": { "field": "bw_reset_day_of_month", "type": "value" }
        }
      }
    }
  ]
}
```

**字段说明：**
- `interval`: 检查间隔（分钟），默认 30，最小 1

### panelData 结构统一

所有面板类型统一使用 `fields` 包裹字段映射：

| 面板类型 | panelData 结构 |
|---------|---------------|
| `traffic` | `fields: { used, limit, resetDay }` |
| `model-remain` | `listField` + `fields: { name, startTime, endTime, totalCount, usageCount }` |
| `simple` | `fields: { value }` |
| `custom` | `fields: { ... }` |

### 数据面板类型

| 类型 | 用途 | 必需字段 |
|------|------|---------|
| `traffic` | 流量监控 | used, limit, resetDay |
| `model-remain` | 模型配额 | 列表型数据，含时间周期和使用量 |
| `simple` | 简单数值 | value |
| `custom` | 自定义 | 任意字段 |

### 简单面板 (simple)

```json
{
  "panel": "simple",
  "panelData": {
    "fields": {
      "value": { "field": "some_value", "type": "value" }
    },
    "display": {
      "unit": "GB",
      "format": "{value} {unit}"
    }
  }
}
```

### 自定义面板 (custom)

```json
{
  "panel": "custom",
  "panelData": {
    "fields": {
      "title": { "field": "data.title", "type": "value" },
      "count": { "field": "data.count", "type": "value" }
    },
    "display": {
      "template": "<div>{title}: {count}</div>"
    }
  }
}
```

### 模型配额面板

**响应数据：**
```json
{
  "model_remains": [{
    "start_time": 1766750400000,
    "end_time": 1766764800000,
    "current_interval_total_count": 600,
    "current_interval_usage_count": 105,  // 剩余可用次数
    "model_name": "MiniMax-M2"
  }]
}
```

**可用度评估：**
```
已使用配额 = totalCount - usageCount
使用频率 = 已使用配额 / 周期已过时长
剩余频率 = usageCount / 剩余时长
可用度 = 剩余频率 / 使用频率

状态: healthy > 80%, normal 50-80%, warning 25-50%, critical < 25%
```

### 数据值类型

| 类型 | 说明 | 处理方式 |
|------|------|---------|
| `cumulative` | 累计值 | 计算每日/每小时增量 |
| `value` | 使用值 | 直接使用 |

### 插件式面板架构

系统采用插件式架构设计，便于后续扩展新的数据模型：

```
PanelRegistry（面板注册中心）
    │
    ├── register('traffic', TrafficPanelParser)
    ├── register('model-remain', ModelRemainPanelParser)
    ├── register('simple', SimplePanelParser)
    └── register('custom', CustomPanelParser)

每个解析器实现统一接口：
- parse(config, responseData) → 处理数据
- validate(panelData) → 验证配置
- getDefaults() → 获取默认配置
```

### 前端多面板渲染

`index.html` 根据配置列表动态渲染面板：

- 加载 `/api/configs` 获取所有启用的配置
- 按配置创建对应类型的面板组件
- WebSocket 监听 `{ type: 'update', configId: 'xxx' }` 消息
- 根据 configId 刷新对应面板

### WebSocket 更新机制

- 某配置更新只广播该配置 ID
- 客户端根据配置 ID 刷新对应面板
- 格式：`{ type: 'update', configId: 'xxx', timestamp: xxx }`

### API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/configs` | GET/POST | 获取/保存所有配置 |
| `/api/configs/:id` | GET/PUT/DELETE | 单配置 CRUD |
| `/api/configs/:id/test` | POST | 测试连接 |
| `/data/:id/*.json` | GET/POST | 配置数据存储 |

### 旧数据迁移

```
迁移步骤：
1. 读取 url.txt 创建默认配置 (id: default, interval: 30)
2. 迁移 data/data.json 到 data/default/data.json
3. 创建 data/config.json
4. 备份旧文件后删除
```

### 主流程调度

每个配置按独立的 `interval` 定时执行检查：
- 调度器加载所有启用的配置
- 为每个配置创建独立的定时器
- 配置间互不影响，各自按间隔执行

### 配置面板 (`settings.html`)
- 配置列表展示
- 请求配置编辑（Method、URL、Headers、Body）
- 数据面板和字段映射配置（统一 fields 结构）
- 字段类型选择（累计值/使用值）
- 连接测试功能
- 配置导入/导出

## 影响

- 受影响的代码：`flowCheck.js`、`server.js`、`index.html`、`settings.html`
- 新增模块：`src/config.js`、`src/panels/`（面板组件）
- 配置文件格式变更（提供迁移路径）
- WebSocket 消息增加 configId 字段
- **Electron 兼容**：新架构可兼容现有 Electron 打包，入口和静态资源无需修改

## 任务清单

共 **47** 个任务，分 10 个阶段：
1. 基础设施（配置模板、Schema、兼容层）
2. 数据模型层（4 种面板解析器）
3. 配置管理 API（完整 CRUD）
4. 配置面板前端（编辑功能）
5. **前端数据展示组件（新增）**
6. 核心模块重构
7. 服务器更新（WebSocket 按配置 ID 广播）
8. **旧数据迁移（新增）**
9. 迁移与文档
10. 测试
