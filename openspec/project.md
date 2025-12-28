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
- **多配置支持**: 同时监控多个 API 端点
- **健康度计算**: 智能评估流量/配额使用状态

## Tech Stack

- **运行时**: Node.js (ES Modules)
- **核心依赖**:
  - `node-fetch` 3.3.2 - HTTP 请求
  - `node-cron` 3.0.3 - 定时任务调度
  - `ws` 8.18.1 - WebSocket 服务器
  - `rollup` 4.40.0 - 打包构建
- **前端**: 原生 HTML/CSS/JavaScript + Chart.js 可视化图表
- **桌面框架**:
  - `Electron 35.1.5` - 完整功能桌面应用（带系统托盘图标）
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

**多配置数据流架构**:
```
Scheduler (按配置独立调度)
    ↓
API Request → Panel Parser (解析面板类型)
    ↓
DataStore (按 configId 隔离存储)
    ↓
server.js → WebSocket → 前端刷新
```

**运行模式优先级**:
- API URL: `-url` 命令行参数 > `url.txt` 文件 > 默认值
- 数据路径: `url_opt.dataPath` 参数 > 默认 `data/` 目录

**定时任务**: 每配置独立调度（默认 30 分钟间隔）

### Testing Strategy

- 使用 `npm test` 运行自动化测试
- 测试覆盖核心功能验证

### Git Workflow

- 主分支: `master`
- 提交信息使用中文描述
- 遵循 conventional commits 风格

## Domain Context

**流量数据字段说明**:
- `bw_counter_b` - 当前已使用的流量（字节）
- `monthly_bw_limit_b` - 月度流量限制（字节）
- `bw_reset_day_of_month` - 流量重置日（每月几号）

**健康度状态分类**:
- 流量面板: 危急(<0%)、偏低、正常、充足、充裕、非常充裕、极度充裕
- 模型配额: 5 小时周期重置检测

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
