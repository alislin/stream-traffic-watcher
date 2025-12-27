# Stream Traffic Watcher

Stream Traffic Watcher 是一个流量监控应用程序，支持多配置、多面板类型，可监控网络流量、API 模型配额等。

## 功能特性

### 多配置支持
- 支持同时监控多个账户或服务
- 每个配置独立定时，互不影响
- 支持灵活的配置管理界面

### 多种面板类型

| 面板类型 | 用途 | 示例场景 |
|---------|------|---------|
| `traffic` | 流量监控 | 宽带流量、套餐余量 |
| `model-remain` | 模型配额 | API 调用额度管理 |
| `simple` | 简单数值 | 单值展示 |
| `custom` | 自定义 | 任意数据结构 |

### 实时更新
- WebSocket 实时推送更新
- 每个配置独立刷新
- Chart.js 图表展示历史趋势

## 快速开始

```bash
# 安装依赖
npm install

# 启动服务器（HTTP + WebSocket）
npm run server

# 访问 http://localhost:23110
```

## 配置管理

打开 `settings.html` 或点击首页的"配置"按钮进行配置：

1. **基本信息**：名称、ID、启用状态、检查间隔
2. **请求配置**：API 地址、请求方法、Headers、Body
3. **面板类型**：选择数据展示方式
4. **字段映射**：配置 API 响应字段与展示数据的对应关系

### 配置示例

**流量面板配置：**
```json
{
  "id": "broadband",
  "name": "家庭宽带",
  "enabled": true,
  "interval": 30,
  "request": {
    "method": "GET",
    "url": "https://api.example.com/flow"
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
```

**模型配额面板配置：**
```json
{
  "id": "minimax",
  "name": "MiniMax 配额",
  "enabled": true,
  "interval": 60,
  "request": {
    "method": "GET",
    "url": "https://api.example.com/quota"
  },
  "panel": "model-remain",
  "panelData": {
    "listField": "model_remains",
    "fields": {
      "name": { "field": "model_name", "type": "value" },
      "startTime": { "field": "start_time", "type": "value" },
      "endTime": { "field": "end_time", "type": "value" },
      "totalCount": { "field": "current_interval_total_count", "type": "value" },
      "usageCount": { "field": "current_interval_usage_count", "type": "value" }
    }
  }
}
```

## API 接口

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/configs` | GET | 获取所有配置 |
| `/api/configs` | POST | 保存/更新配置 |
| `/api/configs/:id` | GET | 获取单个配置 |
| `/api/configs/:id` | PUT | 更新配置 |
| `/api/configs/:id` | DELETE | 删除配置 |
| `/api/configs/:id/test` | POST | 测试连接 |
| `/data/:id/*.json` | GET/POST | 配置数据存储 |

## 数据存储

```
data/
├── config.json          # 配置文件
└── :configId/           # 各配置独立目录
    ├── current.json     # 最新数据
    └── daily-data-YYYYMM.json  # 历史数据
```

## 架构

```
src/
├── config.js           # 配置解析模块
├── scheduler.js        # 调度器（多配置定时任务）
├── dataStore.js        # 数据存储
└── panels/
    ├── index.js        # 面板注册中心
    ├── traffic.js      # 流量面板解析器
    ├── model-remain.js # 模型配额解析器
    ├── simple.js       # 简单面板解析器
    └── custom.js       # 自定义面板解析器
```

## 打包

```bash
# Rollup 打包（输出到 dist/ 并复制到桌面应用）
npm run rollup
```

## 桌面应用

### Electron 应用

```bash
cd apps/electron-app
npm start
```

**功能特性：**
- 系统托盘实时显示多配置状态
- 支持流量面板、模型配额面板、简单面板、自定义面板
- 托盘图标状态指示：✓ 正常、⚠ 警告、✕ 离线
- 右键菜单：显示面板、刷新全部、设置、退出
- 自动聚合所有启用的配置状态

**托盘 Tooltip 格式：**
```
✓ 默认配置: 已用 50%, 剩余15天 (充裕)
✓ 模型使用: 剩余 105/200次 (正常)
----------------------
更新: 10:30:00
```

## 许可证

MIT