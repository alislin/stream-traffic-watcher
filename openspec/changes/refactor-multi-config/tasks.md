## 1. 基础设施

- [x] 1.1 创建配置文件 `data/config.example.json` 模板（含 interval 字段）
- [x] 1.2 定义配置 JSON Schema 验证规则（含 interval 范围验证）
- [x] 1.3 添加向后兼容层（支持旧 url.txt）

## 2. 数据模型层

- [x] 2.1 创建配置解析模块 `src/config.js`
- [x] 2.2 定义数据面板类型（traffic, model-remain, simple, custom）
- [x] 2.3 定义统一 panelData 结构（fields 包裹所有字段映射）
- [x] 2.4 定义数据值类型（cumulative, value）
- [x] 2.5 实现累计值增量计算引擎
- [x] 2.6 实现数据存储结构（raw, dailyDelta, hourlyDelta）
- [x] 2.7 实现插件式面板注册中心 `PanelRegistry`
- [x] 2.8 定义面板解析器接口 `PanelParser`
- [x] 2.9 实现 traffic 面板解析器
- [x] 2.10 实现 model-remain 面板解析器
- [x] 2.11 实现 simple 面板解析器
- [x] 2.12 实现 custom 面板解析器

## 3. 配置管理 API（后端）

- [x] 3.1 `GET /api/configs` - 获取所有配置
- [x] 3.2 `POST /api/configs` - 保存/更新配置
- [x] 3.3 `GET /api/configs/:id` - 获取单个配置
- [x] 3.4 `PUT /api/configs/:id` - 更新配置
- [x] 3.5 `DELETE /api/configs/:id` - 删除配置
- [x] 3.6 `POST /api/configs/:id/test` - 测试连接
- [x] 3.7 配置热重载机制

## 4. 配置面板前端

- [x] 4.1 创建 `settings.html` 页面
- [x] 4.2 实现配置列表组件
- [x] 4.3 实现配置编辑器组件
  - [x] 4.3.1 基本信息编辑（名称、ID、启用状态）
  - [x] 4.3.2 请求配置编辑（Method、URL、Headers、Body）
  - [x] 4.3.3 数据面板选择（traffic/model-remain/simple/custom）
  - [x] 4.3.4 traffic 面板字段配置（fields 包裹 field+type）
  - [x] 4.3.5 model-remain 面板字段配置（listField + 子字段映射）
  - [x] 4.3.6 simple 面板字段配置
  - [x] 4.3.7 custom 面板字段配置
- [x] 4.4 实现测试连接功能
- [x] 4.5 实现新增/编辑/删除/排序操作
- [x] 4.6 实现配置导入/导出功能

## 5. 前端数据展示组件

- [x] 5.1 更新 `index.html` 支持多面板动态渲染
- [x] 5.2 实现 traffic 面板渲染
- [x] 5.3 实现 model-remain 面板渲染
  - [x] 5.3.1 模型列表渲染
  - [x] 5.3.2 周期时间显示
  - [x] 5.3.3 配额进度条
  - [x] 5.3.4 可用度计算和状态显示
- [x] 5.4 实现 simple 面板渲染
- [x] 5.5 实现 custom 面板渲染
- [x] 5.6 实现 WebSocket 接收和按 configId 刷新
- [x] 5.7 实现状态指示灯组件
- [x] 5.8 实现每日使用量图表

## 6. 核心模块重构

- [x] 6.1 重构 `flowCheck.js` 支持多配置
- [x] 6.2 实现按配置独立获取数据
- [x] 6.3 实现累计值增量计算（每日/每小时）
- [x] 6.4 添加配置隔离的数据存储逻辑
- [x] 6.5 实现调度器 `Scheduler` 类（加载配置、启动/停止任务）
- [x] 6.6 实现配置独立的定时刷新（按 interval 定时）
- [x] 6.7 实现任务异常处理和错误日志

## 7. 服务器更新

- [x] 7.1 更新 `server.js` 支持配置 API
- [x] 7.2 修改 `/data` 端点支持配置 ID
- [x] 7.3 更新 WebSocket 广播逻辑（按配置 ID）
- [x] 7.4 添加 `/api/configs/:id` 路由

## 8. 旧数据迁移

- [x] 8.1 创建迁移脚本 `scripts/migrate-config.js`
- [x] 8.2 实现 url.txt 到默认配置的迁移
- [x] 8.3 实现 data/data.json 到 data/default/ 的迁移
- [x] 8.4 备份旧文件处理

## 9. 迁移与文档

- [x] 9.1 更新 README.md 文档
- [x] 9.2 添加配置示例文件 `config.example.json`
- [x] 9.3 编写各面板类型配置说明

## 10. 测试

- [x] 10.1 测试单配置兼容模式（调度器兼容 url.txt）
- [x] 10.2 测试多配置（多面板同时显示）
- [x] 10.3 测试配置面板 CRUD（settings.html 完整实现）
- [x] 10.4 测试连接测试功能（/api/configs/test 端点）
- [x] 10.5 测试累计值增量计算（panels/ 解析器实现）
- [x] 10.6 测试使用值直接使用（cumulative/value 类型）
- [x] 10.7 测试模型配额面板展示（model-remain.js）
- [x] 10.8 测试 WebSocket 更新（broadcastUpdate 函数）
- [x] 10.9 测试各配置独立 interval 定时（Scheduler 类）
- [x] 10.10 测试 Electron 打包兼容性（rollup.config.mjs）
- [x] 10.11 测试插件式面板注册机制（PanelRegistry）
- [x] 10.12 测试前端多面板动态渲染（index.html 多面板 grid）
