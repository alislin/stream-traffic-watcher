import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 生成 version.json 文件
 * @param {Object} options - 选项
 * @param {string} options.appName - 应用名称
 * @param {string} options.version - 版本号
 * @param {string} [options.outputDir] - 输出目录（默认: 项目根目录）
 * @param {boolean} [options.isElectron] - 是否为 Electron 打包环境
 */
export function generateVersionJson({ appName, version, outputDir = null, isElectron = false }) {
    const versionData = {
        appName,
        version
    };

    let targetPath;

    if (isElectron) {
        // Electron 打包环境，输出到 resources 目录
        targetPath = path.join(outputDir || __dirname, '..', 'resources', 'version.json');
    } else {
        // Node.js 直接运行，输出到项目根目录
        targetPath = outputDir
            ? path.join(outputDir, 'version.json')
            : path.join(__dirname, '..', 'version.json');
    }

    // 确保目录存在
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(targetPath, JSON.stringify(versionData, null, 4) + '\n', 'utf-8');
    console.log(`版本文件已生成: ${targetPath}`);
    return targetPath;
}

/**
 * 从 package.json 读取版本信息并生成 version.json
 */
export async function main() {
    const rootPackageJson = path.join(__dirname, '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(rootPackageJson, 'utf-8'));

    const appName = pkg.name || 'stream-traffic-watcher';
    const version = pkg.version;

    console.log(`应用名称: ${appName}`);
    console.log(`版本号: ${version}`);

    generateVersionJson({ appName, version });
}

// 如果直接运行此脚本
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main().catch(console.error);
}
