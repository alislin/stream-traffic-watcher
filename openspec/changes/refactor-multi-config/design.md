## 背景

当前系统采用单一配置模式，仅支持单个 API URL 和固定的数据字段。用户希望监控多个账户，且每个账户可能有不同的 API 结构和显示需求。

## 目标 / 非目标

### 目标
- 支持在单一配置文件中定义多个监控配置
- 支持多种数据面板类型（流量监控、模型配额、简单数值）
- 区分累计值和使用值两种数据类型
- 提供可视化配置管理页面
- 保持系统架构简洁

### 非目标
- 不引入数据库存储
- 不修改 WebSocket 通信协议
- 不添加复杂的权限系统

## 决策

### 1. 配置结构设计

**统一配置格式：**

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

**配置字段说明：**

| 字段 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| `id` | string | 是 | - | 唯一标识符 |
| `name` | string | 是 | - | 显示名称 |
| `enabled` | boolean | 否 | true | 是否启用该配置 |
| `interval` | number | 否 | 30 | 检查间隔（分钟），最小 1 分钟 |
| `request` | object | 是 | - | 请求配置 |
| `panel` | string | 是 | - | 面板类型 |
| `panelData` | object | 是 | - | 面板数据配置 |

**panelData 结构说明：**

| 面板类型 | panelData 结构 | 说明 |
|---------|---------------|------|
| `traffic` | `fields: { used, limit, resetDay }` | 固定字段映射 |
| `model-remain` | `{ listField, fields: { name, startTime, endTime, totalCount, usageCount } }` | 列表字段 + 子字段 |
| `simple` | `fields: { value }` | 单值映射 |
| `custom` | `fields: { ... }` | 任意字段映射 |

### 2.5 插件式面板架构

系统采用插件式架构设计，便于后续扩展新的数据模型。

**架构层次：**

```
┌─────────────────────────────────────────────────────────────┐
│                      面板注册中心 (PanelRegistry)             │
│  ├─ 注册面板插件 (registerPanel)                             │
│  ├─ 获取面板解析器 (getParser)                               │
│  └─ 列出所有面板 (listPanels)                                │
└─────────────────────────────────────────────────────────────┘
                              │
        ┌──────────┬──────────┼──────────┬──────────┐
        ▼          ▼          ▼          ▼          ▼
   ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐
   │ traffic │ │model-   │ │ simple  │ │ custom  │ │  new    │
   │ parser  │ │remain   │ │ parser  │ │ parser  │ │ parser  │
   │         │ │ parser  │ │         │ │         │ │         │
   └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘
        ▲          ▲          ▲          ▲          ▲
        │          │          │          │          │
        └──────────┴──────────┴──────────┴──────────┘
                              │
                    ┌─────────┴─────────┐
                    │   面板解析器接口    │
                    │  PanelParser      │
                    ├───────────────────│
                    │ + parse()         │ 返回处理后的数据
                    │ + validate()      │ 验证配置有效性
                    │ + getDefaults()   │ 获取默认配置
                    └───────────────────┘
```

**面板解析器接口：**

```javascript
class PanelParser {
  // 解析响应数据，返回标准化的面板数据
  parse(config, responseData) {
    // 由子类实现
  }

  // 验证配置有效性
  validate(panelData) {
    // 由子类实现
    return { valid: true, errors: [] };
  }

  // 获取默认配置模板
  getDefaultConfig() {
    return {
      panel: this.panelType,
      panelData: {
        fields: {}
      }
    };
  }
}
```

**注册中心实现：**

```javascript
class PanelRegistry {
  constructor() {
    this.parsers = new Map();
  }

  // 注册面板插件
  register(panelType, parserClass) {
    this.parsers.set(panelType, parserClass);
  }

  // 获取解析器实例
  getParser(panelType) {
    const ParserClass = this.parsers.get(panelType);
    if (!ParserClass) {
      throw new Error(`Unknown panel type: ${panelType}`);
    }
    return new ParserClass();
  }

  // 列出所有已注册的面板
  listPanels() {
    return Array.from(this.parsers.keys());
  }
}

// 全局注册中心实例
const panelRegistry = new PanelRegistry();

// 注册内置面板
panelRegistry.register('traffic', TrafficPanelParser);
panelRegistry.register('model-remain', ModelRemainPanelParser);
panelRegistry.register('simple', SimplePanelParser);
panelRegistry.register('custom', CustomPanelParser);
```

**新增面板插件示例：**

```javascript
// src/panels/newPanel.js
const { PanelParser } = require('./base');

class NewPanelParser extends PanelParser {
  constructor() {
    super();
    this.panelType = 'new-panel';
  }

  parse(config, responseData) {
    // 实现解析逻辑
    return {
      type: 'new-panel',
      data: { /* 处理后的数据 */ }
    };
  }

  validate(panelData) {
    // 验证配置
    return { valid: true, errors: [] };
  }

  getDefaultConfig() {
    return {
      panel: 'new-panel',
      panelData: {
        fields: {
          field1: { field: 'api.field1', type: 'value' }
        }
      }
    };
  }
}

// 注册插件
panelRegistry.register('new-panel', NewPanelParser);
```

**面板类型表（可扩展）：**

| 面板类型 | 解析器类 | 用途 | 状态 |
|---------|---------|------|------|
| `traffic` | TrafficPanelParser | 流量监控 | 内置 |
| `model-remain` | ModelRemainPanelParser | 模型配额 | 内置 |
| `simple` | SimplePanelParser | 简单数值 | 内置 |
| `custom` | CustomPanelParser | 自定义面板 | 内置 |
| `new-panel` | NewPanelParser | 新数据模型 | 可扩展 |

### 3. 流量面板 (traffic)

**配置结构：**

```json
{
  "panel": "traffic",
  "panelData": {
    "fields": {
      "used": { "field": "bw_counter_b", "type": "cumulative" },
      "limit": { "field": "monthly_bw_limit_b", "type": "value" },
      "resetDay": { "field": "bw_reset_day_of_month", "type": "value" }
    }
  }
}
```

**字段说明：**

| 字段 | 类型 | 说明 |
|------|------|------|
| used | cumulative/value | 已使用流量 |
| limit | value | 月度限额 |
| resetDay | value | 重置日 |

### 4. 简单面板 (simple)

**配置结构：**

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

**字段说明：**

| 字段 | 类型 | 说明 |
|------|------|------|
| value | value | 要显示的数值 |

### 5. 自定义面板 (custom)

**配置结构：**

```json
{
  "panel": "custom",
  "panelData": {
    "fields": {
      "title": { "field": "data.title", "type": "value" },
      "count": { "field": "data.count", "type": "value" },
      "rate": { "field": "data.rate", "type": "value" }
    },
    "display": {
      "template": "<div>{title}: {count} ({rate}%)</div>"
    }
  }
}
```

### 6. 模型配额面板设计

**响应数据结构：**

```json
{
  "model_remains": [
    {
      "start_time": 1766750400000,
      "end_time": 1766764800000,
      "remains_time": 8789785,
      "current_interval_total_count": 600,
      "current_interval_usage_count": 495,
      "model_name": "MiniMax-M2"
    }
  ],
  "base_resp": { "status_code": 0, "status_msg": "success" }
}
```

**面板配置结构：**

```json
{
  "panel": "model-remain",
  "panelData": {
    "listField": "model_remains",
    "fields": {
      "name": "model_name",
      "startTime": "start_time",
      "endTime": "end_time",
      "totalCount": "current_interval_total_count",
      "usageCount": "current_interval_usage_count"
    }
  }
}
```

**计算规则：**

| 计算项 | 公式 | 示例 |
|-------|------|------|
| 剩余配额 | `usageCount` | 105 |
| 已使用配额 | `totalCount - usageCount` | 600 - 105 = 495 |
| 剩余比例 | `usageCount / totalCount * 100` | 105/600 = 18% |
| 剩余时间 | `endTime - currentTime` | 2小时26分 |

**可用度评估：**

```javascript
function calculateAvailability(data, now) {
  const totalCount = data.totalCount;
  const usageCount = data.usageCount;  // 剩余可用次数
  const usedCount = totalCount - usageCount;
  const startTime = data.startTime;
  const endTime = data.endTime;

  // 周期已过时长（小时）
  const elapsedHours = (now - startTime) / (1000 * 60 * 60);

  // 剩余时长（小时）
  const remainingHours = (endTime - now) / (1000 * 60 * 60);

  // 使用频率 = 已使用配额 / 周期已过时长
  const usedRate = usedCount / elapsedHours;

  // 剩余频率 = 剩余配额 / 剩余时长
  const remainingRate = usageCount / remainingHours;

  // 可用度评估 = 剩余频率 / 使用频率
  let availability = remainingRate / usedRate;

  // 限制在 0-1 之间
  availability = Math.max(0, Math.min(1, availability));

  return {
    usedRate,         // 使用频率（次/小时）
    remainingRate,    // 剩余频率（次/小时）
    availability,     // 可用度（0-1）
    status: getStatus(availability)
  };
}

function getStatus(availability) {
  if (availability > 0.8) return 'healthy';      // 健康 - 使用有余裕
  if (availability > 0.5) return 'normal';       // 正常 - 使用均衡
  if (availability > 0.25) return 'warning';     // 警告 - 消耗较快
  return 'critical';                              // 紧急 - 即将用尽
}
```

**示例计算：**
```
假设：
- 周期总长: 4小时
- 当前已过: 2.5小时
- 剩余可用: 105次
- 已使用: 495次

计算：
- 使用频率 = 495 / 2.5 = 198次/小时
- 剩余频率 = 105 / 1.5 = 70次/小时
- 可用度 = 70 / 198 = 35% → warning
```

**可用度状态：**

| 状态 | 可用度 | 含义 |
|------|--------|------|
| healthy | > 80% | 使用有余裕 |
| normal | 50-80% | 使用均衡 |
| warning | 25-50% | 消耗较快 |
| critical | < 25% | 即将用尽 |

### 7. 数据值类型

| 类型 | 说明 | 处理方式 |
|------|------|---------|
| `cumulative` | 累计值 | 系统自动计算和存储每日/每小时增量 |
| `value` | 使用值 | 直接使用原始值，不计算增量 |

### 8. WebSocket 更新机制

**数据更新广播：**

```javascript
// 定时任务完成后广播
function broadcastUpdate(configId) {
  wss.clients.forEach(client => {
    client.send(JSON.stringify({
      type: 'update',
      configId: configId,
      timestamp: Date.now()
    }));
  });
}

// 客户端接收更新后刷新对应配置数据
ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.type === 'update') {
    loadConfigData(data.configId);
  }
};
```

**更新策略：**
- 每个配置独立定时刷新（可配置间隔）
- 某配置更新只广播该配置 ID
- 客户端根据配置 ID 刷新对应面板

### 9. 旧数据迁移

**迁移策略：**

```javascript
async function migrateOldData() {
  const oldDataFile = 'data/data.json';
  const newConfigFile = 'data/config.json';

  // 1. 读取旧配置
  const oldUrl = fs.readFileSync('url.txt', 'utf-8');

  // 2. 创建新配置
  const newConfig = {
    configs: [{
      id: 'default',
      name: '默认配置',
      enabled: true,
      request: { method: 'GET', url: oldUrl, headers: {}, body: null },
      panel: 'traffic',
      panelData: {
        fields: {
          used: { field: 'bw_counter_b', type: 'cumulative' },
          limit: { field: 'monthly_bw_limit_b', type: 'value' },
          resetDay: { field: 'bw_reset_day_of_month', type: 'value' }
        }
      }
    }]
  };

  // 3. 迁移旧数据
  if (fs.existsSync(oldDataFile)) {
    const oldData = JSON.parse(fs.readFileSync(oldDataFile));
    fs.mkdirSync('data/default', { recursive: true });
    fs.writeFileSync('data/default/data.json', JSON.stringify(oldData));
  }

  // 4. 保存新配置
  fs.writeFileSync(newConfigFile, JSON.stringify(newConfig, null, 2));
}
```

**迁移步骤：**
1. 读取 `url.txt` 创建默认配置 (id: default, interval: 30)
2. 迁移 `data/data.json` 到 `data/default/data.json`
3. 创建 `data/config.json` 配置文件
4. 备份旧文件后删除

### 10. 配置面板设计

**页面路由：** `settings.html`

**模型配额面板显示布局：**

```
┌─────────────────────────────────────────────────────────────┐
│  MiniMax-M2                                      [警告]    │
├─────────────────────────────────────────────────────────────┤
│  周期: 20:00-00:00 (UTC+8)                              │
│  剩余: 2 小时 26 分钟后重置                               │
│                                                             │
│  配额: ████████████████████░░░░░░░░░░░  18% (105/600)    │
│                                                             │
│  可用度: 37%                                               │
│  状态: 警告 - 配额紧张，注意使用                            │
│                                                             │
│  [刷新] [配置]                                             │
└─────────────────────────────────────────────────────────────┘
```

### 11. API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/configs` | GET | 获取所有配置 |
| `/api/configs` | POST | 创建/保存配置 |
| `/api/configs/:id` | GET | 获取单个配置 |
| `/api/configs/:id` | PUT | 更新配置 |
| `/api/configs/:id` | DELETE | 删除配置 |
| `/api/configs/:id/test` | POST | 测试连接 |
| `/data/:id/*.json` | GET/POST | 配置数据存储 |

## 迁移计划

1. **第一阶段**：创建新配置格式和配置面板
2. **第二阶段**：添加多配置支持和数据隔离
3. **第三阶段**：清理旧代码

## 待解决问题

- [ ] 是否支持配置热重载？
- [ ] 错误配置的处理策略？

### 12. 主流程调度设计

**调度架构：**

```
┌─────────────────────────────────────────────────────────────┐
│                      主调度器 (Scheduler)                    │
│  ├─ 加载配置列表 (data/config.json)                          │
│  ├─ 过滤启用的配置 (enabled: true)                           │
│  └─ 为每个配置创建独立的定时任务                              │
└─────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
      ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
      │ Config A    │ │ Config B    │ │ Config C    │
      │ interval: 30│ │ interval: 60│ │ interval: 15│
      └─────────────┘ └─────────────┘ └─────────────┘
              │               │               │
              ▼               ▼               ▼
      ┌─────────────────────────────────────────────────────┐
      │              独立的检查任务 (Task)                    │
      │  ├─ 按 interval 定时执行                              │
      │  ├─ 调用配置的 request 获取数据                       │
      │  ├─ 调用对应的面板解析器处理数据                       │
      │  ├─ 存储结果到 data/{configId}/                       │
      │  └─ 广播 WebSocket 消息 (configId)                    │
      └─────────────────────────────────────────────────────┘
```

**调度器实现：**

```javascript
class Scheduler {
  constructor() {
    this.tasks = new Map(); // configId -> timerId
    this.configs = [];
  }

  // 加载配置并启动调度
  async start() {
    this.configs = await loadConfigs();

    for (const config of this.configs) {
      if (config.enabled) {
        this.startTask(config);
      }
    }
  }

  // 为单个配置启动定时任务
  startTask(config) {
    const intervalMs = (config.interval || 30) * 60 * 1000;

    // 立即执行一次
    this.runCheck(config);

    // 设置定时器
    const timerId = setInterval(() => {
      this.runCheck(config);
    }, intervalMs);

    this.tasks.set(config.id, timerId);
  }

  // 停止单个配置的任务
  stopTask(configId) {
    const timerId = this.tasks.get(configId);
    if (timerId) {
      clearInterval(timerId);
      this.tasks.delete(configId);
    }
  }

  // 运行检查
  async runCheck(config) {
    try {
      // 1. 获取数据
      const response = await fetch(config.request.url, {
        method: config.request.method,
        headers: config.request.headers,
        body: config.request.body
      });
      const data = await response.json();

      // 2. 调用面板解析器
      const panelData = parsePanelData(config.panel, config.panelData, data);

      // 3. 存储数据
      await saveData(config.id, panelData);

      // 4. 广播更新
      broadcastUpdate(config.id);
    } catch (error) {
      console.error(`Check failed for ${config.id}:`, error);
    }
  }

  // 重新加载配置（热重载）
  async reload() {
    // 停止所有任务
    for (const [configId, timerId] of this.tasks) {
      clearInterval(timerId);
    }
    this.tasks.clear();

    // 重新加载并启动
    await this.start();
  }
}
```

**多配置调度策略：**

| 场景 | 策略 |
|------|------|
| 配置 A interval=30, 配置 B interval=60 | 独立定时器，各自从应用启动时计时 |
| 新增配置 | 立即执行一次检查，然后按 interval 定时 |
| 删除配置 | 清除对应定时器，清理数据目录 |
| 修改 interval | 清除旧定时器，创建新定时器 |
| 禁用配置 | 暂停检查任务，数据保留 |
| 启用配置 | 立即执行一次检查，开始定时 |

### 13. Electron 打包兼容性评估

**架构影响分析：**

| 组件 | 当前架构 | 新架构 | 兼容性 |
|------|---------|--------|--------|
| `index.html` | 单面板展示 | 多面板动态渲染 | 需修改前端逻辑 |
| `settings.html` | 不存在 | 新增配置管理页 | 新增文件 |
| `flowCheck.js` | 单一逻辑 | 多配置解析器 | 需重构 |
| `server.js` | 单一 cron | 多配置调度器 | 需重构 |
| `url.txt` | 根目录 | 迁移至配置 | 迁移后删除 |
| `data/` | 扁平结构 | 隔离目录结构 | 迁移后兼容 |

**结论：Electron 可以兼容新架构**

1. **入口不变**：`electron-app/main.js` 启动流程无需改变
2. **静态资源兼容**：新增 `settings.html` 不影响现有页面
3. **数据存储**：迁移后 Electron 仍可读写 `data/` 目录
4. **WebSocket 通信**：协议兼容，仅增加 `configId` 字段
5. **主进程 IPC**：如需配置管理，可通过 IPC 通信

**注意事项：**
- 首次启动需自动执行数据迁移
- 迁移期间应显示提示信息
- 保留旧文件备份以便回滚

### 14. 前端多面板渲染设计

前端采用动态面板渲染架构，根据配置列表动态生成和更新面板。

#### 页面结构

```
┌─────────────────────────────────────────────────────────────┐
│                        头部导航                              │
│  [主页] [设置] [刷新全部] [状态指示灯]                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐           │
│  │ Panel A     │ │ Panel B     │ │ Panel C     │           │
│  │ (traffic)   │ │(model-remain)│ │ (simple)    │           │
│  │             │ │             │ │             │           │
│  │ [配置] [×]  │ │ [配置] [×]  │ │ [配置] [×]  │           │
│  └─────────────┘ └─────────────┘ └─────────────┘           │
│                                                             │
│  ┌─────────────┐                                           │
│  │ + 添加面板  │                                           │
│  └─────────────┘                                           │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│  [上一页] 1 / 3 [下一页]     显示 2/41 条配置                │
└─────────────────────────────────────────────────────────────┘
```

#### 核心模块

```javascript
// src/app.js - 主应用模块

class App {
  constructor() {
    this.configs = [];       // 配置列表
    this.panels = new Map(); // 已渲染的面板 Map<configId, PanelComponent>
    this.ws = null;          // WebSocket 连接
  }

  async init() {
    // 1. 加载配置列表
    await this.loadConfigs();

    // 2. 连接 WebSocket
    this.connectWebSocket();

    // 3. 渲染所有启用的配置面板
    this.renderPanels();

    // 4. 绑定全局事件
    this.bindEvents();
  }

  // 加载配置列表
  async loadConfigs() {
    const response = await fetch('/api/configs');
    const result = await response.json();
    this.configs = result.data || [];
  }

  // 连接 WebSocket
  connectWebSocket() {
    const wsUrl = `ws://${location.host.replace(/:\d+$/, ':23111')}/ws`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.handleMessage(message);
    };

    this.ws.onclose = () => {
      // 断线重连
      setTimeout(() => this.connectWebSocket(), 5000);
    };
  }

  // 处理 WebSocket 消息
  handleMessage(message) {
    switch (message.type) {
      case 'update':
        // 根据 configId 刷新对应面板
        this.refreshPanel(message.configId);
        break;
      case 'error':
        // 显示错误通知
        this.showError(message);
        break;
    }
  }

  // 渲染所有面板
  renderPanels() {
    const container = document.getElementById('panels-container');
    container.innerHTML = '';

    for (const config of this.configs) {
      if (config.enabled) {
        const panel = this.createPanel(config);
        container.appendChild(panel.element);
        this.panels.set(config.id, panel);
      }
    }
  }

  // 创建单个面板
  createPanel(config) {
    // 根据 panel 类型选择对应的面板组件
    const panelClass = this.getPanelClass(config.panel);
    const panel = new panelClass(config);
    panel.render();
    return panel;
  }

  // 获取面板类
  getPanelClass(panelType) {
    const panelClasses = {
      'traffic': TrafficPanel,
      'model-remain': ModelRemainPanel,
      'simple': SimplePanel,
      'custom': CustomPanel
    };
    return panelClasses[panelType] || TrafficPanel;
  }

  // 刷新单个面板
  async refreshPanel(configId) {
    const panel = this.panels.get(configId);
    if (panel) {
      await panel.refresh();
      // 显示刷新动画
      panel.flashUpdate();
    }
  }
}
```

#### 面板组件基类

```javascript
// src/panels/base.js - 面板组件基类

class PanelComponent {
  constructor(config) {
    this.config = config;
    this.data = null;
    this.element = null;
  }

  // 创建面板 DOM 元素
  render() {
    this.element = this.createElement();
    this.bindEvents();
    return this;
  }

  // 创建元素（子类重写）
  createElement() {
    throw new Error('Must implement createElement()');
  }

  // 绑定事件
  bindEvents() {
    // 默认空实现，子类可重写
  }

  // 刷新数据
  async refresh() {
    try {
      const response = await fetch(`/data/${this.config.id}/current.json`);
      this.data = await response.json();
      this.updateUI();
    } catch (error) {
      console.error(`Failed to refresh panel ${this.config.id}:`, error);
    }
  }

  // 更新 UI（子类重写）
  updateUI() {
    // 默认空实现，子类需重写
  }

  // 刷新动画
  flashUpdate() {
    this.element.classList.add('updated');
    setTimeout(() => {
      this.element.classList.remove('updated');
    }, 500);
  }
}
```

#### 流量面板组件示例

```javascript
// src/panels/traffic.js

class TrafficPanel extends PanelComponent {
  createElement() {
    return this.createDOMFromString(`
      <div class="panel traffic-panel" id="panel-${this.config.id}">
        <div class="panel-header">
          <h3>${this.config.name}</h3>
          <div class="panel-actions">
            <button class="btn-refresh" data-id="${this.config.id}">刷新</button>
            <button class="btn-config" data-id="${this.config.id}">配置</button>
          </div>
        </div>
        <div class="panel-body">
          <div class="stat-used">
            <span class="label">已用流量</span>
            <span class="value" id="used-${this.config.id}">--</span>
          </div>
          <div class="stat-limit">
            <span class="label">月度限额</span>
            <span class="value" id="limit-${this.config.id}">--</span>
          </div>
          <div class="stat-progress">
            <div class="progress-bar">
              <div class="progress-fill" id="progress-${this.config.id}"></div>
            </div>
            <span class="progress-text" id="progress-text-${this.config.id}">--</span>
          </div>
          <div class="stat-reset">
            <span class="label">重置日</span>
            <span class="value" id="reset-day-${this.config.id}">--</span>
          </div>
        </div>
      </div>
    `);
  }

  updateUI() {
    if (!this.data) return;

    const { used, limit, resetDay } = this.data;

    // 更新显示值
    document.getElementById(`used-${this.config.id}`).textContent = formatBytes(used);
    document.getElementById(`limit-${this.config.id}`).textContent = formatBytes(limit);
    document.getElementById(`reset-day-${this.config.id}`).textContent = `${resetDay}日`;

    // 更新进度条
    const percent = Math.min(100, (used / limit) * 100);
    document.getElementById(`progress-${this.config.id}`).style.width = `${percent}%`;
    document.getElementById(`progress-text-${this.config.id}`).textContent =
      `${percent.toFixed(1)}% (${formatBytes(used)} / ${formatBytes(limit)})`;

    // 进度条颜色
    const progressFill = document.getElementById(`progress-${this.config.id}`);
    if (percent > 90) {
      progressFill.className = 'progress-fill critical';
    } else if (percent > 70) {
      progressFill.className = 'progress-fill warning';
    } else {
      progressFill.className = 'progress-fill normal';
    }
  }
}
```

#### WebSocket 消息处理流程

```
┌─────────────────────────────────────────────────────────────┐
│                      WebSocket 消息流程                       │
└─────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
      ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
      │  服务器端    │ │  传输层      │ │  客户端端    │
      │              │ │              │ │              │
      │  Scheduler  │ │  WebSocket  │ │  App        │
      │  完成检查    │ │  推送消息    │ │  接收消息    │
      │              │ │              │ │              │
      └─────────────┘ └─────────────┘ └─────────────┘
              │               │               │
              ▼               │               ▼
      broadcastUpdate(    │               handleMessage()
        configId          │               │
                         │               ▼
                         │         refreshPanel()
                         │               │
                         └───────────────┘
```

#### 状态指示灯

页面右上角显示系统状态：

| 状态 | 图标 | 含义 |
|------|------|------|
| 绿色常亮 | 🟢 | 所有配置正常 |
| 黄色闪烁 | 🟡 | 部分配置异常 |
| 红色闪烁 | 🔴 | 所有配置异常 |
| 灰色 | ⚪ | 离线/连接中 |

```javascript
// 状态指示灯更新
function updateStatusIndicator(configs) {
  const hasError = configs.some(c => c.status === 'error');
  const hasWarning = configs.some(c => c.status === 'warning');

  const indicator = document.getElementById('status-indicator');

  if (hasError) {
    indicator.className = 'status-indicator error blinking';
  } else if (hasWarning) {
    indicator.className = 'status-indicator warning blinking';
  } else {
    indicator.className = 'status-indicator normal';
  }
}
```
