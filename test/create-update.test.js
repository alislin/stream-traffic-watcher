import { createUpdatePackage } from '../scripts/create-update.js';
import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('createUpdatePackage', () => {
    it('应该生成正确的 update 文件名', () => {
        const tempDir = fs.mkdtempSync(path.join(tmpdir(), 'test-create-update-'));

        try {
            // 创建测试用的可执行文件
            const testExePath = path.join(tempDir, 'test.exe');
            fs.writeFileSync(testExePath, 'test executable content');

            const version = '2.0.0.20251230.001';
            const result = createUpdatePackage({
                exePath: testExePath,
                version,
                outputDir: tempDir
            });

            assert.strictEqual(result.updateFileName, `stream-traffic-watcher-${version}.update`);
        } finally {
            fs.rmSync(tempDir, { recursive: true });
        }
    });

    it('应该复制可执行文件到 update 文件', () => {
        const tempDir = fs.mkdtempSync(path.join(tmpdir(), 'test-create-update-'));

        try {
            const testContent = 'test executable content ' + Date.now();
            const testExePath = path.join(tempDir, 'test.exe');
            fs.writeFileSync(testExePath, testContent);

            const version = '2.0.0.20251230.001';
            const result = createUpdatePackage({
                exePath: testExePath,
                version,
                outputDir: tempDir
            });

            // 验证文件已复制
            assert.ok(fs.existsSync(result.updateFilePath));

            // 验证内容一致
            const copiedContent = fs.readFileSync(result.updateFilePath, 'utf-8');
            assert.strictEqual(copiedContent, testContent);
        } finally {
            fs.rmSync(tempDir, { recursive: true });
        }
    });

    it('应该生成包含正确校验和的更新信息文件', () => {
        const tempDir = fs.mkdtempSync(path.join(tmpdir(), 'test-create-update-'));

        try {
            const testContent = 'checksum test content ' + Date.now();
            const testExePath = path.join(tempDir, 'test.exe');
            fs.writeFileSync(testExePath, testContent);

            const version = '2.0.0.20251230.001';
            const result = createUpdatePackage({
                exePath: testExePath,
                version,
                outputDir: tempDir
            });

            // 验证校验和
            const expectedChecksum = createHash('sha256').update(testContent).digest('hex');
            assert.strictEqual(result.updateInfo.checksum, expectedChecksum);

            // 验证信息文件内容
            const infoContent = JSON.parse(fs.readFileSync(result.infoFilePath, 'utf-8'));
            assert.strictEqual(infoContent.appName, 'stream-traffic-watcher');
            assert.strictEqual(infoContent.version, version);
            assert.strictEqual(infoContent.fileName, result.updateFileName);
            assert.strictEqual(infoContent.checksum, expectedChecksum);
        } finally {
            fs.rmSync(tempDir, { recursive: true });
        }
    });

    it('应该正确设置 appName', () => {
        const tempDir = fs.mkdtempSync(path.join(tmpdir(), 'test-create-update-'));

        try {
            const testExePath = path.join(tempDir, 'test.exe');
            fs.writeFileSync(testExePath, 'content');

            const version = '2.0.0.20251230.001';
            const result = createUpdatePackage({
                exePath: testExePath,
                version,
                outputDir: tempDir
            });

            assert.strictEqual(result.updateInfo.appName, 'stream-traffic-watcher');
        } finally {
            fs.rmSync(tempDir, { recursive: true });
        }
    });

    it('应该返回所有必要的路径信息', () => {
        const tempDir = fs.mkdtempSync(path.join(tmpdir(), 'test-create-update-'));

        try {
            const testExePath = path.join(tempDir, 'test.exe');
            fs.writeFileSync(testExePath, 'content');

            const version = '2.0.0.20251230.001';
            const result = createUpdatePackage({
                exePath: testExePath,
                version,
                outputDir: tempDir
            });

            assert.ok(result.updateFileName);
            assert.ok(result.updateFilePath);
            assert.ok(result.infoFilePath);
            assert.ok(result.updateInfo);
        } finally {
            fs.rmSync(tempDir, { recursive: true });
        }
    });
});
