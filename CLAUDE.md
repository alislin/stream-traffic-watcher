<!-- OPENSPEC:START -->
# OpenSpec Instructions

These instructions are for AI assistants working in this project.

Always open `@/openspec/AGENTS.md` when the request:
- Mentions planning or proposals (words like proposal, spec, change, plan)
- Introduces new capabilities, breaking changes, architecture shifts, or big performance/security work
- Sounds ambiguous and you need the authoritative spec before coding

Use `@/openspec/AGENTS.md` to learn:
- How to create and apply change proposals
- Spec format and conventions
- Project structure and guidelines

Keep this managed block so 'openspec update' can refresh the instructions.

<!-- OPENSPEC:END -->

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

Stream Traffic Watcher 是一个流量监控应用程序，从 API 获取网络流量数据并提供多种运行方式（命令行、Web 服务器、桌面应用）。

## 常用命令

```bash
# 启动 HTTP/WebSocket 服务器（默认端口 23110，WebSocket 23111）
npm run server

# 运行一次流量检查
npm run run

# Rollup 打包构建（输出到 dist，并复制到 electron-app 和 neu-app）
npm run rollup

# 运行自动化测试
npm test
```

**Electron 应用** (`apps/electron-app/`):
```bash
cd apps/electron-app
npm start          # 启动 Electron 应用
npm run build      # 构建 Windows 安装包
```

**Neutralinojs 应用** (`apps/neu-app/`):
```bash
cd apps/neu-app
npm run start      # 启动 Neutralinojs 应用
npm run build      # 构建应用
npm run update     # 更新 Neutralinojs 二进制文件
```

## 核心架构

```
根目录/
├── server.js         # HTTP 服务器 + WebSocket + 配置 API
├── app.js            # 服务器入口（包装 flowServer）
├── rollup.config.mjs # 打包配置
├── index.html        # 前端界面
├── settings.html     # 配置管理界面
└── url.txt           # API URL 配置文件

src/                  # 核心模块
├── config.js         # 配置加载/保存、验证
├── api.js            # HTTP 请求封装
├── scheduler.js      # 定时任务调度器
├── dataStore.js      # 数据存储（按配置隔离）
├── utils.js          # 工具函数导出（API、健康度、托盘状态）
└── panels/           # 面板解析器
    ├── registry.js   # 面板注册中心 + 健康度计算 + 托盘状态工具
    ├── traffic.js    # 流量面板
    ├── model-remain.js # 模型配额面板
    ├── simple.js     # 简单面板
    └── custom.js     # 自定义面板

data/                 # 数据存储目录（按 configId 隔离）
└── [configId]/
    ├── current.json     # 当前数据
    ├── history.json     # 历史记录
    ├── daily-YYYYMM.json # 每日数据
    └── daily-recent.json # 最近 30 天数据
```

**数据流**: `Scheduler` 按配置定时获取数据 → `PanelRegistry` 解析 → `DataStore` 存储 → `server.js` 通过 WebSocket 通知前端刷新

## 面板类型

- **traffic**: 流量监控面板（used, limit, dailyDelta, health）
- **model-remain**: 模型配额面板（多模型列表及健康度）
- **simple**: 简单数值面板
- **custom**: 自定义模板面板

## 关键模块

| 文件 | 职责 |
|------|------|
| [src/scheduler.js](src/scheduler.js) | 多配置独立定时任务调度，支持手动刷新 |
| [src/config.js](src/config.js) | 配置 CRUD、验证、兼容 url.txt 模式 |
| [src/panels/registry.js](src/panels/registry.js) | 面板注册、流量/模型健康度计算、托盘状态工具 |
| [src/utils.js](src/utils.js) | 工具函数导出（API 请求、格式化、健康度计算、托盘状态） |

## 配置说明

**API URL 优先级**: `-url` 参数 > `url.txt` 文件 > 默认值

**配置结构** (`data/config.json`):
```json
{
  "configs": [{
    "id": "uuid",
    "name": "配置名称",
    "enabled": true,
    "interval": 30,        // 分钟
    "request": { method, url, headers, body },
    "panel": "traffic",    // 面板类型
    "panelData": { fields: {...} }
  }]
}
```

## OpenSpec 工作流

大型变更使用 OpenSpec 规范管理：
1. 创建提案: `openspec proposal new <change-id>`
2. 验证提案: `openspec validate <change-id> --strict`
3. 实现完成后归档: `openspec archive <change-id>`

参考 `@/openspec/AGENTS.md` 了解更多。
