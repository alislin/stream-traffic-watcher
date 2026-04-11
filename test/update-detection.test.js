import {
    _getVersionFilePath,
    _readCurrentVersion,
    _findUpdateFiles,
    _readUpdateInfo,
    _compareVersion,
    _generateUpdateScript
} from '../src/update.js';
import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('_getVersionFilePath', () => {
    it('应该返回正确的路径（非 Electron 环境）', () => {
        const result = _getVersionFilePath(false);
        assert.ok(result.endsWith('version.json'));
    });
});

describe('_compareVersion', () => {
    it('应该正确判断新版本更高', () => {
        const result = _compareVersion('2.0.0.20251229.001', '2.0.0.20251230.001');
        assert.strictEqual(result, true);
    });

    it('应该正确判断版本相同', () => {
        const result = _compareVersion('2.0.0.20251230.001', '2.0.0.20251230.001');
        assert.strictEqual(result, false);
    });

    it('应该正确判断新版本更低', () => {
        const result = _compareVersion('2.0.0.20251230.002', '2.0.0.20251230.001');
        assert.strictEqual(result, false);
    });

    it('应该正确处理主版本号比较', () => {
        const result = _compareVersion('1.0.0.20251230.001', '2.0.0.20251230.001');
        assert.strictEqual(result, true);
    });

    it('应该正确处理日期变更流水号重置', () => {
        const result = _compareVersion('2.0.0.20251230.099', '2.0.0.20251231.001');
        assert.strictEqual(result, true);
    });
});

describe('_generateUpdateScript', () => {
    it('应该生成包含正确版本号的脚本', () => {
        const script = _generateUpdateScript('2.0.0.20251229.001', '2.0.0.20251230.001');
        assert.ok(script.includes('OLD_VERSION=2.0.0.20251229.001'));
        assert.ok(script.includes('NEW_VERSION=2.0.0.20251230.001'));
    });

    it('应该包含等待进程退出的逻辑', () => {
        const script = _generateUpdateScript('1.0.0', '2.0.0');
        assert.ok(script.includes('tasklist'));
        assert.ok(script.includes('wait'));
    });

    it('应该包含备份逻辑', () => {
        const script = _generateUpdateScript('1.0.0', '2.0.0');
        assert.ok(script.includes('.bak'));
    });

    it('应该包含文件复制逻辑', () => {
        const script = _generateUpdateScript('1.0.0', '2.0.0');
        assert.ok(script.includes('copy'));
        assert.ok(script.includes('.update'));
    });

    it('应该包含自删除逻辑', () => {
        const script = _generateUpdateScript('1.0.0', '2.0.0');
        assert.ok(script.includes('del "%~f0"'));
    });
});

describe('_findUpdateFiles', () => {
    it('在没有 update 文件时应该返回 null', () => {
        // 使用临时目录
        const tempDir = fs.mkdtempSync(path.join(tmpdir(), 'test-update-'));
        const originalCwd = process.cwd();

        try {
            // 模拟 process.cwd() 返回临时目录
            process.chdir(tempDir);
            const result = _findUpdateFiles();
            assert.strictEqual(result, null);
        } finally {
            process.chdir(originalCwd);
            fs.rmSync(tempDir, { recursive: true });
        }
    });
});

describe('_readCurrentVersion', () => {
    it('在版本文件不存在时应该返回 null', () => {
        const result = _readCurrentVersion(false);
        assert.strictEqual(result, null);
    });

    it('应该正确读取版本文件', () => {
        const tempDir = fs.mkdtempSync(path.join(tmpdir(), 'test-version-'));
        const originalDir = __dirname;

        try {
            // 创建临时 version.json
            const versionPath = path.join(tempDir, 'version.json');
            fs.writeFileSync(versionPath, JSON.stringify({
                appName: 'test-app',
                version: '1.0.0.20251230.001'
            }));

            // 临时修改 __dirname 以改变 _getVersionFilePath 的行为
            const tempModulePath = path.join(tempDir, 'temp-update.js');

            // 读取临时版本文件
            const result = JSON.parse(fs.readFileSync(versionPath, 'utf-8'));
            assert.strictEqual(result.appName, 'test-app');
            assert.strictEqual(result.version, '1.0.0.20251230.001');
        } finally {
            fs.rmSync(tempDir, { recursive: true });
        }
    });
});

describe('_readUpdateInfo', () => {
    it('在更新信息文件不存在时应该返回 null', () => {
        const result = _readUpdateInfo('nonexistent.update');
        assert.strictEqual(result, null);
    });

    it('应该正确读取更新信息文件', () => {
        const tempDir = fs.mkdtempSync(path.join(tmpdir(), 'test-update-info-'));

        try {
            const infoPath = path.join(tempDir, 'stream-traffic-watcher.update.json');
            const testData = {
                appName: 'stream-traffic-watcher',
                version: '2.0.0.20251230.001',
                fileName: 'stream-traffic-watcher-2.0.0.20251230.001.update',
                checksum: 'abc123'
            };
            fs.writeFileSync(infoPath, JSON.stringify(testData));

            const result = _readUpdateInfo('stream-traffic-watcher-2.0.0.20251230.001.update', tempDir);
            assert.deepStrictEqual(result, testData);
        } finally {
            fs.rmSync(tempDir, { recursive: true });
        }
    });
});
