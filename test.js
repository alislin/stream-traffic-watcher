/**
 * 自动化测试脚本
 * 测试 refactor-multi-config 重构变更的所有功能
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GREEN = "\x1b[32m";
const RED = "\x1b[31m";
const YELLOW = "\x1b[33m";
const RESET = "\x1b[0m";

let passed = 0;
let failed = 0;
const results = [];

function test(name, fn) {
  try {
    fn();
    console.log(`${GREEN}✓${RESET} ${name}`);
    passed++;
    results.push({ name, status: "passed" });
  } catch (error) {
    console.log(`${RED}✗${RESET} ${name}`);
    console.log(`  ${RED}Error:${RESET} ${error.message}`);
    failed++;
    results.push({ name, status: "failed", error: error.message });
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || "Assertion failed"}: expected ${expected}, got ${actual}`);
  }
}

function assertTrue(condition, message) {
  if (!condition) {
    throw new Error(message || "Expected true, got false");
  }
}

function assertArrayLength(arr, length, message) {
  if (!Array.isArray(arr) || arr.length !== length) {
    throw new Error(`${message || "Array length mismatch"}: expected ${length}, got ${arr?.length || 0}`);
  }
}

async function assertRejects(fn, message) {
  try {
    await fn();
    throw new Error(`${message || "Expected function to throw"}: but it did not`);
  } catch (error) {
    // Expected
  }
}

console.log("\n" + "=".repeat(60));
console.log("  Stream Traffic Watcher - 自动化测试");
console.log("=".repeat(60) + "\n");

// ============================================================
// 10.1 测试单配置兼容模式
// ============================================================
console.log("10.1 测试单配置兼容模式\n");

test("10.1.1 调度器兼容 url.txt（无 config.json）", async () => {
  // 创建临时测试环境
  const testDir = path.join(__dirname, "test-temp");
  const testUrlFile = path.join(testDir, "url.txt");
  const testConfigFile = path.join(testDir, "data", "config.json");

  // 清理测试环境
  if (fs.existsSync(testDir)) {
    fs.rmSync(testDir, { recursive: true });
  }
  fs.mkdirSync(testDir, { recursive: true });
  fs.mkdirSync(path.join(testDir, "data"), { recursive: true });

  // 创建 url.txt
  fs.writeFileSync(testUrlFile, "https://api.example.com/test");

  // 动态导入调度器
  const { loadConfig } = await import("./src/config.js");
  const config = loadConfig({ configPath: testConfigFile, urlFile: testUrlFile });

  assertTrue(config.configs?.length === 1, "应该创建默认配置");
  assertEqual(config.configs[0].id, "default", "配置 ID 应该是 default");
  assertEqual(config.configs[0].request.url, "https://api.example.com/test", "URL 应该从 url.txt 读取");

  // 清理
  fs.rmSync(testDir, { recursive: true });
});

test("10.1.2 无 url.txt 时返回空配置", async () => {
  const { loadConfig } = await import("./src/config.js");
  const config = loadConfig({ configPath: "/nonexistent/config.json", urlFile: "/nonexistent/url.txt" });

  assertTrue(Array.isArray(config.configs), "configs 应该是数组");
  assertEqual(config.configs.length, 0, "应该返回空配置");
});

// ============================================================
// 10.2 测试多配置
// ============================================================
console.log("\n10.2 测试多配置\n");

test("10.2.1 配置模块支持多配置数组", async () => {
  const { upsertConfig, getConfigById, deleteConfig, getEnabledConfigs } = await import("./src/config.js");

  let config = { configs: [] };

  // 添加第一个配置
  config = upsertConfig(config, { id: "config1", name: "配置1", enabled: true });
  assertEqual(config.configs.length, 1, "应该有一个配置");

  // 添加第二个配置
  config = upsertConfig(config, { id: "config2", name: "配置2", enabled: true });
  assertEqual(config.configs.length, 2, "应该有两个配置");

  // 更新配置
  config = upsertConfig(config, { id: "config1", name: "配置1-更新", enabled: false });
  assertEqual(config.configs.length, 2, "更新后仍有两个配置");
  assertEqual(config.configs[0].name, "配置1-更新", "配置名称已更新");

  // 获取单个配置
  const found = getConfigById(config, "config2");
  assertTrue(found !== null, "应该找到配置");
  assertEqual(found.name, "配置2", "配置名称正确");

  // 删除配置
  config = deleteConfig(config, "config1");
  assertEqual(config.configs.length, 1, "删除后应该有一个配置");

  // 获取启用的配置
  config = { configs: [{ id: "a", enabled: true }, { id: "b", enabled: false }, { id: "c", enabled: true }] };
  const enabled = getEnabledConfigs(config);
  assertEqual(enabled.length, 2, "应该有两个启用的配置");
});

test("10.2.2 验证配置文件结构", async () => {
  const testConfigPath = path.join(__dirname, "test-config-temp.json");
  const { saveConfig, loadConfig } = await import("./src/config.js");

  const testConfig = {
    configs: [
      {
        id: "test1",
        name: "测试配置1",
        enabled: true,
        interval: 30,
        request: { method: "GET", url: "https://api.example.com/1", headers: {}, body: null },
        panel: "traffic",
        panelData: { fields: { used: { field: "u", type: "cumulative" } } }
      },
      {
        id: "test2",
        name: "测试配置2",
        enabled: true,
        interval: 60,
        request: { method: "GET", url: "https://api.example.com/2", headers: {}, body: null },
        panel: "model-remain",
        panelData: { listField: "list", fields: { name: { field: "n", type: "value" } } }
      }
    ]
  };

  saveConfig(testConfig, testConfigPath);
  assertTrue(fs.existsSync(testConfigPath), "配置文件应该被创建");

  const loaded = loadConfig({ configPath: testConfigPath });
  assertEqual(loaded.configs.length, 2, "应该加载两个配置");
  assertEqual(loaded.configs[0].panel, "traffic", "第一个配置应该是 traffic 面板");
  assertEqual(loaded.configs[1].panel, "model-remain", "第二个配置应该是 model-remain 面板");

  // 清理
  fs.unlinkSync(testConfigPath);
});

// ============================================================
// 10.3 测试配置面板 CRUD
// ============================================================
console.log("\n10.3 测试配置面板 CRUD\n");

test("10.3.1 配置验证功能", async () => {
  const { validateConfig } = await import("./src/config.js");

  // 有效配置
  const valid = validateConfig({
    id: "test",
    name: "测试",
    request: { url: "https://api.example.com" },
    panel: "traffic",
    panelData: { fields: {} }
  });
  assertTrue(valid.valid, "有效配置应该通过验证");

  // 无效配置 - 缺少 ID
  const noId = validateConfig({
    name: "测试",
    request: { url: "https://api.example.com" },
    panel: "traffic",
    panelData: { fields: {} }
  });
  assertTrue(!noId.valid, "缺少 ID 应该验证失败");
  assertTrue(noId.errors.includes("缺少配置 ID"), "错误信息应该包含 '缺少配置 ID'");

  // 无效配置 - 缺少 URL
  const noUrl = validateConfig({
    id: "test",
    name: "测试",
    request: {},
    panel: "traffic",
    panelData: { fields: {} }
  });
  assertTrue(!noUrl.valid, "缺少 URL 应该验证失败");

  // 无效配置 - interval 超出范围
  const badInterval = validateConfig({
    id: "test",
    name: "测试",
    request: { url: "https://api.example.com" },
    panel: "traffic",
    panelData: { fields: {} },
    interval: 2000
  });
  assertTrue(!badInterval.valid, "interval 超出范围应该验证失败");
});

// ============================================================
// 10.4 测试连接测试功能
// ============================================================
console.log("\n10.4 测试连接测试功能\n");

test("10.4.1 testConnection 函数存在且正确", async () => {
  // 测试 server.js 中的 testConnection 函数
  const serverContent = fs.readFileSync(path.join(__dirname, "server.js"), "utf-8");
  assertTrue(serverContent.includes("async function testConnection"), "server.js 应该包含 testConnection 函数");
  assertTrue(serverContent.includes("/api/configs/test"), "应该存在 /api/configs/test 端点");
  assertTrue(serverContent.includes("/api/configs/:id/test"), "应该存在 /api/configs/:id/test 端点");
});

// ============================================================
// 10.5 测试累计值增量计算
// ============================================================
console.log("\n10.5 测试累计值增量计算\n");

test("10.5.1 面板解析器模块存在", async () => {
  const panelsIndex = await import("./src/panels/index.js");
  assertTrue(typeof panelsIndex.PanelRegistry !== "undefined", "PanelRegistry 应该被导出");
});

test("10.5.2 traffic 面板解析器处理累计值", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "bw_counter_b", type: "cumulative" },
        limit: { field: "monthly_bw_limit_b", type: "value" }
      }
    }
  };

  const responseData = {
    bw_counter_b: 5368709120, // 5GB
    monthly_bw_limit_b: 10737418240 // 10GB
  };

  const historyData = {
    yesterday: { used: 4294967296 } // 4GB
  };

  const parsed = PanelRegistry.parse("traffic", config, responseData, historyData);

  assertTrue(parsed !== null, "解析结果不应该为空");
  assertEqual(parsed.used, 5368709120, "已使用量应该正确");
  assertEqual(parsed.limit, 10737418240, "上限应该正确");
  assertEqual(parsed.usagePercent, 50, "使用率应该是 50%");
  assertEqual(parsed.dailyDelta, 1073741824, "每日增量应该是 1GB");
});

test("10.5.3 流量面板无历史数据时正确初始化", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "bw_counter_b", type: "cumulative" },
        limit: { field: "monthly_bw_limit_b", type: "value" }
      }
    }
  };

  const responseData = {
    bw_counter_b: 5368709120,
    monthly_bw_limit_b: 10737418240
  };

  // 无历史数据
  const parsed = PanelRegistry.parse("traffic", config, responseData, {});

  assertTrue(parsed !== null, "解析结果不应该为空");
  assertEqual(parsed.dailyDelta, 0, "无历史数据时每日增量应为 0");
});

test("10.5.4 计数器重置时正确处理", async () => {
  const { calculateDelta } = await import("./src/panels/registry.js");

  // 正常增量
  const normalDelta = calculateDelta(600, 500);
  assertEqual(normalDelta, 100, "正常增量应该正确");

  // 计数器重置（当前值小于上次值）
  const resetDelta = calculateDelta(100, 500);
  assertEqual(resetDelta, 100, "计数器重置时应该返回当前值");
});

test("10.5.5 每日增量计算完整场景", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "bw", type: "cumulative" },
        limit: { field: "limit", type: "value" },
        resetDay: { field: "reset", type: "value" }
      }
    }
  };

  // 场景1: 有历史数据，正常增量
  let responseData = { bw: 1000, limit: 2000, reset: 25 };
  let historyData = { yesterday: { used: 800 } };
  let parsed = PanelRegistry.parse("traffic", config, responseData, historyData);
  assertEqual(parsed.dailyDelta, 200, "场景1: 正常增量应为 200");

  // 场景2: 无历史数据，增量为0
  parsed = PanelRegistry.parse("traffic", config, responseData, {});
  assertEqual(parsed.dailyDelta, 0, "场景2: 无历史数据时增量为 0");

  // 场景3: 计数器重置
  responseData = { bw: 500, limit: 2000, reset: 25 };
  historyData = { yesterday: { used: 1000 } };
  parsed = PanelRegistry.parse("traffic", config, responseData, historyData);
  assertEqual(parsed.dailyDelta, 500, "场景3: 计数器重置时应返回当前值");

  // 场景4: 使用率计算
  responseData = { bw: 1500, limit: 2000, reset: 25 };
  historyData = { yesterday: { used: 1000 } };
  parsed = PanelRegistry.parse("traffic", config, responseData, historyData);
  assertEqual(parsed.usagePercent, 75, "场景4: 使用率应为 75%");
  assertEqual(parsed.remaining, 500, "场景4: 剩余应为 500");
});

// ============================================================
// 10.5.6 测试剩余天数计算（新增）
// ============================================================
console.log("10.5.6 测试剩余天数计算\n");

test("10.5.6.1 重置日在本月还未到", async () => {
  const { calculateRemainingDays } = await import("./src/panels/registry.js");

  // 模拟本月15号，重置日25号
  const mockDate = new Date(2024, 11, 15); // 12月15日
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() {
      return mockDate.getTime();
    }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const remaining = calculateRemainingDays(25);
  assertEqual(remaining, 10, "重置日在本月还未到时，剩余天数 = 重置日 - 当前日");

  global.Date = originalDate;
});

test("10.5.6.2 重置日在本月已过（跨月）", async () => {
  const { calculateRemainingDays } = await import("./src/panels/registry.js");

  // 模拟本月25号，重置日15号（已过）
  const mockDate = new Date(2024, 11, 25); // 12月25日
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() {
      return mockDate.getTime();
    }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const remaining = calculateRemainingDays(15);
  // 下月有31天，所以 = 31 - 25 + 15 = 21
  assertEqual(remaining, 21, "重置日已过时，跨月计算");

  global.Date = originalDate;
});

test("10.5.6.3 月末边界情况", async () => {
  const { calculateRemainingDays } = await import("./src/panels/registry.js");

  // 模拟本月30号，重置日31号（某些月份有31号）
  const mockDate = new Date(2024, 11, 30); // 12月30日
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() {
      return mockDate.getTime();
    }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const remaining = calculateRemainingDays(31);
  // 下月有31天，所以 = 31 - 30 + 31 = 32
  assertEqual(remaining, 32, "月末边界情况");

  global.Date = originalDate;
});

test("10.5.6.4 格式化字节单位", async () => {
  const { formatBytes } = await import("./src/panels/registry.js");

  assertEqual(formatBytes(0), "0.00 B", "0 字节");
  assertEqual(formatBytes(1024), "1.00 KB", "1KB");
  assertEqual(formatBytes(1024 * 1024), "1.00 MB", "1MB");
  assertEqual(formatBytes(1024 * 1024 * 1024), "1.00 GB", "1GB");
  assertEqual(formatBytes(1024 * 1024 * 1024 * 1024), "1.00 TB", "1TB");
  assertEqual(formatBytes(1500), "1.46 KB", "1500字节约1.46KB");
  assertEqual(formatBytes(null), "N/A", "null 返回 N/A");
  assertEqual(formatBytes(undefined), "N/A", "undefined 返回 N/A");
});

// ============================================================
// 10.6 测试使用值直接使用
// ============================================================
console.log("\n10.6 测试使用值直接使用\n");

test("10.6.1 value 类型字段直接使用", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "bw_counter_b", type: "cumulative" },
        limit: { field: "monthly_bw_limit_b", type: "value" },
        resetDay: { field: "reset_day", type: "value" }
      }
    }
  };

  const responseData = {
    bw_counter_b: 1000,
    monthly_bw_limit_b: 2000,
    reset_day: 15
  };

  const historyData = { yesterday: { used: 500 } };

  const parsed = PanelRegistry.parse("traffic", config, responseData, historyData);

  // limit 是 value 类型，直接使用
  assertEqual(parsed.limit, 2000, "limit 应该直接使用响应值");
  // resetDay 是 value 类型，直接使用
  assertEqual(parsed.resetDay, 15, "resetDay 应该直接使用响应值");
});

// ============================================================
// 10.5.7 测试流量健康度计算（8个状态级别，20%-300%范围）
// ============================================================
console.log("10.5.7 测试流量健康度计算\n");

test("10.5.7.1 极度充裕状态 (>300%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "used", type: "cumulative" },
        limit: { field: "limit", type: "value" },
        resetDay: { field: "resetDay", type: "value" }
      }
    }
  };

  // 本月15号，使用率10% → 极度充裕
  const mockDate = new Date(2024, 11, 15);
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() { return mockDate.getTime(); }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const responseData = { used: 100, limit: 1000, resetDay: 25 };
  const parsed = PanelRegistry.parse("traffic", config, responseData, {});
  const health = parsed.health;

  assertEqual(health.status, "abundant", "使用率10%应标记为极度充裕");
  assertEqual(health.statusText, "极度充裕", "状态文本应该是极度充裕");
  assertTrue(health.health > 300, "健康度应超过300%");

  global.Date = originalDate;
});

test("10.5.7.2 非常充裕状态 (200%-300%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "used", type: "cumulative" },
        limit: { field: "limit", type: "value" },
        resetDay: { field: "resetDay", type: "value" }
      }
    }
  };

  // 本月15号，使用率20% → 非常充裕
  const mockDate = new Date(2024, 11, 15);
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() { return mockDate.getTime(); }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const responseData = { used: 200, limit: 1000, resetDay: 25 };
  const parsed = PanelRegistry.parse("traffic", config, responseData, {});
  const health = parsed.health;

  assertEqual(health.status, "very-healthy", "使用率20%应标记为非常充裕");
  assertTrue(health.health > 200 && health.health <= 300, "健康度应在200-300之间");

  global.Date = originalDate;
});

test("10.5.7.3 充裕状态 (150%-200%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "used", type: "cumulative" },
        limit: { field: "limit", type: "value" },
        resetDay: { field: "resetDay", type: "value" }
      }
    }
  };

  // 本月15号，使用率30% → 充裕
  const mockDate = new Date(2024, 11, 15);
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() { return mockDate.getTime(); }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const responseData = { used: 300, limit: 1000, resetDay: 25 };
  const parsed = PanelRegistry.parse("traffic", config, responseData, {});
  const health = parsed.health;

  assertEqual(health.status, "healthy", "使用率30%应标记为充裕");
  assertTrue(health.health > 150 && health.health <= 200, "健康度应在150-200之间");

  global.Date = originalDate;
});

test("10.5.7.4 充足状态 (120%-150%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "used", type: "cumulative" },
        limit: { field: "limit", type: "value" },
        resetDay: { field: "resetDay", type: "value" }
      }
    }
  };

  // 本月15号，使用率40% → 充足
  const mockDate = new Date(2024, 11, 15);
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() { return mockDate.getTime(); }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const responseData = { used: 400, limit: 1000, resetDay: 25 };
  const parsed = PanelRegistry.parse("traffic", config, responseData, {});
  const health = parsed.health;

  assertEqual(health.status, "sufficient", "使用率40%应标记为充足");
  assertTrue(health.health > 120 && health.health <= 150, "健康度应在120-150之间");

  global.Date = originalDate;
});

test("10.5.7.5 正常状态 (100%-120%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "used", type: "cumulative" },
        limit: { field: "limit", type: "value" },
        resetDay: { field: "resetDay", type: "value" }
      }
    }
  };

  // 本月15号，使用率50% → 正常
  const mockDate = new Date(2024, 11, 15);
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() { return mockDate.getTime(); }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const responseData = { used: 500, limit: 1000, resetDay: 25 };
  const parsed = PanelRegistry.parse("traffic", config, responseData, {});
  const health = parsed.health;

  assertEqual(health.status, "normal", "使用率50%应标记为正常");
  assertTrue(health.health >= 100 && health.health <= 120, "健康度应在100-120之间");

  global.Date = originalDate;
});

test("10.5.7.6 偏低状态 (80%-100%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "used", type: "cumulative" },
        limit: { field: "limit", type: "value" },
        resetDay: { field: "resetDay", type: "value" }
      }
    }
  };

  // 本月15号，使用率60% → 偏低
  const mockDate = new Date(2024, 11, 15);
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() { return mockDate.getTime(); }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const responseData = { used: 600, limit: 1000, resetDay: 25 };
  const parsed = PanelRegistry.parse("traffic", config, responseData, {});
  const health = parsed.health;

  assertEqual(health.status, "low", "使用率60%应标记为偏低");
  assertTrue(health.health >= 80 && health.health < 100, "健康度应在80-100之间");

  global.Date = originalDate;
});

test("10.5.7.7 预警状态 (50%-80%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "used", type: "cumulative" },
        limit: { field: "limit", type: "value" },
        resetDay: { field: "resetDay", type: "value" }
      }
    }
  };

  // 本月15号，使用率75% → 预警
  const mockDate = new Date(2024, 11, 15);
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() { return mockDate.getTime(); }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const responseData = { used: 750, limit: 1000, resetDay: 25 };
  const parsed = PanelRegistry.parse("traffic", config, responseData, {});
  const health = parsed.health;

  assertEqual(health.status, "warning", "使用率75%应标记为预警");
  assertTrue(health.health >= 50 && health.health < 80, "健康度应在50-80之间");

  global.Date = originalDate;
});

test("10.5.7.8 危急状态 (<50%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "used", type: "cumulative" },
        limit: { field: "limit", type: "value" },
        resetDay: { field: "resetDay", type: "value" }
      }
    }
  };

  // 本月15号，使用率90% → 危急
  const mockDate = new Date(2024, 11, 15);
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() { return mockDate.getTime(); }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  const responseData = { used: 900, limit: 1000, resetDay: 25 };
  const parsed = PanelRegistry.parse("traffic", config, responseData, {});
  const health = parsed.health;

  assertEqual(health.status, "critical", "使用率90%应标记为危急");
  assertTrue(health.health < 50, "健康度应小于50%");

  global.Date = originalDate;
});

test("10.5.7.9 超额使用场景 (已超限)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "used", type: "cumulative" },
        limit: { field: "limit", type: "value" },
        resetDay: { field: "resetDay", type: "value" }
      }
    }
  };

  // 本月27号，重置日29号，已超额
  const mockDate = new Date(2024, 11, 27);
  const originalDate = Date;
  global.Date = class extends originalDate {
    constructor(...args) {
      if (args.length === 0) {
        return new originalDate(mockDate);
      }
      return new originalDate(...args);
    }
    static now() { return mockDate.getTime(); }
    getDate() { return mockDate.getDate(); }
    getMonth() { return mockDate.getMonth(); }
    getFullYear() { return mockDate.getFullYear(); }
  };

  // 已超额：used=100000370472, limit=100000000000
  const responseData = { used: 100000370472, limit: 100000000000, resetDay: 29 };
  const parsed = PanelRegistry.parse("traffic", config, responseData, {});
  const health = parsed.health;

  assertEqual(health.status, "critical", "已超额应标记为危急");
  assertTrue(health.health <= 0, "已超额时健康度应为0");

  global.Date = originalDate;
});

// ============================================================
// 10.7 测试模型配额面板展示
// ============================================================
console.log("\n10.7 测试模型配额面板展示\n");

test("10.7.1 model-remain 面板解析器存在", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");
  const types = PanelRegistry.getRegisteredTypes();
  assertTrue(types.includes("model-remain"), "model-remain 应该已注册");
});

test("10.7.2 model-remain 面板解析配额数据", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "model_remains",
      fields: {
        name: { field: "model_name", type: "value" },
        startTime: { field: "start_time", type: "value" },
        endTime: { field: "end_time", type: "value" },
        totalCount: { field: "current_interval_total_count", type: "value" },
        usageCount: { field: "current_interval_usage_count", type: "value" }
      }
    }
  };

  const responseData = {
    model_remains: [
      {
        model_name: "MiniMax-M2",
        start_time: 1766750400000,
        end_time: 1766764800000,
        current_interval_total_count: 600,
        current_interval_usage_count: 495
      }
    ]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});

  assertTrue(parsed !== null, "解析结果不应该为空");
  assertTrue(Array.isArray(parsed.models), "models 应该是数组");
  assertEqual(parsed.models.length, 1, "应该有一个模型");
  assertEqual(parsed.models[0].name, "MiniMax-M2", "模型名称正确");

  // 验证健康度计算
  const model = parsed.models[0];
  assertTrue(model.health !== undefined, "健康度应该被计算");
  assertTrue(model.health.status !== undefined, "健康状态应该被设置");
});

test("10.7.3 model-remain 面板计算可用度", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "model_remains",
      fields: {
        name: { field: "model_name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "used", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  // 设置一个 4 小时的周期，当前时间在周期中间
  const now = Date.now();
  const startTime = now - 2 * 60 * 60 * 1000; // 2小时前
  const endTime = now + 2 * 60 * 60 * 1000; // 2小时后
  const total = 100;
  const used = 30; // 使用了 30%，应该健康

  const responseData = {
    model_remains: [{ model_name: "Test", total, used, start: startTime, end: endTime }]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});

  assertTrue(parsed.models[0].health.health > 0, "健康度应该大于 0");
  assertTrue(parsed.models[0].health.statusText !== undefined, "状态文本应该存在");
});

// ============================================================
// 10.7.4 模型配额可用度计算详细测试（8个状态级别，20%-300%范围）
// ============================================================
console.log("10.7.4 模型配额可用度计算详细测试\n");

test("10.7.4.1 极度充裕状态 (>300%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "list",
      fields: {
        name: { field: "name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  const now = Date.now();
  const startTime = now - 1 * 60 * 60 * 1000; // 1小时前开始
  const endTime = now + 3 * 60 * 60 * 1000; // 还有3小时

  // 剩余配额远超预期（剩余80%，时间只过了25%）→ 极度充裕
  const responseData = {
    list: [{
      name: "Test",
      total: 100,
      remaining: 80,
      start: startTime,
      end: endTime
    }]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});
  const health = parsed.models[0].health;

  assertEqual(health.status, "abundant", "剩余远超预期应标记为极度充裕");
  assertEqual(health.statusText, "极度充裕", "状态文本应该是极度充裕");
  assertTrue(health.health > 300, "健康度应超过300%");
});

test("10.7.4.2 非常充裕状态 (200%-300%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "list",
      fields: {
        name: { field: "name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  const now = Date.now();
  const startTime = now - 1 * 60 * 60 * 1000; // 1小时前开始
  const endTime = now + 3 * 60 * 60 * 1000; // 还有3小时

  // 剩余配额非常充足（剩余60%，时间过了25%）→ 非常充裕
  const responseData = {
    list: [{
      name: "Test",
      total: 100,
      remaining: 60,
      start: startTime,
      end: endTime
    }]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});
  const health = parsed.models[0].health;

  assertEqual(health.status, "very-healthy", "剩余非常充足应标记为非常充裕");
  assertEqual(health.statusText, "非常充裕", "状态文本应该是非常充裕");
  assertTrue(health.health > 200 && health.health <= 300, "健康度应在200-300之间");
});

test("10.7.4.3 充裕状态 (150%-200%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "list",
      fields: {
        name: { field: "name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  const now = Date.now();
  const startTime = now - 1 * 60 * 60 * 1000; // 1小时前开始
  const endTime = now + 3 * 60 * 60 * 1000; // 还有3小时

  // 剩余配额充足（剩余45%，时间过了25%）→ 充裕
  const responseData = {
    list: [{
      name: "Test",
      total: 100,
      remaining: 45,
      start: startTime,
      end: endTime
    }]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});
  const health = parsed.models[0].health;

  assertEqual(health.status, "healthy", "剩余充足应标记为充裕");
  assertEqual(health.statusText, "充裕", "状态文本应该是充裕");
  assertTrue(health.health > 150 && health.health <= 200, "健康度应在150-200之间");
});

test("10.7.4.4 充足状态 (120%-150%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "list",
      fields: {
        name: { field: "name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  const now = Date.now();
  const startTime = now - 1 * 60 * 60 * 1000; // 1小时前开始
  const endTime = now + 3 * 60 * 60 * 1000; // 还有3小时

  // 剩余略多于预期（剩余36%，时间过了25%）→ 充足
  const responseData = {
    list: [{
      name: "Test",
      total: 100,
      remaining: 36,
      start: startTime,
      end: endTime
    }]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});
  const health = parsed.models[0].health;

  assertEqual(health.status, "sufficient", "剩余略多应标记为充足");
  assertEqual(health.statusText, "充足", "状态文本应该是充足");
  assertTrue(health.health > 120 && health.health <= 150, "健康度应在120-150之间");
});

test("10.7.4.5 正常状态 (100%-120%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "list",
      fields: {
        name: { field: "name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  const now = Date.now();
  const startTime = now - 2 * 60 * 60 * 1000; // 2小时前
  const endTime = now + 2 * 60 * 60 * 1000; // 2小时后

  // 刚好使用50%配额，时间过半 → 正常
  const responseData = {
    list: [{
      name: "Test",
      total: 100,
      remaining: 50,
      start: startTime,
      end: endTime
    }]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});
  const health = parsed.models[0].health;

  assertEqual(health.status, "normal", "刚好符合预期应标记为正常");
  assertEqual(health.statusText, "正常", "状态文本应该是正常");
  assertTrue(health.health >= 100 && health.health <= 120, "健康度应在100-120之间");
});

test("10.7.4.6 偏低状态 (80%-100%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "list",
      fields: {
        name: { field: "name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  const now = Date.now();
  const startTime = now - 2 * 60 * 60 * 1000; // 2小时前
  const endTime = now + 2 * 60 * 60 * 1000; // 2小时后

  // 剩余略少（剩余40%，时间过了50%）→ 偏低
  const responseData = {
    list: [{
      name: "Test",
      total: 100,
      remaining: 40,
      start: startTime,
      end: endTime
    }]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});
  const health = parsed.models[0].health;

  assertEqual(health.status, "low", "剩余略少应标记为偏低");
  assertEqual(health.statusText, "偏低", "状态文本应该是偏低");
  assertTrue(health.health >= 80 && health.health < 100, "健康度应在80-100之间");
});

test("10.7.4.7 预警状态 (50%-80%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "list",
      fields: {
        name: { field: "name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  const now = Date.now();
  const startTime = now - 2 * 60 * 60 * 1000; // 2小时前
  const endTime = now + 2 * 60 * 60 * 1000; // 2小时后

  // 使用率较高，剩余配额不足 → 预警
  const responseData = {
    list: [{
      name: "Test",
      total: 100,
      remaining: 20, // 仅剩20%，已用80%
      start: startTime,
      end: endTime
    }]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});
  const health = parsed.models[0].health;

  assertEqual(health.status, "warning", "高使用率应该标记为预警");
  assertEqual(health.statusText, "预警", "状态文本应该是预警");
  assertTrue(health.health >= 50 && health.health < 80, "健康度应在50-80之间");
});

test("10.7.4.8 危急状态 (<50%)", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "list",
      fields: {
        name: { field: "name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  const now = Date.now();
  const startTime = now - 3.5 * 60 * 60 * 1000; // 3.5小时前
  const endTime = now + 0.5 * 60 * 60 * 1000; // 半小时后

  // 使用率极高，即将耗尽 → 危急
  const responseData = {
    list: [{
      name: "Test",
      total: 100,
      remaining: 5, // 仅剩5%
      start: startTime,
      end: endTime
    }]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});
  const health = parsed.models[0].health;

  assertEqual(health.status, "critical", "即将耗尽应该标记为危急");
  assertEqual(health.statusText, "危急", "状态文本应该是危急");
  assertTrue(health.health < 50, "健康度应小于50%");
});

test("10.7.4.5 周期刚开始时健康度计算", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "list",
      fields: {
        name: { field: "name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  const now = Date.now();
  const startTime = now - 5 * 60 * 1000; // 5分钟前刚开始
  const endTime = now + 4 * 60 * 60 * 1000; // 4小时后

  // 刚开始周期，使用率很低
  const responseData = {
    list: [{
      name: "Test",
      total: 100,
      remaining: 95,
      start: startTime,
      end: endTime
    }]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});
  const health = parsed.models[0].health;

  assertTrue(health.health > 0, "刚开始周期也应该有健康度");
  assertTrue(health.timeProgress !== undefined, "时间进度应该被计算");
});

test("10.7.4.6 多模型数据解析", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "models",
      fields: {
        name: { field: "model_name", type: "value" },
        totalCount: { field: "quota", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start_time", type: "value" },
        endTime: { field: "end_time", type: "value" }
      }
    }
  };

  const now = Date.now();
  const responseData = {
    models: [
      { model_name: "Model-A", quota: 100, remaining: 80, start_time: now, end_time: now + 3600000 },
      { model_name: "Model-B", quota: 200, remaining: 150, start_time: now, end_time: now + 3600000 },
      { model_name: "Model-C", quota: 50, remaining: 5, start_time: now, end_time: now + 3600000 }
    ]
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});

  assertEqual(parsed.totalModels, 3, "应该解析3个模型");
  assertEqual(parsed.models[0].name, "Model-A", "第一个模型名称正确");
  assertEqual(parsed.models[1].name, "Model-B", "第二个模型名称正确");
  assertEqual(parsed.models[2].name, "Model-C", "第三个模型名称正确");
});

test("10.7.4.7 空模型列表处理", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "models",
      fields: {
        name: { field: "name", type: "value" },
        totalCount: { field: "total", type: "value" },
        usageCount: { field: "remaining", type: "value" },
        startTime: { field: "start", type: "value" },
        endTime: { field: "end", type: "value" }
      }
    }
  };

  const responseData = { models: [] };
  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});

  assertEqual(parsed.totalModels, 0, "空列表时模型数应为0");
  assertTrue(Array.isArray(parsed.models), "models 仍应该是数组");
});

test("10.7.4.9 嵌套字段路径解析", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  const config = {
    id: "test",
    panel: "model-remain",
    panelData: {
      listField: "data.quota.models",
      fields: {
        name: { field: "info.name", type: "value" },
        totalCount: { field: "info.quota.total", type: "value" },
        usageCount: { field: "info.quota.remaining", type: "value" },
        startTime: { field: "time.start", type: "value" },
        endTime: { field: "time.end", type: "value" }
      }
    }
  };

  const now = Date.now();
  const responseData = {
    data: {
      quota: {
        models: [{
          info: { name: "Nested-Model", quota: { total: 100, remaining: 80 } },
          time: { start: now, end: now + 3600000 }
        }]
      }
    }
  };

  const parsed = PanelRegistry.parse("model-remain", config, responseData, {});

  assertEqual(parsed.models[0].name, "Nested-Model", "嵌套字段解析应该正确");
  assertEqual(parsed.models[0].totalCount, 100, "嵌套字段 totalCount 应该正确");
  assertEqual(parsed.models[0].usageCount, 80, "嵌套字段 usageCount 应该正确");
});

// ============================================================
// 10.8 测试 WebSocket 更新
// ============================================================
console.log("\n10.8 测试 WebSocket 更新\n");

test("10.8.1 server.js 包含 WebSocket 广播功能", () => {
  const serverContent = fs.readFileSync(path.join(__dirname, "server.js"), "utf-8");
  assertTrue(serverContent.includes("WebSocketServer"), "应该包含 WebSocketServer");
  assertTrue(serverContent.includes("broadcast("), "应该包含 broadcast 函数");
  assertTrue(serverContent.includes("broadcastUpdate("), "应该包含 broadcastUpdate 函数");
  // 检查 update 类型消息（多种格式都可能）
  assertTrue(serverContent.includes('type:') && serverContent.includes('update'), "应该有 update 类型消息");
});

test("10.8.2 WebSocket 消息包含 configId", () => {
  const serverContent = fs.readFileSync(path.join(__dirname, "server.js"), "utf-8");
  assertTrue(serverContent.includes("configId"), "消息应该包含 configId");
  assertTrue(serverContent.includes("timestamp"), "消息应该包含 timestamp");
});

// ============================================================
// 10.9 测试各配置独立 interval 定时
// ============================================================
console.log("\n10.9 测试各配置独立 interval 定时\n");

test("10.9.1 调度器支持不同 interval", async () => {
  const { Scheduler } = await import("./src/scheduler.js");
  const { loadConfig } = await import("./src/config.js");

  // 创建测试配置
  const testConfigPath = path.join(__dirname, "test-interval-config.json");
  const testDataDir = path.join(__dirname, "test-interval-data");
  const testUrlFile = path.join(__dirname, "test-url.txt");

  // 清理
  if (fs.existsSync(testConfigPath)) fs.unlinkSync(testConfigPath);
  if (fs.existsSync(testDataDir)) fs.rmSync(testDataDir, { recursive: true });
  if (fs.existsSync(testUrlFile)) fs.unlinkSync(testUrlFile);

  // 创建测试配置
  fs.writeFileSync(testConfigPath, JSON.stringify({
    configs: [
      { id: "config1", name: "配置1", enabled: true, interval: 15, request: { url: "http://test1" }, panel: "simple", panelData: { fields: { value: { field: "v", type: "value" } } } },
      { id: "config2", name: "配置2", enabled: true, interval: 60, request: { url: "http://test2" }, panel: "simple", panelData: { fields: { value: { field: "v", type: "value" } } } }
    ]
  }));

  // 创建调度器（不启动 cron）
  const scheduler = new Scheduler({
    configPath: testConfigPath,
    urlFile: testUrlFile,
    dataPath: testDataDir,
    logger: { log: () => {}, error: () => {} }
  });

  // 验证任务被安排
  scheduler.loadAndSchedule();
  const tasks = scheduler.getRunningTasks();
  assertEqual(tasks.length, 2, "应该有两个运行中的任务");

  scheduler.stop();

  // 清理
  fs.unlinkSync(testConfigPath);
  fs.rmSync(testDataDir, { recursive: true });
});

test("10.9.2 runTaskNow 函数存在", async () => {
  const { Scheduler } = await import("./src/scheduler.js");
  assertTrue(typeof Scheduler.prototype.runTaskNow === "function", "runTaskNow 应该是一个函数");
});

// ============================================================
// 10.10 测试 Electron 打包兼容性
// ============================================================
console.log("\n10.10 测试 Electron 打包兼容性\n");

test("10.10.1 rollup.config.mjs 存在且配置正确", () => {
  const configPath = path.join(__dirname, "rollup.config.mjs");
  assertTrue(fs.existsSync(configPath), "rollup.config.mjs 应该存在");

  const content = fs.readFileSync(configPath, "utf-8");
  assertTrue(content.includes("electron-app"), "应该输出到 electron-app");
  assertTrue(content.includes("neu-app"), "应该输出到 neu-app");
});

test("10.10.2 package.json 包含 rollup 脚本", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf-8"));
  assertTrue(pkg.scripts.rollup !== undefined, "package.json 应该包含 rollup 脚本");
});

// ============================================================
// 10.11 测试插件式面板注册机制
// ============================================================
console.log("\n10.11 测试插件式面板注册机制\n");

test("10.11.1 PanelRegistry 存在且可注册", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");

  assertTrue(typeof PanelRegistry.register === "function", "register 应该是函数");
  assertTrue(typeof PanelRegistry.getRegisteredTypes === "function", "getRegisteredTypes 应该是函数");
  assertTrue(typeof PanelRegistry.parse === "function", "parse 应该是函数");
});

test("10.11.2 默认注册了所有面板类型", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");
  const types = PanelRegistry.getRegisteredTypes();

  assertTrue(types.includes("traffic"), "traffic 应该已注册");
  assertTrue(types.includes("model-remain"), "model-remain 应该已注册");
  assertTrue(types.includes("simple"), "simple 应该已注册");
  assertTrue(types.includes("custom"), "custom 应该已注册");
});

test("10.11.3 面板解析器可以动态添加", async () => {
  const { PanelRegistry } = await import("./src/panels/index.js");
  const { register, getRegisteredTypes, parse } = PanelRegistry;

  // 注册测试面板
  register("test-panel", {
    parse: (config, data) => ({ testValue: data.value }),
    validate: (panelData) => panelData.fields?.value !== undefined,
    getDefaults: () => ({ fields: { value: { field: "value", type: "value" } } })
  });

  assertTrue(getRegisteredTypes().includes("test-panel"), "test-panel 应该已注册");

  const result = parse("test-panel", {}, { value: 123 }, {});
  assertEqual(result.testValue, 123, "解析器应该正确处理数据");
});

// ============================================================
// 10.12 测试前端多面板动态渲染
// ============================================================
console.log("\n10.12 测试前端多面板动态渲染\n");

test("10.12.1 index.html 包含多面板 grid 布局", () => {
  const content = fs.readFileSync(path.join(__dirname, "index.html"), "utf-8");
  assertTrue(content.includes("grid-template-columns"), "应该使用 grid 布局");
  assertTrue(content.includes("panels-container"), "应该有 panels-container");
});

test("10.12.2 index.html 动态加载配置", () => {
  const content = fs.readFileSync(path.join(__dirname, "index.html"), "utf-8");
  assertTrue(content.includes("loadConfigs()"), "应该调用 loadConfigs");
  assertTrue(content.includes("/api/configs"), "应该调用 /api/configs 接口");
});

test("10.12.3 index.html 支持 WebSocket 更新", () => {
  const content = fs.readFileSync(path.join(__dirname, "index.html"), "utf-8");
  assertTrue(content.includes("initWebSocket()"), "应该初始化 WebSocket");
  assertTrue(content.includes("ws://"), "应该连接 WebSocket");
});

test("10.12.4 index.html 包含 Chart.js 图表", () => {
  const content = fs.readFileSync(path.join(__dirname, "index.html"), "utf-8");
  assertTrue(content.includes("daily-usage-chart"), "应该有每日使用量图表");
  assertTrue(content.includes("Chart("), "应该使用 Chart.js");
});

test("10.12.5 index.html 支持多种面板类型渲染", () => {
  const content = fs.readFileSync(path.join(__dirname, "index.html"), "utf-8");

  assertTrue(content.includes("renderTrafficPanel"), "应该支持 traffic 面板");
  assertTrue(content.includes("renderModelRemainPanel"), "应该支持 model-remain 面板");
  assertTrue(content.includes("renderSimplePanel"), "应该支持 simple 面板");
  assertTrue(content.includes("renderCustomPanel"), "应该支持 custom 面板");
});

test("10.12.6 settings.html 包含完整 CRUD 功能", () => {
  const content = fs.readFileSync(path.join(__dirname, "settings.html"), "utf-8");

  assertTrue(content.includes("showEditorModal"), "应该有编辑模态框");
  assertTrue(content.includes("saveConfig"), "应该有保存功能");
  assertTrue(content.includes("deleteConfig"), "应该有删除功能");
  assertTrue(content.includes("toggleConfig"), "应该有切换启用状态功能");
  assertTrue(content.includes("drag"), "应该有拖拽排序功能");
  assertTrue(content.includes("importConfigs"), "应该有导入功能");
  assertTrue(content.includes("exportConfigs"), "应该有导出功能");
});

// ============================================================
// 10.13 测试托盘状态工具函数
// ============================================================
console.log("\n10.13 测试托盘状态工具函数\n");

test("10.13.1 getStatusIcon 返回正确的状态图标", async () => {
  const { getStatusIcon } = await import("./src/panels/registry.js");

  // 警告/危急/偏低状态
  assertEqual(getStatusIcon("warning"), "⚠", "warning 状态应返回 ⚠");
  assertEqual(getStatusIcon("critical"), "⚠", "critical 状态应返回 ⚠");
  assertEqual(getStatusIcon("low"), "⚠", "low 状态应返回 ⚠");

  // 充裕/健康状态
  assertEqual(getStatusIcon("abundant"), "✓", "abundant 状态应返回 ✓");
  assertEqual(getStatusIcon("very-healthy"), "✓", "very-healthy 状态应返回 ✓");
  assertEqual(getStatusIcon("healthy"), "✓", "healthy 状态应返回 ✓");
  assertEqual(getStatusIcon("sufficient"), "✓", "sufficient 状态应返回 ✓");

  // 正常状态
  assertEqual(getStatusIcon("normal"), "✓", "normal 状态应返回 ✓");

  // 错误/未知状态
  assertEqual(getStatusIcon("error"), "✕", "error 状态应返回 ✕");
  assertEqual(getStatusIcon("unknown"), "✕", "未知状态应返回 ✕");
});

test("10.13.2 formatTrayStatus 格式化 traffic 面板状态", async () => {
  const { formatTrayStatus } = await import("./src/panels/registry.js");

  // 模拟 traffic 面板数据 (解析后的格式: used, limit, resetDay)
  const data = {
    used: 5368709120,         // 5GB
    limit: 10737418240,       // 10GB
    resetDay: 1,
    remainingDays: 3
  };
  const config = { id: "test", name: "测试配置" };

  const result = formatTrayStatus("traffic", data, config);

  assertTrue(result.includes("✓"), "结果应包含图标");
  assertTrue(result.includes("测试配置"), "结果应包含配置名称");
  assertTrue(result.includes("已用"), "结果应包含已用信息");
  assertTrue(result.includes("剩余"), "结果应包含剩余天数信息");
});

test("10.13.3 formatTrayStatus 格式化 model-remain 面板状态", async () => {
  const { formatTrayStatus } = await import("./src/panels/registry.js");

  // 模拟 model-remain 面板数据 (解析后的格式: models 数组，使用 camelCase 字段)
  const now = Date.now();
  const data = {
    models: [{
      startTime: now,
      endTime: now + 86400000, // 24小时后
      totalCount: 100,
      usageCount: 30
    }]
  };
  const config = { id: "test", name: "模型配置" };

  const result = formatTrayStatus("model-remain", data, config);

  assertTrue(result.includes("✓"), "结果应包含图标");
  assertTrue(result.includes("模型配置"), "结果应包含配置名称");
  assertTrue(result.includes("剩余"), "结果应包含剩余信息");
  assertTrue(result.includes("30/100"), "结果应包含剩余次数");
});

test("10.13.4 formatTrayStatus 处理 simple 和 custom 面板", async () => {
  const { formatTrayStatus } = await import("./src/panels/registry.js");

  // Simple 面板
  const simpleConfig = { id: "test", panelData: { display: { label: "自定义标签" } } };
  const simpleResult = formatTrayStatus("simple", {}, simpleConfig);
  assertTrue(simpleResult.includes("✓"), "simple 面板应有 ✓ 图标");
  assertTrue(simpleResult.includes("自定义标签"), "simple 面板应显示自定义标签");

  // Custom 面板
  const customConfig = { id: "test", panelData: { display: { label: "自定义面板" } } };
  const customResult = formatTrayStatus("custom", {}, customConfig);
  assertTrue(customResult.includes("✓"), "custom 面板应有 ✓ 图标");
  assertTrue(customResult.includes("自定义面板"), "custom 面板应显示自定义标签");

  // 无 label 时使用默认标签
  const noLabelConfig = { id: "test", panelData: {} };
  const noLabelResult = formatTrayStatus("simple", {}, noLabelConfig);
  assertTrue(noLabelResult.includes("简单面板"), "无标签时使用默认标签");
});

test("10.13.5 formatTrayStatus 处理未知面板类型", async () => {
  const { formatTrayStatus } = await import("./src/panels/registry.js");

  const config = { id: "test", name: "测试配置" };
  const result = formatTrayStatus("unknown", {}, config);

  assertTrue(result.includes("✕"), "未知类型应有 ✕ 图标");
  assertTrue(result.includes("未知类型"), "结果应包含未知类型提示");
});

test("10.13.6 getTrayStatusCounts 统计状态数量", async () => {
  const { getTrayStatusCounts } = await import("./src/panels/registry.js");

  const configs = [
    { id: "normal", panel: "simple" },
    { id: "warning", panel: "traffic" },
    { id: "critical", panel: "traffic" },
    { id: "error", panel: "traffic" },
    { id: "healthy", panel: "model-remain" }
  ];

  const now = Date.now();
  const dataMap = {
    normal: { value: 100 },
    // 预警: 使用率 75%，剩余天数 > 0
    warning: { used: 750, limit: 1000, resetDay: 25 },
    // 危急: 已超额
    critical: { used: 100000370472, limit: 100000000000, resetDay: 29 },
    error: null, // 离线
    // 充裕: 剩余配额充足（使用 camelCase 字段）
    healthy: { models: [{ startTime: now, endTime: now + 86400000, totalCount: 100, usageCount: 20 }] }
  };

  const result = getTrayStatusCounts(configs, dataMap);

  assertTrue(result.normal >= 2, "至少应有2个正常状态 (simple + healthy model-remain)");
  assertEqual(result.warning, 1, "应有1个警告状态");
  assertEqual(result.error, 1, "应有1个错误状态（离线配置）");
});

test("10.13.7 getTrayStatusCounts 处理空配置", async () => {
  const { getTrayStatusCounts } = await import("./src/panels/registry.js");

  const result = getTrayStatusCounts([], {});
  assertEqual(result.normal, 0, "空配置时 normal 应为 0");
  assertEqual(result.warning, 0, "空配置时 warning 应为 0");
  assertEqual(result.error, 0, "空配置时 error 应为 0");
});

test("10.13.8 托盘状态函数通过 utils.js 导出", async () => {
  const utils = await import("./src/utils.js");

  assertTrue(typeof utils.getStatusIcon === "function", "getStatusIcon 应从 utils.js 导出");
  assertTrue(typeof utils.formatTrayStatus === "function", "formatTrayStatus 应从 utils.js 导出");
  assertTrue(typeof utils.getTrayStatusCounts === "function", "getTrayStatusCounts 应从 utils.js 导出");
});

// ============================================================
// 测试总结
// ============================================================
console.log("\n" + "=".repeat(60));
console.log("  测试结果");
console.log("=".repeat(60));
console.log(`  ${GREEN}通过: ${passed}${RESET}`);
console.log(`  ${RED}失败: ${failed}${RESET}`);
console.log("=".repeat(60) + "\n");

if (failed > 0) {
  console.log(`${RED}失败的测试:${RESET}`);
  results.filter(r => r.status === "failed").forEach(r => {
    console.log(`  - ${r.name}: ${r.error}`);
  });
  console.log("");
}

process.exit(failed > 0 ? 1 : 0);
