## 1. 版本号自动更新脚本

- [x] 1.1 创建 `scripts/increment-version.js`
- [x] 1.2 解析当前版本号，提取主版本号、日期、流水号
- [x] 1.3 根据日期判断是否需要重置流水号
- [x] 1.4 生成新版本号（流水号递增或重置）
- [x] 1.5 更新根目录 `package.json` version
- [x] 1.6 更新 `apps/electron-app/package.json` version
- [x] 1.7 更新 `apps/neu-app/package.json` version
- [x] 1.8 记录版本历史到 `version-history.json`

## 2. 版本信息文件

- [x] 2.1 创建 `scripts/generate-version-json.js`
- [x] 2.2 从 package.json 读取 version
- [x] 2.3 生成 version.json 文件
- [ ] 2.4 集成到构建流程（rollup 或 electron-builder 后）

## 3. 更新检测模块（核心）

- [x] 3.1 创建 `src/update.js`
- [x] 3.2 `_getVersionFilePath()` - 确定 version.json 路径
- [x] 3.3 `_readCurrentVersion()` - 读取并解析 version.json
- [x] 3.4 `_findUpdateFiles()` - 查找 `stream-traffic-watcher-*.update`
- [x] 3.5 `_readUpdateInfo()` - 读取 `stream-traffic-watcher.update.json`
- [x] 3.6 `_compareVersion()` - 语义化版本比较
- [x] 3.7 `_generateUpdateScript(oldVersion, newVersion)` - 生成 update.bat
- [x] 3.8 `_performUpdate(exitFn)` - 执行升级，调用 exitFn 退出
- [x] 3.9 `checkAndPerformUpdate(exitFn?)` - 主入口函数，可选传入退出函数
- [x] 3.10 `startPeriodicCheck(exitFn, intervalMs)` - 启动定时检查

## 4. Web 服务器入口集成

- [x] 4.1 修改 `app.js`
  - [x] 导入 update 模块
  - [x] 在服务器启动前调用 `checkAndPerformUpdate(process.exit)`
  - [x] 正常启动后调用 `startPeriodicCheck(process.exit, 10 * 60 * 1000)`

- [x] 4.2 修改 `server.js`
  - [x] 导入 update 模块
  - [x] 在服务器启动前调用 `checkAndPerformUpdate(process.exit)`
  - [x] 正常启动后调用 `startPeriodicCheck(process.exit, 10 * 60 * 1000)`

## 5. Electron 应用集成

- [x] 5.1 修改 `apps/electron-app/electron-starter.js`
  - [x] 导入 update 模块（从核心项目）
  - [x] 在 app.whenReady() 后、createWindow() 前调用 `checkAndPerformUpdate(app.quit)`
  - [x] 窗口创建后调用 `startPeriodicCheck(app.quit, 10 * 60 * 1000)`
  - [ ] 5.2 在 will-quit 事件中保存应用状态

## 6. 升级文件生成脚本

- [x] 6.1 创建 `scripts/create-update.js`
- [x] 6.2 从 package.json 读取 version
- [x] 6.3 复制最终生成的可执行文件为 `stream-traffic-watcher-<版本>.update`
- [x] 6.4 计算 SHA256 校验和
- [x] 6.5 生成 `stream-traffic-watcher.update.json`
- [ ] 6.6 集成到 npm scripts（如 `npm run create-update`）

## 7. 单元测试

- [x] 7.1 创建 `test/update-version.test.js`
  - [x] 7.1.1 测试 parseVersion() 解析版本号
  - [x] 7.1.2 测试 incrementVersion() 同一天递增
  - [x] 7.1.3 测试 incrementVersion() 日期变更重置
  - [ ] 7.1.4 测试 syncVersionToProjects() 同步版本
  - [ ] 7.1.5 测试 recordVersionHistory() 记录历史

- [x] 7.2 创建 `test/update-detection.test.js`
  - [x] 7.2.1 测试 _readCurrentVersion() 读取版本
  - [x] 7.2.2 测试 _findUpdateFiles() 查找更新文件
  - [x] 7.2.3 测试 _readUpdateInfo() 读取更新信息
  - [x] 7.2.4 测试 _compareVersion() 版本比较
  - [x] 7.2.5 测试 _generateUpdateScript() 生成代理脚本
  - [ ] 7.2.6 测试 _performUpdate() 执行升级

- [x] 7.3 创建 `test/create-update.test.js`
  - [x] 7.3.1 测试复制可执行文件
  - [x] 7.3.2 测试生成校验文件
  - [x] 7.3.3 测试 SHA256 校验和计算

## 8. 集成测试

- [ ] 8.1 测试 Web 服务器模式集成
- [ ] 8.2 测试 Electron 模式集成（验证 app.quit 退出）
- [ ] 8.3 完整升级流程端到端测试
