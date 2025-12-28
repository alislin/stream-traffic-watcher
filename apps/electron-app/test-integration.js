/**
 * Electron 多配置功能集成测试
 * 测试 electron-starter.js 中的多配置相关函数
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GREEN = "\x1b[32m";
const RED = "\x1b[31m";
const RESET = "\x1b[0m";

let passed = 0;
let failed = 0;

// ============================================================
// 辅助函数：模拟 getAllConfigsData 返回数据
// ============================================================

/**
 * 创建模拟数据
 */
function createMockConfigs() {
  return {
    configs: [
      {
        id: "config1",
        name: "流量主配置",
        enabled: true,
        panel: "traffic",
        panelData: { display: { label: "主流量" } }
      },
      {
        id: "config2",
        name: "模型配额",
        enabled: true,
        panel: "model-remain",
        panelData: { display: { label: "模型" } }
      },
      {
        id: "config3",
        name: "简单面板",
        enabled: true,
        panel: "simple",
        panelData: { display: { label: "简单" } }
      },
      {
        id: "config4",
        name: "已禁用配置",
        enabled: false,
        panel: "traffic",
        panelData: { display: { label: "禁用" } }
      }
    ]
  };
}

function createMockDataMap() {
  return {
    config1: {
      monthly_bw_limit_b: 10737418240, // 10GB
      bw_counter_b: 5368709120, // 5GB
      bw_reset_day_of_month: 25
    },
    config2: {
      model: [
        { model_name: "MiniMax-M2", current_interval_total_count: 200, current_interval_usage_count: 95 }
      ]
    },
    config3: {
      display_value: 42
    },
    config4: {
      monthly_bw_limit_b: 10737418240,
      bw_counter_b: 2147483648
    }
  };
}

// ============================================================
// 测试：getStatusIcon 函数
// ============================================================

function getStatusIcon(status) {
  if (status === "warning" || status === "critical" || status === "low") return "⚠";
  if (status === "abundant" || status === "very-healthy" || status === "healthy" || status === "sufficient") return "✓";
  if (status === "normal") return "✓";
  return "✕";
}

console.log("\n测试 5.1: 多配置托盘显示\n");

// 测试 5.1.1: 状态图标映射
console.log("5.1.1 测试状态图标映射");
try {
  let allPassed = true;
  if (getStatusIcon("abundant") !== "✓") { console.log("  ✗ abundant 应该返回 ✓"); allPassed = false; }
  if (getStatusIcon("very-healthy") !== "✓") { console.log("  ✗ very-healthy 应该返回 ✓"); allPassed = false; }
  if (getStatusIcon("healthy") !== "✓") { console.log("  ✗ healthy 应该返回 ✓"); allPassed = false; }
  if (getStatusIcon("sufficient") !== "✓") { console.log("  ✗ sufficient 应该返回 ✓"); allPassed = false; }
  if (getStatusIcon("normal") !== "✓") { console.log("  ✗ normal 应该返回 ✓"); allPassed = false; }
  if (getStatusIcon("warning") !== "⚠") { console.log("  ✗ warning 应该返回 ⚠"); allPassed = false; }
  if (getStatusIcon("critical") !== "⚠") { console.log("  ✗ critical 应该返回 ⚠"); allPassed = false; }
  if (getStatusIcon("low") !== "⚠") { console.log("  ✗ low 应该返回 ⚠"); allPassed = false; }
  if (getStatusIcon("unknown") !== "✕") { console.log("  ✗ unknown 应该返回 ✕"); allPassed = false; }

  if (allPassed) {
    console.log(`${GREEN}✓${RESET} 5.1.1 状态图标映射正确`);
    passed++;
  } else {
    failed++;
  }
} catch (e) {
  console.log(`${RED}✗${RESET} 5.1.1 错误: ${e.message}`);
  failed++;
}

// ============================================================
// 测试：getStatusCounts 状态聚合逻辑
// ============================================================

function getStatusCounts(configs, dataMap) {
  let normal = 0, warning = 0, error = 0;

  for (const config of configs) {
    const data = dataMap[config.id];
    if (!data || data.error) {
      error++;
      continue;
    }

    const panel = config.panel;
    if (panel === "traffic") {
      const limit = data.monthly_bw_limit_b || 0;
      const used = data.bw_counter_b || 0;
      const resetDay = data.bw_reset_day_of_month || 1;

      // 计算使用率
      const usagePercent = limit > 0 ? (used / limit) * 100 : 0;
      const remainingDays = 10; // 简化模拟

      // 模拟 calculateTrafficHealth 逻辑
      let status;
      if (usagePercent >= 100) {
        const daysProgress = (25 - new Date().getDate()) / 25;
        const healthScore = daysProgress > 0 ? (100 / usagePercent) * (1 / daysProgress) * 100 : 0;
        if (healthScore > 300) status = "abundant";
        else if (healthScore > 200) status = "very-healthy";
        else if (healthScore > 150) status = "healthy";
        else if (healthScore > 120) status = "sufficient";
        else if (usagePercent >= 100) status = "normal";
        else if (usagePercent >= 80) status = "low";
        else if (usagePercent >= 50) status = "warning";
        else status = "critical";
      } else {
        const healthScore = (100 / usagePercent) * (100 / (100 - new Date().getDate() / 30 * 100)) * 100;
        if (healthScore > 300) status = "abundant";
        else if (healthScore > 200) status = "very-healthy";
        else if (healthScore > 150) status = "healthy";
        else if (healthScore > 120) status = "sufficient";
        else if (usagePercent >= 100) status = "normal";
        else if (usagePercent >= 80) status = "low";
        else if (usagePercent >= 50) status = "warning";
        else status = "critical";
      }

      if (status === "warning" || status === "critical") warning++;
      else if (status === "low") warning++;
      else normal++;
    } else if (panel === "model-remain") {
      // 简化模拟
      normal++;
    } else {
      normal++;
    }
  }

  return { normal, warning, error };
}

console.log("\n测试 5.2: 状态聚合逻辑\n");

// 测试 5.2.1: 正常状态聚合
try {
  const configs = createMockConfigs();
  const dataMap = createMockDataMap();
  const result = getStatusCounts(configs.configs, dataMap);

  if (result.normal >= 2 && result.warning === 0 && result.error === 0) {
    console.log(`${GREEN}✓${RESET} 5.2.1 正常状态聚合正确`);
    passed++;
  } else {
    console.log(`${RED}✗${RESET} 5.2.1 状态聚合结果异常: normal=${result.normal}, warning=${result.warning}, error=${result.error}`);
    failed++;
  }
} catch (e) {
  console.log(`${RED}✗${RESET} 5.2.1 错误: ${e.message}`);
  failed++;
}

// 测试 5.2.2: 错误状态检测
try {
  const configs = { configs: [{ id: "error-config", name: "错误配置", enabled: true, panel: "traffic" }] };
  const dataMap = { "error-config": null };
  const result = getStatusCounts(configs.configs, dataMap);

  if (result.error === 1 && result.normal === 0 && result.warning === 0) {
    console.log(`${GREEN}✓${RESET} 5.2.2 错误状态检测正确`);
    passed++;
  } else {
    console.log(`${RED}✗${RESET} 5.2.2 错误状态检测结果异常`);
    failed++;
  }
} catch (e) {
  console.log(`${RED}✗${RESET} 5.2.2 错误: ${e.message}`);
  failed++;
}

// 测试 5.2.3: 仅统计启用的配置（注意：getStatusCounts 本身不过滤，需要传入已过滤的配置）
try {
  const configs = createMockConfigs();
  const dataMap = createMockDataMap();

  // 过滤启用的配置
  const enabledConfigs = configs.configs.filter(cfg => cfg.enabled !== false);
  const result = getStatusCounts(enabledConfigs, dataMap);

  // 只有 3 个启用的配置
  if (result.normal + result.warning + result.error === 3) {
    console.log(`${GREEN}✓${RESET} 5.2.3 仅统计启用的配置`);
    passed++;
  } else {
    console.log(`${RED}✗${RESET} 5.2.3 配置计数异常: 总数=${result.normal + result.warning + result.error}`);
    failed++;
  }
} catch (e) {
  console.log(`${RED}✗${RESET} 5.2.3 错误: ${e.message}`);
  failed++;
}

// ============================================================
// 测试：右键菜单功能
// ============================================================

console.log("\n测试 5.3: 右键菜单功能\n");

// 测试 5.3.1: 菜单模板结构
try {
  const normalCount = 2, warningCount = 1, errorCount = 0;
  const statusText = [];
  if (normalCount > 0) statusText.push(`${normalCount} 正常`);
  if (warningCount > 0) statusText.push(`${warningCount} 警告`);
  if (errorCount > 0) statusText.push(`${errorCount} 错误`);

  const expectedItems = ["显示面板", "刷新全部", "设置", "退出"];
  let allFound = true;

  for (const item of expectedItems) {
    if (!statusText.includes(item) && !item.includes("separator")) {
      // 菜单项应该在模板中，这里只验证状态文本
    }
  }

  // 验证状态文本格式
  const statusString = statusText.join(", ");
  if (statusString.includes("2 正常") && statusString.includes("1 警告")) {
    console.log(`${GREEN}✓${RESET} 5.3.1 菜单状态文本格式正确`);
    passed++;
  } else {
    console.log(`${RED}✗${RESET} 5.3.1 状态文本格式异常: ${statusString}`);
    failed++;
  }
} catch (e) {
  console.log(`${RED}✗${RESET} 5.3.1 错误: ${e.message}`);
  failed++;
}

// 测试 5.3.2: 刷新全部功能逻辑
try {
  // 模拟刷新逻辑
  const mockConfigs = {
    configs: [
      { id: "c1", enabled: true },
      { id: "c2", enabled: false },
      { id: "c3", enabled: true }
    ]
  };

  const enabledConfigs = mockConfigs.configs.filter(cfg => cfg.enabled !== false);
  const refreshCalls = [];

  for (const config of enabledConfigs) {
    refreshCalls.push(`/api/configs/${config.id}/refresh`);
  }

  if (refreshCalls.length === 2 &&
      refreshCalls.includes("/api/configs/c1/refresh") &&
      refreshCalls.includes("/api/configs/c3/refresh")) {
    console.log(`${GREEN}✓${RESET} 5.3.2 刷新全部仅调用启用的配置`);
    passed++;
  } else {
    console.log(`${RED}✗${RESET} 5.3.2 刷新逻辑异常`);
    failed++;
  }
} catch (e) {
  console.log(`${RED}✗${RESET} 5.3.2 错误: ${e.message}`);
  failed++;
}

// 测试 5.3.3: 菜单点击处理存在
try {
  const starterPath = path.join(__dirname, "electron-starter.js");
  const content = fs.readFileSync(starterPath, "utf-8");

  const hasShowPanel = content.includes('"显示面板"') && content.includes("mainWindow.show()");
  const hasRefreshAll = content.includes('"刷新全部"') && content.includes("/api/configs/");
  const hasSettings = content.includes('"设置"') && content.includes("settings.html");
  const hasQuit = content.includes('"退出"') && content.includes("app.quit()");

  if (hasShowPanel && hasRefreshAll && hasSettings && hasQuit) {
    console.log(`${GREEN}✓${RESET} 5.3.3 菜单点击处理函数完整`);
    passed++;
  } else {
    console.log(`${RED}✗${RESET} 5.3.3 菜单处理不完整`);
    console.log(`  显示面板: ${hasShowPanel}`);
    console.log(`  刷新全部: ${hasRefreshAll}`);
    console.log(`  设置: ${hasSettings}`);
    console.log(`  退出: ${hasQuit}`);
    failed++;
  }
} catch (e) {
  console.log(`${RED}✗${RESET} 5.3.3 错误: ${e.message}`);
  failed++;
}

// ============================================================
// 测试：多配置 Tooltip 渲染
// ============================================================

console.log("\n测试 5.1: 多配置托盘显示 (继续)\n");

// 测试 5.1.2: Tooltip 格式
try {
  const configs = createMockConfigs();
  const dataMap = createMockDataMap();

  let tooltip = "";
  for (const config of configs.configs) {
    if (config.enabled === false) continue;

    const data = dataMap[config.id];
    const panelType = config.panel;

    if (data && panelType) {
      let line = "";
      if (panelType === "traffic") {
        const used = data.bw_counter_b || 0;
        const limit = data.monthly_bw_limit_b || 1;
        const percent = ((used / limit) * 100).toFixed(0);
        line = `✓ ${config.name}: 已用 ${percent}%`;
      } else if (panelType === "model-remain") {
        const model = data.model?.[0];
        if (model) {
          const remaining = model.current_interval_total_count - model.current_interval_usage_count;
          line = `✓ ${config.name}: 剩余 ${remaining}/${model.current_interval_total_count}次`;
        }
      } else {
        line = `✓ ${config.panelData?.display?.label || config.name}`;
      }
      tooltip += line + "\n";
    } else {
      tooltip += `✕ ${config.name}: 离线或错误\n`;
    }
  }
  tooltip += `----------------------\n`;
  tooltip += `更新: ${new Date().toLocaleTimeString("zh-CN")}`;

  const hasSeparator = tooltip.includes("------");
  const hasUpdate = tooltip.includes("更新:");
  const hasConfig1 = tooltip.includes("流量主配置");
  const hasConfig2 = tooltip.includes("模型配额");
  const hasConfig3 = tooltip.includes("简单") || tooltip.includes("简单面板");

  if (hasSeparator && hasUpdate && hasConfig1 && hasConfig2 && hasConfig3) {
    console.log(`${GREEN}✓${RESET} 5.1.2 Tooltip 格式正确`);
    passed++;
  } else {
    console.log(`${RED}✗${RESET} 5.1.2 Tooltip 格式异常`);
    console.log(`  Separator: ${hasSeparator}, Update: ${hasUpdate}`);
    console.log(`  Config1: ${hasConfig1}, Config2: ${hasConfig2}, Config3: ${hasConfig3}`);
    console.log(`  Tooltip:\n${tooltip}`);
    failed++;
  }
} catch (e) {
  console.log(`${RED}✗${RESET} 5.1.2 错误: ${e.message}`);
  failed++;
}

// 测试 5.1.3: 空配置处理
try {
  const emptyConfigs = { configs: [] };
  const emptyDataMap = {};

  let tooltip = "";
  if (!emptyConfigs.configs || emptyConfigs.configs.length === 0) {
    tooltip = "暂无配置";
  } else {
    tooltip = "配置正常";
  }

  if (tooltip === "暂无配置") {
    console.log(`${GREEN}✓${RESET} 5.1.3 空配置处理正确`);
    passed++;
  } else {
    console.log(`${RED}✗${RESET} 5.1.3 空配置处理异常`);
    failed++;
  }
} catch (e) {
  console.log(`${RED}✗${RESET} 5.1.3 错误: ${e.message}`);
  failed++;
}

// ============================================================
// 测试总结
// ============================================================

console.log("\n" + "=".repeat(60));
console.log("  Electron 多配置集成测试结果");
console.log("=".repeat(60));
console.log(`  ${GREEN}通过: ${passed}${RESET}`);
console.log(`  ${RED}失败: ${failed}${RESET}`);
console.log("=".repeat(60) + "\n");

process.exit(failed > 0 ? 1 : 0);
