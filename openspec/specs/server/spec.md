# Server

HTTP 服务器和 WebSocket 服务，提供静态资源和数据 API。

## Overview

提供 Web 界面访问和数据接口，支持多配置定时任务和实时推送。

### Core Capabilities

- HTTP 静态文件服务
- WebSocket 实时推送（按配置 ID 广播）
- 多配置调度器（独立定时任务）
- 配置管理 API（CRUD）
- 数据 API 接口（按配置 ID 隔离）

### Related

- [flow-check](../flow-check/spec.md) - 流量数据获取
- [config](../config/spec.md) - 配置管理

---

## 多配置调度器

### 调度器职责

调度器负责加载配置并为每个启用的配置创建独立的定时任务。

```javascript
class Scheduler {
  constructor() {
    this.tasks = new Map();    // configId -> timerId
    this.configs = [];
  }

  async start() {
    // 加载配置
    this.configs = await this.loadConfigs();

    // 为每个启用的配置启动任务
    for (const config of this.configs) {
      if (config.enabled) {
        this.startTask(config);
      }
    }
  }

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

  stopTask(configId) {
    const timerId = this.tasks.get(configId);
    if (timerId) {
      clearInterval(timerId);
      this.tasks.delete(configId);
    }
  }
}
```

---

## REST API

### 配置管理 API

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/configs` | GET | 获取所有配置 |
| `/api/configs` | POST | 创建/保存配置 |
| `/api/configs/:id` | GET | 获取单个配置 |
| `/api/configs/:id` | PUT | 更新配置 |
| `/api/configs/:id` | DELETE | 删除配置 |
| `/api/configs/:id/test` | POST | 测试连接 |
| `/api/configs/:id/toggle` | POST | 切换启用状态 |
| `/api/configs/reload` | POST | 重载所有配置（热重载） |

#### GET /api/configs

**响应示例：**

```json
{
  "success": true,
  "data": [
    {
      "id": "default",
      "name": "默认配置",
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

#### POST /api/configs/:id/test

**请求体：**

```json
{
  "request": {
    "method": "GET",
    "url": "https://api.example.com/flow",
    "headers": {},
    "body": null
  }
}
```

**响应示例：**

```json
{
  "success": true,
  "data": {
    "statusCode": 200,
    "statusText": "OK",
    "responseTime": 123,
    "preview": { "bw_counter_b": 123456789 }
  }
}
```

---

### 数据 API

| 端点 | 方法 | 说明 |
|------|------|------|
| `/data/:id/current.json` | GET | 获取当前数据 |
| `/data/:id/current.json` | POST | 保存当前数据 |
| `/data/:id/daily-:date.json` | GET | 获取日数据 |

#### 数据存储结构

```
data/
├── config.json              # 主配置文件
├── default/                 # 默认配置数据目录
│   ├── current.json         # 当前数据
│   ├── daily-202412.json    # 日数据
│   └── hourly/              # 小时数据
│       ├── 20241226-08.json
│       └── 20241226-09.json
├── config-a/                # 配置 A 数据目录
│   └── current.json
└── config-b/                # 配置 B 数据目录
    └── current.json
```

---

## WebSocket

### 连接

```
ws://localhost:23111/ws
```

### 消息格式

#### 数据更新通知

```json
{
  "type": "update",
  "configId": "default",
  "timestamp": 1703505600000
}
```

**说明：**
- 客户端收到此消息后应根据 `configId` 刷新对应面板
- 只广播更新的配置，不广播所有配置

#### 错误通知

```json
{
  "type": "error",
  "configId": "default",
  "message": "Failed to fetch data",
  "timestamp": 1703505600000
}
```

---

## 静态资源

| 路径 | 说明 |
|------|------|
| `/` | 返回 index.html |
| `/index.html` | 主页面 |
| `/settings.html` | 配置管理页面 |
| `/app.js` | 打包后的应用代码 |
| `/app.css` | 样式文件 |

---

## 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `PORT` | HTTP 端口 | 23110 |
| `WS_PORT` | WebSocket 端口 | PORT + 1 |
| `DATA_DIR` | 数据目录 | `data` |
| `URL_FILE` | 旧版 URL 配置文件 | `url.txt` |
