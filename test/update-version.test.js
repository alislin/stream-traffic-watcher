import { parseVersion, incrementVersion } from '../scripts/increment-version.js';
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('parseVersion', () => {
    it('应该正确解析标准版本号', () => {
        const result = parseVersion('2.0.0.20251230.001');
        assert.deepStrictEqual(result, {
            appVersion: '2.0.0',
            buildDate: '20251230',
            buildSeq: 1
        });
    });

    it('应该正确解析高流水号', () => {
        const result = parseVersion('2.0.0.20251230.099');
        assert.deepStrictEqual(result, {
            appVersion: '2.0.0',
            buildDate: '20251230',
            buildSeq: 99
        });
    });

    it('应该处理 null 输入', () => {
        const result = parseVersion(null);
        assert.strictEqual(result, null);
    });

    it('应该处理空字符串', () => {
        const result = parseVersion('');
        assert.strictEqual(result, null);
    });

    it('应该处理格式错误的版本号', () => {
        const result = parseVersion('2.0.0');
        assert.strictEqual(result, null);
    });

    it('应该处理无效的日期部分', () => {
        const result = parseVersion('2.0.0.abc123');
        assert.strictEqual(result, null);
    });
});

describe('incrementVersion', () => {
    it('应该返回正确的版本号（同一天递增）', () => {
        const result = incrementVersion('2.0.0.20251230.001');
        assert.ok(result.startsWith('2.0.0.20251230.00'));
        const seq = parseInt(result.split('.').pop());
        assert.strictEqual(seq, 2);
    });

    it('应该处理高流水号递增', () => {
        const result = incrementVersion('2.0.0.20251230.098');
        const seq = parseInt(result.split('.').pop());
        assert.strictEqual(seq, 99);
    });

    it('应该处理无效版本号', () => {
        assert.throws(() => incrementVersion('invalid'));
    });
});
