import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const APP_NAME = 'stream-traffic-watcher';

/**
 * 计算文件的 SHA256 校验和
 * @param {string} filePath - 文件路径
 * @returns {string} SHA256 哈希值
 */
function calculateChecksum(filePath) {
    const content = fs.readFileSync(filePath);
    return createHash('sha256').update(content).digest('hex');
}

/**
 * 创建更新包
 * @param {Object} options - 选项
 * @param {string} options.exePath - 可执行文件路径
 * @param {string} options.version - 版本号
 * @param {string} [options.outputDir] - 输出目录（默认: 当前目录）
 */
export function createUpdatePackage({ exePath, version, outputDir = null }) {
    const outputDirectory = outputDir || process.cwd();

    // 生成 update 文件名
    const updateFileName = `${APP_NAME}-${version}.update`;
    const updateFilePath = path.join(outputDirectory, updateFileName);

    // 复制可执行文件
    console.log(`复制可执行文件到: ${updateFilePath}`);
    fs.copyFileSync(exePath, updateFilePath);

    // 计算校验和
    const checksum = calculateChecksum(updateFilePath);
    console.log(`文件校验和: ${checksum}`);

    // 读取 package.json 获取 appName
    const rootPackageJson = path.join(__dirname, '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(rootPackageJson, 'utf-8'));
    const appName = pkg.name || APP_NAME;

    // 生成更新信息文件
    const updateInfo = {
        appName,
        version,
        fileName: updateFileName,
        checksum
    };

    const infoFilePath = path.join(outputDirectory, `${APP_NAME}.update.json`);
    fs.writeFileSync(infoFilePath, JSON.stringify(updateInfo, null, 4) + '\n', 'utf-8');
    console.log(`更新信息文件已生成: ${infoFilePath}`);

    return {
        updateFileName,
        updateFilePath,
        infoFilePath,
        updateInfo
    };
}

/**
 * 在目录中查找可执行文件
 * @param {string} dir - 目录路径
 * @param {string} baseName - 基础名称（如 stream-traffic-watcher）
 * @returns {string|null} 找到的文件路径
 */
function findExeFile(dir, baseName) {
    if (!fs.existsSync(dir)) {
        return null;
    }

    const files = fs.readdirSync(dir);

    // 支持两种格式的文件名:
    // 1. stream-traffic-watcher 2.0.0.exe (带横线)
    // 2. stream traffic watcher 2.0.0.exe (带空格)
    const baseNameLower = baseName.toLowerCase();
    const baseNameWithSpace = baseNameLower.replace(/-/g, ' ');

    for (const file of files) {
        const fileLower = file.toLowerCase();
        if (fileLower.endsWith('.exe')) {
            // 检查是否以 stream-traffic-watcher 或 stream traffic watcher 开头
            if (fileLower.startsWith(baseNameLower) || fileLower.startsWith(baseNameWithSpace)) {
                return path.join(dir, file);
            }
        }
    }

    return null;
}

/**
 * 主函数
 */
export async function main() {
    const distDir = path.join(__dirname, '..', 'apps', 'electron-app', 'dist');

    // 查找可执行文件（支持带版本号的文件名，如 stream-traffic-watcher 2.0.0.exe）
    const foundExePath = findExeFile(distDir, APP_NAME);

    // 检查可执行文件是否存在
    if (!foundExePath) {
        console.error(`可执行文件不存在: ${distDir} 目录下未找到 ${APP_NAME}*.exe`);
        console.error('请先运行 rollup 打包');
        process.exit(1);
    }

    // 读取 package.json 获取版本号
    const rootPackageJson = path.join(__dirname, '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(rootPackageJson, 'utf-8'));
    const version = pkg.version;

    console.log(`应用名称: ${pkg.name}`);
    console.log(`版本号: ${version}`);
    console.log(`找到可执行文件: ${foundExePath}`);

    // 目标文件名（标准格式：stream-traffic-watcher-2.0.0.exe，保留版本号，将空格替换为横线）
    const versionWithoutBuild = version.split('.').slice(0, 10).join('.'); // 取主次修订号，如 2.0.0
    const standardExePath = path.join(distDir, `${APP_NAME}-${versionWithoutBuild}.exe`);

    // 如果原文件不是标准名称，则重命名
    if (foundExePath !== standardExePath) {
        console.log(`重命名为标准文件名: ${standardExePath}`);
        if (fs.existsSync(standardExePath)) {
            fs.unlinkSync(standardExePath);
        }
        fs.renameSync(foundExePath, standardExePath);
    }

    const result = createUpdatePackage({
        exePath: standardExePath,
        version,
        outputDir: distDir
    });

    console.log('\n更新包创建完成！');
    console.log(`- 更新文件: ${result.updateFileName}`);
    console.log(`- 校验和: ${result.updateInfo.checksum}`);
}

// 如果直接运行此脚本
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main().catch(console.error);
}
