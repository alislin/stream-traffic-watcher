import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 解析版本号
 * @param {string} version - 版本号格式: 主版本号.次版本号.修订号.日期.流水号，如 2.0.0.20251230.001
 * @returns {{ appVersion: string, buildDate: string, buildSeq: number } | null}
 */
export function parseVersion(version) {
    if (!version || typeof version !== 'string') {
        return null;
    }

    const parts = version.split('.');
    // 支持三种格式:
    // 1. 旧格式: 2.0.0 (3部分)
    // 2. 合并格式: 2.0.0.20251230001 (4部分，但日期和流水号合并)
    // 3. 分隔格式: 2.0.0.20251230.001 (5部分，日期和流水号分开)
    if (parts.length === 3) {
        // 旧格式，返回 null 表示需要初始化
        return null;
    }

    if (parts.length === 5) {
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

        return {
            appVersion,
            buildDate,
            buildSeq
        };
    }

    return null;
}

/**
 * 检查是否为旧格式版本号（只有3部分）
 * @param {string} version - 版本号
 * @returns {boolean}
 */
function isOldVersionFormat(version) {
    const parts = version.split('.');
    return parts.length === 3;
}

/**
 * 生成新版本号
 * @param {string} currentVersion - 当前版本号
 * @returns {string} 新版本号
 */
export function incrementVersion(currentVersion) {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    // 处理旧格式版本号（初始化为新格式）
    if (isOldVersionFormat(currentVersion)) {
        console.log(`检测到旧格式版本号，自动初始化为新格式`);
        return `${currentVersion}.${today}.001`;
    }

    const parsed = parseVersion(currentVersion);
    if (!parsed) {
        throw new Error(`Invalid version format: ${currentVersion}`);
    }

    let { buildSeq } = parsed;

    if (parsed.buildDate === today) {
        // 同一天，递增流水号
        buildSeq += 1;
    } else {
        // 新日期，重置流水号
        buildSeq = 1;
    }

    const seqStr = buildSeq.toString().padStart(3, '0');
    return `${parsed.appVersion}.${today}.${seqStr}`;
}

/**
 * 同步版本到子项目
 * @param {string} version - 新版本号
 */
export async function syncVersionToProjects(version) {
    const rootPackageJson = path.join(__dirname, '..', 'package.json');
    const electronPackageJson = path.join(__dirname, '..', 'apps', 'electron-app', 'package.json');
    const neuPackageJson = path.join(__dirname, '..', 'apps', 'neu-app', 'package.json');

    // 读取并更新根目录 package.json
    const rootPkg = JSON.parse(fs.readFileSync(rootPackageJson, 'utf-8'));
    rootPkg.version = version;
    fs.writeFileSync(rootPackageJson, JSON.stringify(rootPkg, null, 4) + '\n', 'utf-8');

    // 读取并更新 electron-app package.json
    const electronPkg = JSON.parse(fs.readFileSync(electronPackageJson, 'utf-8'));
    electronPkg.version = version;
    fs.writeFileSync(electronPackageJson, JSON.stringify(electronPkg, null, 4) + '\n', 'utf-8');

    // 读取并更新 neu-app package.json
    const neuPkg = JSON.parse(fs.readFileSync(neuPackageJson, 'utf-8'));
    neuPkg.version = version;
    fs.writeFileSync(neuPackageJson, JSON.stringify(neuPkg, null, 4) + '\n', 'utf-8');
}

/**
 * 记录版本历史
 * @param {string} version - 新版本号
 */
export async function recordVersionHistory(version) {
    const historyFile = path.join(__dirname, '..', 'version-history.json');
    let history = [];

    if (fs.existsSync(historyFile)) {
        try {
            history = JSON.parse(fs.readFileSync(historyFile, 'utf-8'));
        } catch {
            history = [];
        }
    }

    history.push({
        version,
        time: new Date().toISOString()
    });

    fs.writeFileSync(historyFile, JSON.stringify(history, null, 4) + '\n', 'utf-8');
}

/**
 * 主函数：执行版本号更新
 */
export async function main() {
    const rootPackageJson = path.join(__dirname, '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(rootPackageJson, 'utf-8'));
    const currentVersion = pkg.version;

    console.log(`当前版本: ${currentVersion}`);

    const newVersion = incrementVersion(currentVersion);
    console.log(`新版本: ${newVersion}`);

    await syncVersionToProjects(newVersion);
    console.log('版本已同步到子项目');

    await recordVersionHistory(newVersion);
    console.log('版本历史已记录');
}

// 如果直接运行此脚本
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main().catch(console.error);
}
