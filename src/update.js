import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const APP_NAME = 'stream-traffic-watcher';

/**
 * 确定 version.json 文件路径
 * @param {boolean} isElectron - 是否为 Electron 环境
 * @returns {string} version.json 文件路径
 */
export function _getVersionFilePath(isElectron = false) {
    if (isElectron && process.resourcesPath) {
        const electronPath = path.join(process.resourcesPath, 'app', 'version.json');
        // 检查文件是否存在
        if (fs.existsSync(electronPath)) {
            return electronPath;
        }
    }
    // 回退到当前文件所在目录
    return path.join(__dirname, '..', 'version.json');
}

/**
 * 读取并解析当前版本
 * @param {boolean} isElectron - 是否为 Electron 环境
 * @returns {{ appName: string, version: string } | null}
 */
export function _readCurrentVersion(isElectron = false) {
    const versionPath = _getVersionFilePath(isElectron);

    if (!fs.existsSync(versionPath)) {
        console.log(`版本文件不存在: ${versionPath}`);
        return null;
    }

    try {
        const content = fs.readFileSync(versionPath, 'utf-8');
        const data = JSON.parse(content);
        return {
            appName: data.appName,
            version: data.version
        };
    } catch (error) {
        console.error(`读取版本文件失败: ${error.message}`);
        return null;
    }
}

/**
 * 查找更新文件
 * @returns {string | null} 更新文件名
 */
export function _findUpdateFiles() {
    const dir = process.cwd();
    const files = fs.readdirSync(dir);

    // 查找 stream-traffic-watcher-*.update 文件
    const updatePattern = new RegExp(`^${APP_NAME}-\\d+\\.\\d+\\.\\d+\\.\\d{8}\\.\\d{3}\\.update$`);

    for (const file of files) {
        if (updatePattern.test(file)) {
            return file;
        }
    }

    return null;
}

/**
 * 读取更新信息文件
 * @param {string} updateFileName - 更新文件名
 * @param {string} [dir] - 可选目录，默认使用 process.cwd()
 * @returns {{ appName: string, version: string, fileName: string, checksum: string } | null}
 */
export function _readUpdateInfo(updateFileName, dir = null) {
    const infoFile = `${APP_NAME}.update.json`;
    const infoPath = path.join(dir || process.cwd(), infoFile);

    if (!fs.existsSync(infoPath)) {
        console.log(`更新信息文件不存在: ${infoPath}`);
        return null;
    }

    try {
        const content = fs.readFileSync(infoPath, 'utf-8');
        const data = JSON.parse(content);
        return {
            appName: data.appName,
            version: data.version,
            fileName: data.fileName,
            checksum: data.checksum
        };
    } catch (error) {
        console.error(`读取更新信息文件失败: ${error.message}`);
        return null;
    }
}

/**
 * 解析版本号
 * @param {string} version - 版本号
 * @returns {{ appVersion: string, buildDate: string, buildSeq: number } | null}
 */
function _parseVersion(version) {
    if (!version || typeof version !== 'string') {
        return null;
    }

    // 格式: 主版本号.次版本号.修订号.日期.流水号，如 2.0.0.20251230.001
    const parts = version.split('.');
    if (parts.length !== 5) {
        return null;
    }

    const [major, minor, patch, buildDate, buildSeqStr] = parts;
    const appVersion = `${major}.${minor}.${patch}`;

    // 验证日期格式 (8位数字)
    if (buildDate.length !== 8 || isNaN(parseInt(buildDate, 10))) {
        return null;
    }

    // 解析流水号
    const buildSeq = parseInt(buildSeqStr, 10);
    if (isNaN(buildSeq)) {
        return null;
    }

    return { appVersion, buildDate, buildSeq };
}

/**
 * 对比版本号
 * @param {string} currentVersion - 当前版本
 * @param {string} newVersion - 新版本
 * @returns {boolean} true 表示新版本更高，需要升级
 */
export function _compareVersion(currentVersion, newVersion) {
    const current = _parseVersion(currentVersion);
    const target = _parseVersion(newVersion);

    if (!current || !target) {
        return false;
    }

    // 比较主版本号
    const currentAppParts = current.appVersion.split('.').map(Number);
    const targetAppParts = target.appVersion.split('.').map(Number);

    for (let i = 0; i < 3; i++) {
        if (targetAppParts[i] > currentAppParts[i]) {
            return true;
        }
        if (targetAppParts[i] < currentAppParts[i]) {
            return false;
        }
    }

    // 主版本号相同，比较日期
    if (target.buildDate > current.buildDate) {
        return true;
    }
    if (target.buildDate < current.buildDate) {
        return false;
    }

    // 日期相同，比较流水号
    return target.buildSeq > current.buildSeq;
}

/**
 * 生成 update.bat 代理脚本
 * @param {string} currentVersion - 当前版本
 * @param {string} newVersion - 新版本
 * @returns {string} 脚本内容
 */
export function _generateUpdateScript(currentVersion, newVersion) {
    return `@echo off
setlocal

set "APP_NAME=${APP_NAME}"
set "OLD_VERSION=${currentVersion}"
set "NEW_VERSION=${newVersion}"

:wait
tasklist /FI "IMAGENAME eq %APP_NAME%.exe" 2^NUL ^| find /I /N "%APP_NAME%.exe"^>NUL
if "%ERRORLEVEL%"=="0" (
    ping -n 3 127.0.0.1 ^>NUL
    goto wait
)

if not exist "%APP_NAME%-%OLD_VERSION%.bak" (
    copy "%APP_NAME%.exe" "%APP_NAME%-%OLD_VERSION%.bak" ^>NUL
)

copy "%APP_NAME%-%NEW_VERSION%.update" "%APP_NAME%.exe" /Y ^>NUL

del "%~f0"
endlocal
exit /b 0`;
}

/**
 * 计算文件的 SHA256 校验和
 * @param {string} filePath - 文件路径
 * @returns {string} SHA256 哈希值
 */
function _calculateChecksum(filePath) {
    const content = fs.readFileSync(filePath);
    return createHash('sha256').update(content).digest('hex');
}

/**
 * 执行更新
 * @param {Function} exitFn - 退出函数
 * @param {string} currentVersion - 当前版本
 * @param {string} newVersion - 新版本
 * @returns {boolean} 是否执行了更新
 */
export async function _performUpdate(exitFn, currentVersion, newVersion) {
    const script = _generateUpdateScript(currentVersion, newVersion);
    const scriptPath = path.join(process.cwd(), 'update.bat');

    fs.writeFileSync(scriptPath, script, 'utf-8');
    console.log(`更新脚本已生成: ${scriptPath}`);

    // 异步启动更新脚本
    spawn('cmd.exe', ['/c', 'start', 'update.bat'], {
        detached: true,
        stdio: 'ignore'
    });

    // 等待短暂延时后退出
    setTimeout(() => {
        if (exitFn) {
            exitFn(0);
        } else {
            process.exit(0);
        }
    }, 1000);

    return true;
}

/**
 * 检查并执行更新
 * @param {Function} [exitFn] - 可选的退出函数（process.exit 或 app.quit）
 * @param {boolean} [isElectron] - 是否为 Electron 环境
 * @returns {Promise<boolean>} true 表示执行了更新（进程将退出），false 表示无需更新
 */
export async function checkAndPerformUpdate(exitFn = null, isElectron = false) {
    console.log('开始检查更新...');

    // 读取当前版本
    const currentVersionInfo = _readCurrentVersion(isElectron);
    if (!currentVersionInfo) {
        console.log('无法读取当前版本，跳过更新检查');
        return false;
    }

    const { appName, version: currentVersion } = currentVersionInfo;
    console.log(`当前版本: ${currentVersion}`);

    // 查找更新文件
    const updateFileName = _findUpdateFiles();
    if (!updateFileName) {
        console.log('未找到更新文件');
        return false;
    }
    console.log(`找到更新文件: ${updateFileName}`);

    // 读取更新信息
    const updateInfo = _readUpdateInfo(updateFileName);
    if (!updateInfo) {
        console.log('无法读取更新信息，跳过更新');
        return false;
    }

    // 验证应用名称
    if (updateInfo.appName !== appName) {
        console.log(`应用名称不匹配，跳过更新`);
        return false;
    }

    // 验证校验和
    const updateFilePath = path.join(process.cwd(), updateFileName);
    const calculatedChecksum = _calculateChecksum(updateFilePath);
    if (calculatedChecksum !== updateInfo.checksum) {
        console.log(`校验和不匹配，跳过更新`);
        console.log(`期望: ${updateInfo.checksum}`);
        console.log(`实际: ${calculatedChecksum}`);
        return false;
    }
    console.log('校验和验证通过');

    // 对比版本号
    const needUpdate = _compareVersion(currentVersion, updateInfo.version);
    if (!needUpdate) {
        console.log('当前版本已是最新，无需更新');
        return false;
    }

    console.log(`检测到新版本: ${updateInfo.version}`);

    // 执行更新
    return await _performUpdate(exitFn, currentVersion, updateInfo.version);
}

/**
 * 启动定时更新检查
 * @param {Function} exitFn - 退出函数
 * @param {number} intervalMs - 检查间隔（毫秒）
 * @param {boolean} [isElectron] - 是否为 Electron 环境
 * @returns {NodeJS.Timer} 定时器 ID
 */
export function startPeriodicCheck(exitFn, intervalMs, isElectron = false) {
    console.log(`启动定时更新检查，间隔: ${intervalMs / 1000 / 60} 分钟`);

    const timer = setInterval(async () => {
        try {
            await checkAndPerformUpdate(exitFn, isElectron);
        } catch (error) {
            console.error(`更新检查出错: ${error.message}`);
        }
    }, intervalMs);

    return timer;
}
