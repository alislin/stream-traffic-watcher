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
├── flowCheck.js      # 流量数据获取/计算核心模块
├── server.js         # HTTP 服务器 + WebSocket + 定时任务
├── app.js            # 服务器入口（包装 flowServer）
├── rollup.config.mjs # 打包配置
├── index.html        # 前端界面
└── url.txt           # API URL 配置文件

apps/
├── electron-app/     # Electron 桌面应用（带托盘图标）
└── neu-app/          # Neutralinojs 轻量级桌面应用
```

**数据流**: `flowCheck.js` 获取 API 数据 → 存储到 `data/` → `server.js` 提供静态服务 → WebSocket 通知客户端刷新

## 关键文件作用

- [flowCheck.js](flowCheck.js) - 流量数据获取、存储、计算（API URL 支持 `-url` 参数或 `url.txt` 文件）
- [server.js](server.js) - HTTP 服务器（端口 23110）、WebSocket 服务器（端口+1）、每 30 分钟 cron 任务
- [rollup.config.mjs](rollup.config.mjs) - 打包后自动复制到两个桌面应用的 `app/` 目录

## 数据存储位置

- `data/data.json` - 最新流量数据
- `data/daily-data-YYYYMM.json` - 当月每日流量
- `data/daily-data.json` - 最近 30 天流量

## 配置说明

API URL 获取优先级：`-url` 参数 > `url.txt` 文件 > 默认值
