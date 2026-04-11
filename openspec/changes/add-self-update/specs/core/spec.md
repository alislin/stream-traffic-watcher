## ADDED Requirements

### Requirement: 版本号自动更新

正式打包前 SHALL 自动更新版本号，并将版本同步到 electron-app 和 neu-app 项目。

#### Scenario: 解析当前版本号

- **WHEN** 执行版本号更新脚本
- **THEN** 从根目录 package.json 读取当前 version
- **THEN** 解析版本号格式：`主版本号.日期.流水号`
- **THEN** 示例：`2.0.0.20251230.001`
  - 主版本号：`2.0.0`
  - 日期：`20251230`
  - 流水号：`001`

#### Scenario: 生成新版本号

- **WHEN** 当前日期与版本日期相同
- **THEN** 流水号加 1（001 → 002 → ... → 999）
- **WHEN** 当前日期与版本日期不同
- **THEN** 流水号重置为 001
- **THEN** 日期更新为当前日期

#### Scenario: 同步版本到子项目

- **WHEN** 新版本号生成后
- **THEN** 更新根目录 `package.json` 的 version 字段
- **THEN** 更新 `apps/electron-app/package.json` 的 version 字段
- **THEN** 更新 `apps/neu-app/package.json` 的 version 字段
- **THEN** 同步更新三个文件的 appVersion（如果有）

#### Scenario: 记录版本历史

- **WHEN** 版本号更新后
- **THEN** 读取 `version-history.json`（若不存在则创建）
- **THEN** 添加新版本记录： `{ "version": "...", "time": "ISO时间" }`
- **THEN** 保存到 `version-history.json`

---

### Requirement: 版本信息存储

应用 SHALL 使用独立的 `version.json` 文件存储版本信息，用于运行时读取当前版本。

#### Scenario: 版本信息文件位置

- **WHEN** Electron 应用打包后
- **THEN** 版本信息存储在 `resources/version.json`
- **WHEN** Node.js 直接运行
- **THEN** 版本信息存储在 `version.json`

#### Scenario: 版本信息文件格式

- **WHEN** 读取 version.json
- **THEN** 文件内容为 JSON 格式：
  ```json
  {
    "appName": "stream-traffic-watcher",
    "version": "2.0.0.20251230.001"
  }
  ```

#### Scenario: 生成版本信息文件

- **WHEN** 构建脚本执行时
- **THEN** 从 package.json 读取 version
- **THEN** 生成 version.json 文件
- **THEN** 对于 Electron 应用，复制到 resources 目录

---

### Requirement: 启动时升级检测

应用启动时 SHALL 执行升级方法检测更新。

#### Scenario: 加载当前版本

- **WHEN** 应用启动
- **THEN** 根据运行环境确定 version.json 位置
- **THEN** 读取并解析 version.json
- **THEN** 提取 appName 和 version 字段

#### Scenario: 执行升级检测

- **WHEN** 当前版本加载完成
- **THEN** 调用 `checkAndPerformUpdate()` 函数
- **THEN** 函数返回 `true` 表示执行更新（进程将退出）
- **THEN** 函数返回 `false` 表示无需更新（继续正常启动）

---

### Requirement: 运行中定时检查

应用运行中 SHALL 定时执行升级方法检测是否有更新。

#### Scenario: 定时检查更新

- **WHEN** 应用正常启动并进入运行状态
- **THEN** 设置定时器，每隔 10 分钟触发一次
- **THEN** 每次触发时调用 `checkAndPerformUpdate()`
- **THEN** 检测到新版本时立即触发更新流程

---

### Requirement: 升级方法

升级方法 SHALL 检查更新文件并决定是否执行升级。

#### Scenario: 查找更新文件

- **WHEN** 执行升级方法
- **THEN** 扫描当前目录查找 `stream-traffic-watcher-*.update` 文件
- **THEN** 找到 update 文件后，查找同名 `.update.json` 文件
  - update 文件：`stream-traffic-watcher-2.0.0.20251230.001.update`
  - 校验文件：`stream-traffic-watcher.update.json`
- **THEN** 若缺少任一文件，返回 `false`（无需更新）

#### Scenario: 读取更新信息

- **WHEN** 找到更新文件对
- **THEN** 读取 `stream-traffic-watcher.update.json` 内容
- **THEN** 解析 JSON 获取：appName, version, fileName, checksum
- **THEN** 验证 appName 与当前应用匹配

#### Scenario: 对比版本号

- **WHEN** 更新信息读取完成
- **THEN** 使用语义化版本比较算法对比版本
- **THEN** 若更新版本 > 当前版本，继续升级流程
- **THEN** 若更新版本 <= 当前版本，返回 `false`（无需更新）

#### Scenario: 执行升级流程

- **WHEN** 确认需要升级（版本更高）
- **THEN** 调用 `_generateUpdateScript()` 生成 `update.bat`
- **THEN** 使用 `child_process.spawn('cmd.exe', ['/c', 'start', 'update.bat'])` 异步启动
- **THEN** 等待短暂延时后退出进程
  - Web/Node.js 模式：调用 `process.exit(0)`
  - Electron 模式：调用 `app.quit()`

---

### Requirement: 代理脚本生成

系统 SHALL 动态生成代理脚本 `update.bat`。

#### Scenario: 生成代理脚本内容

- **WHEN** `_generateUpdateScript()` 被调用
- **THEN** 生成批处理脚本，包含以下逻辑：
  1. 等待主进程退出（通过 tasklist 检测）
  2. 检查并创建备份（`<程序名>-<版本>.bak`）
  3. 复制新版本文件
  4. 删除自身脚本
  5. 启动新版本

#### Scenario: 等待主进程退出

- **WHEN** 代理脚本开始执行
- **THEN** 使用 `tasklist /FI "IMAGENAME eq xxx.exe"` 检测进程是否存在
- **THEN** 若进程存在，使用 `ping -n 3 127.0.0.1` 等待 3 秒后重试
- **THEN** 循环直到进程不存在

#### Scenario: 备份旧版本

- **WHEN** 主进程已退出
- **THEN** 检查备份文件是否存在：`stream-traffic-watcher-<当前版本>.bak`
- **THEN** 若不存在，执行 `copy stream-traffic-watcher.exe stream-traffic-watcher-<版本>.bak`
- **THEN** 若已存在，跳过备份步骤

#### Scenario: 复制新版本

- **WHEN** 备份完成（或已存在备份）
- **THEN** 执行 `copy stream-traffic-watcher-<新版本>.update stream-traffic-watcher.exe /Y`
- **THEN** 复制完成后删除 `update.bat` 自身（`del "%~f0"`）

#### Scenario: 启动新版本

- **WHEN** 文件复制完成
- **THEN** 执行 `start stream-traffic-watcher.exe` 启动新版本

---

### Requirement: 升级校验文件

更新程序 SHALL 使用 `.update.json` 文件验证更新文件的有效性。

#### Scenario: 校验文件格式

- **WHEN** 读取 `stream-traffic-watcher.update.json`
- **THEN** 文件内容为 JSON 格式：
  ```json
  {
    "appName": "stream-traffic-watcher",
    "version": "2.0.0.20251230.001",
    "fileName": "stream-traffic-watcher-2.0.0.20251230.001.update",
    "checksum": "a1b2c3d4e5f6..."
  }
  ```

#### Scenario: 验证文件完整性

- **WHEN** 读取 update 文件后
- **THEN** 使用 SHA256 算法计算文件哈希
- **THEN** 对比计算结果与 checksum 字段
- **THEN** 若不匹配，记录错误日志，返回验证失败

---

### Requirement: 升级文件生成脚本

构建时 SHALL 自动生成升级文件。

#### Scenario: 生成升级文件

- **WHEN** 执行 `scripts/create-update.js`
- **THEN** 从 package.json 读取当前 version
- **THEN** 复制最终生成的可执行文件为 `stream-traffic-watcher-<版本>.update`
- **THEN** 计算文件的 SHA256 校验和
- **THEN** 生成 `stream-traffic-watcher.update.json` 文件

---

### Requirement: 多入口集成更新检测

更新检测模块 SHALL 位于核心项目 `src/update.js`，Web 服务器和桌面应用统一调用。

#### Scenario: 核心模块导出

- **WHEN** 其他模块导入 `src/update.js`
- **THEN** 导出以下函数：
  - `checkAndPerformUpdate(exitFn?)` - 执行升级检测，可选传入退出函数
  - `startPeriodicCheck(exitFn, intervalMs)` - 启动定时检查，需传入退出函数

#### Scenario: Web 服务器模式启动检测

- **WHEN** 通过 `server.js` 或 `app.js` 启动 Web 服务器
- **THEN** 在创建 HTTP 服务器前调用 `checkAndPerformUpdate(process.exit)`
- **THEN** 若返回 `true` 则通过 `process.exit(0)` 退出

#### Scenario: Web 服务器模式定时检查

- **WHEN** Web 服务器正常启动并运行
- **THEN** 调用 `startPeriodicCheck(process.exit, 10 * 60 * 1000)`
- **THEN** 每次定时触发调用升级检测

#### Scenario: Electron 模式启动检测

- **WHEN** 通过 Electron 启动桌面应用
- **THEN** 在 app.whenReady() 后、创建窗口前调用 `checkAndPerformUpdate(app.quit)`
- **THEN** 若返回 `true` 则通过 `app.quit()` 退出（触发 will-quit 事件）

#### Scenario: Electron 模式定时检查

- **WHEN** Electron 应用窗口创建完成
- **THEN** 调用 `startPeriodicCheck(app.quit, 10 * 60 * 1000)`
- **THEN** 每次定时触发调用升级检测
- **THEN** `app.quit()` 前应保存应用状态

---

### Requirement: 版本号脚本单元测试

版本号更新脚本 SHALL 通过单元测试验证所有逻辑分支。

#### Scenario: 解析当前版本号

- **GIVEN** 当前版本为 `2.0.0.20251230.001`
- **WHEN** 调用 `parseVersion('2.0.0.20251230.001')`
- **THEN** 返回 `{ major: '2.0.0', date: '20251230', seq: '001' }`
- **THEN** 返回 `{ appVersion: '2.0.0', buildDate: '20251230', buildSeq: 1 }`

#### Scenario: 生成新版本号（同一天递增）

- **GIVEN** 当前版本为 `2.0.0.20251230.001`
- **WHEN** 调用 `incrementVersion('2.0.0.20251230.001')`
- **THEN** 返回 `2.0.0.20251230.002`

#### Scenario: 生成新版本号（日期变更重置）

- **GIVEN** 当前版本为 `2.0.0.20251230.099`，当前日期为 `20251231`
- **WHEN** 调用 `incrementVersion('2.0.0.20251230.099')`
- **THEN** 返回 `2.0.0.20251231.001`

#### Scenario: 同步版本到子项目

- **WHEN** 调用 `syncVersionToProjects('2.0.0.20251230.001')`
- **THEN** 根目录 package.json 的 version 字段更新为 `2.0.0.20251230.001`
- **THEN** apps/electron-app/package.json 的 version 字段更新为 `2.0.0.20251230.001`
- **THEN** apps/neu-app/package.json 的 version 字段更新为 `2.0.0.20251230.001`

#### Scenario: 记录版本历史

- **GIVEN** 版本历史为 `[{ "version": "2.0.0.20251229.001", "time": "..." }]`
- **WHEN** 调用 `recordVersionHistory('2.0.0.20251230.001')`
- **THEN** version-history.json 包含两条记录
- **THEN** 最新记录的 version 为 `2.0.0.20251230.001`

---

### Requirement: 更新检测模块单元测试

更新检测模块 SHALL 通过单元测试验证所有函数逻辑。

#### Scenario: 读取当前版本

- **GIVEN** 存在 version.json 内容为 `{ "appName": "test", "version": "1.0.0" }`
- **WHEN** 调用 `_readCurrentVersion()`
- **THEN** 返回 `{ appName: 'test', version: '1.0.0' }`

#### Scenario: 查找更新文件

- **GIVEN** 当前目录存在 `stream-traffic-watcher-2.0.0.20251230.001.update`
- **WHEN** 调用 `_findUpdateFiles()`
- **THEN** 返回 `stream-traffic-watcher-2.0.0.20251230.001.update`
- **THEN** 不匹配时返回 `null`

#### Scenario: 读取更新信息

- **GIVEN** 存在 stream-traffic-watcher.update.json 内容为：
  ```json
  {
    "appName": "stream-traffic-watcher",
    "version": "2.0.0.20251230.001",
    "fileName": "stream-traffic-watcher-2.0.0.20251230.001.update",
    "checksum": "abc123"
  }
  ```
- **WHEN** 调用 `_readUpdateInfo()`
- **THEN** 返回包含 appName, version, fileName, checksum 的对象
- **THEN** 文件不存在时抛出错误

#### Scenario: 对比版本号（新版本更高）

- **GIVEN** 当前版本 `1.0.0.20251229.001`，新版本 `2.0.0.20251230.001`
- **WHEN** 调用 `_compareVersion('1.0.0.20251229.001', '2.0.0.20251230.001')`
- **THEN** 返回 `true`（需要升级）

#### Scenario: 对比版本号（新版本更低）

- **GIVEN** 当前版本 `2.0.0.20251230.002`，新版本 `2.0.0.20251230.001`
- **WHEN** 调用 `_compareVersion('2.0.0.20251230.002', '2.0.0.20251230.001')`
- **THEN** 返回 `false`（不需要升级）

#### Scenario: 对比版本号（版本相同）

- **GIVEN** 当前版本 `2.0.0.20251230.001`，新版本 `2.0.0.20251230.001`
- **WHEN** 调用 `_compareVersion('2.0.0.20251230.001', '2.0.0.20251230.001')`
- **THEN** 返回 `false`（不需要升级）

#### Scenario: 生成代理脚本

- **WHEN** 调用 `_generateUpdateScript('1.0.0', '2.0.0')`
- **THEN** 生成包含正确版本号的 update.bat 内容
- **THEN** 脚本包含等待进程退出逻辑
- **THEN** 脚本包含备份逻辑
- **THEN** 脚本包含文件复制逻辑

#### Scenario: 执行升级流程

- **GIVEN** 升级检测返回 `true`
- **WHEN** 调用 `_performUpdate(exitFn)`
- **THEN** 生成 update.bat 文件
- **THEN** 启动 cmd.exe /c start update.bat
- **THEN** 调用 exitFn()

---

### Requirement: 升级脚本单元测试

升级文件生成脚本 SHALL 通过单元测试验证。

#### Scenario: 复制可执行文件

- **GIVEN** 存在 `dist/stream-traffic-watcher.exe`
- **WHEN** 调用 `createUpdatePackage()`
- **THEN** 生成 `stream-traffic-watcher-<版本>.update`
- **THEN** 文件大小与原始 exe 一致

#### Scenario: 生成校验文件

- **WHEN** 调用 `createUpdatePackage()`
- **THEN** 生成 `stream-traffic-watcher.update.json`
- **THEN** 包含正确的 appName, version, fileName
- **THEN** checksum 与实际文件 SHA256 匹配
