# Project Context

## Purpose

Stream Traffic Watcher 是一个流量监控应用程序，用于从 ISP（互联网服务提供商）的 API 获取网络带宽使用数据，并提供多种运行方式：

- **命令行模式**: 直接运行获取并显示流量数据
- **Web 服务器模式**: 提供 HTTP 服务和 WebSocket 实时推送
- **桌面应用模式**: Electron 或 Neutralinojs 打包的托盘应用

主要功能包括：
- 监控月度流量配额使用情况
- 计算每日流量消耗
- 可视化展示最近 30 天使用趋势
- 实时数据更新和推送

## Tech Stack

- **运行时**: Node.js (ES Modules)
- **核心依赖**:
  - `node-fetch` - HTTP 请求
  - `node-cron` - 定时任务调度
  - `ws` - WebSocket 服务器
- **前端**: 原生 HTML/CSS/JavaScript + Chart.js 可视化图表
- **桌面框架**:
  - `Electron 35.x` - 完整功能桌面应用（带系统托盘图标）
  - `Neutralinojs` - 轻量级跨平台桌面应用
- **打包工具**: Rollup 4.x

## Project Conventions

### Code Style

- 使用 ES Modules (`import`/`export`) 模块系统
- 文件顶部使用 BOM-free UTF-8 编码
- 使用 `node:` 前缀导入 Node.js 内置模块
- 常量使用全大写命名（ camelCase 不适用）
- 函数使用小驼峰命名（camelCase）

### Architecture Patterns

**数据流架构**:
```
API → flowCheck.js → data/data.json → server.js → WebSocket → 前端刷新
                    ↘ data/daily-data.json
```

**运行模式优先级**:
- API URL: `-url` 命令行参数 > `url.txt` 文件 > 默认值
- 数据路径: `url_opt.dataPath` 参数 > 默认 `data/` 目录

**定时任务**: 每 30 分钟自动获取更新数据（通过 node-cron）

### Testing Strategy

当前项目没有正式的测试套件，所有功能通过手动验证。

### Git Workflow

- 主分支: `master`
- 提交信息使用中文描述
- 遵循 conventional commits 风格

## Domain Context

**流量数据字段说明**:
- `bw_counter_b` - 当前已使用的流量（字节）
- `monthly_bw_limit_b` - 月度流量限制（字节）
- `bw_reset_day_of_month` - 流量重置日（每月几号）

**时区处理**: 所有时间使用 `Asia/Shanghai` 时区

## Important Constraints

- 前端依赖 CDN（Font Awesome、Chart.js）需要网络连接
- Neutralinojs 后端扩展功能有限
- Electron 构建仅支持 Windows/macOS/Linux 目标平台

## External Dependencies

- **外部 API**: ISP 提供的流量统计接口（返回 JSON 格式数据）
- **CDN 资源**:
  - Font Awesome 6.0 (图标)
  - Chart.js (图表渲染)
  - jsDelivr CDN
