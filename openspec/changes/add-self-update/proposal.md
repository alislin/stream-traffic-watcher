# Change: 应用自更新机制

## Why

当前应用更新需要用户手动下载替换，缺乏自动化更新能力。需要实现一套完整的自更新机制：包括版本号管理、运行中更新检测、自动替换和启动新版本。

## What Changes

### 1. 版本号管理

| 功能 | 说明 |
|------|------|
| 格式 | `主版本号.日期.流水号`，如 `2.0.0.20251230.001` |
| 自动递增 | 同一天内多次发布自动增加流水号 |
| 同步 | 版本号自动同步到根目录、electron-app、neu-app 三个 package.json |
| 历史记录 | 记录版本变更历史到 `version-history.json` |

### 2. 启动流程

```
应用启动
  │
  ├─ 加载 version.json 获取当前版本号
  │
  ├─ 执行 checkAndPerformUpdate() 升级检测
  │   │
  │   ├─ 查找 stream-traffic-watcher-*.update 文件
  │   │
  │   ├─ 读取 stream-traffic-watcher.update.json
  │   │
  │   └─ 对比版本号
  │       ├─ 新版本更高 → 生成 update.bat，启动代理，退出进程
  │       └─ 版本不更高 → 继续正常启动
  │
  └─ 正常启动应用
       │
       └─ 启动后每 30 分钟定时检查更新
```

### 3. 升级文件

| 文件 | 说明 |
|------|------|
| `stream-traffic-watcher-<版本号>.update` | 新版本可执行文件 |
| `stream-traffic-watcher.update.json` | 升级校验信息文件 |

**stream-traffic-watcher.update.json 格式：**
```json
{
  "appName": "stream-traffic-watcher",
  "version": "2.0.0.20251230.001",
  "fileName": "stream-traffic-watcher-2.0.0.20251230.001.update",
  "checksum": "sha256_of_update_file"
}
```

### 4. 代理脚本 (update.bat)

```batch
@echo off
setlocal

set "APP_NAME=stream-traffic-watcher"
set "OLD_VERSION=2.0.0.20251229.001"
set "NEW_VERSION=2.0.0.20251230.001"

:wait
tasklist /FI "IMAGENAME eq %APP_NAME%.exe" 2>NUL | find /I /N "%APP_NAME%.exe">NUL
if "%ERRORLEVEL%"=="0" (
    ping -n 3 127.0.0.1 >NUL
    goto wait
)

if not exist "%APP_NAME%-%OLD_VERSION%.bak" (
    copy "%APP_NAME%.exe" "%APP_NAME%-%OLD_VERSION%.bak"
)

copy "%APP_NAME%-%NEW_VERSION%.update" "%APP_NAME%.exe" /Y

del "%~f0"
endlocal
exit /b 0
```

### 5. 版本信息存储

| 场景 | 文件位置 |
|------|----------|
| Electron 打包后 | `resources/version.json` |
| Node.js 直接运行 | `version.json` |

**version.json 格式：**
```json
{
  "appName": "stream-traffic-watcher",
  "version": "2.0.0.20251230.001"
}
```

## Impact

- Affected specs: `core`
- Affected code:
  - `scripts/increment-version.js` - 版本号自动更新脚本
  - `scripts/create-update.js` - 升级文件生成脚本
  - `scripts/generate-version-json.js` - 版本信息文件生成
  - `src/update.js` - 更新检测模块（核心，所有模式共用）
  - `app.js` - 集成 update 模块，启动检测 + 定时检查
  - `server.js` - 集成 update 模块，启动检测 + 定时检查
  - `apps/electron-app/main.js` - 集成 update 模块，传入 app.quit 退出函数

**注意**：Electron 应用不重复实现更新逻辑，统一调用核心 `src/update.js` 模块，通过传入 `app.quit` 作为退出函数实现优雅退出。
