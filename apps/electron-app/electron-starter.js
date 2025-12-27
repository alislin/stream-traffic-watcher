import { app, BrowserWindow, Tray, Menu, nativeImage } from "electron";
import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const hostname = "127.0.0.1";
const port = 23110;
let tray = null;
let mainWindow;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 从打包后的 utils.cjs 导入工具函数
let formatBytes, calculateRemainingDays, calculateTrafficHealth, calculateModelHealth, get;

async function loadUtils() {
  try {
    const utils = await import("./app/utils.cjs");
    formatBytes = utils.formatBytes || ((b) => "N/A");
    calculateRemainingDays = utils.calculateRemainingDays || ((d) => 0);
    calculateTrafficHealth = utils.calculateTrafficHealth || (() => ({ health: 100, status: "normal", statusText: "正常" }));
    calculateModelHealth = utils.calculateModelHealth || (() => ({ health: 100, status: "normal", statusText: "正常", remainingCount: 0 }));
    get = utils.get || (async () => null);
    console.log("工具函数加载成功");
  } catch (e) {
    console.error("加载工具函数失败:", e);
    // 使用本地兜底实现
    formatBytes = (bytes) => {
      if (bytes === null || bytes === undefined) return "N/A";
      const units = ["B", "KB", "MB", "GB", "TB"];
      let unitIndex = 0;
      let value = bytes;
      while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex++;
      }
      return `${value.toFixed(2)} ${units[unitIndex]}`;
    };
    calculateRemainingDays = (resetDay) => {
      const today = new Date();
      const currentDay = today.getDate();
      if (resetDay > currentDay) {
        return resetDay - currentDay;
      } else {
        const daysInNextMonth = new Date(today.getFullYear(), today.getMonth() + 2, 0).getDate();
        return daysInNextMonth - currentDay + resetDay;
      }
    };
    calculateTrafficHealth = () => ({ health: 100, status: "normal", statusText: "正常" });
    calculateModelHealth = () => ({ health: 100, status: "normal", statusText: "正常", remainingCount: 0 });
    get = async (url) => {
      const https = await import("https");
      return new Promise((resolve) => {
        https.get(url, (res) => {
          let data = "";
          res.on("data", (chunk) => data += chunk);
          res.on("end", () => resolve(JSON.parse(data)));
        }).on("error", () => resolve(null));
      });
    };
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 970,
    height: 750,
    webPreferences: {
      nodeIntegration: true,
    },
    autoHideMenuBar: true, // 隐藏菜单栏
    icon: path.join(__dirname, "assets", "stream-traffic.png"), // 窗口图标
  });

  // 添加重试逻辑
  const tryLoad = () => {
    mainWindow.loadURL(`http://${hostname}:${port}/`).catch((err) => {
      console.log("Retrying in 1 second...");
      setTimeout(tryLoad, 1000);
    });
  };

  mainWindow.on("close", (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  tryLoad();
}

function updateContextMenu(normalCount, warningCount, errorCount) {
  const statusText = [];
  if (normalCount > 0) statusText.push(`${normalCount} 正常`);
  if (warningCount > 0) statusText.push(`${warningCount} 警告`);
  if (errorCount > 0) statusText.push(`${errorCount} 错误`);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "显示面板",
      click: () => {
        if (mainWindow) {
          mainWindow.show();
        }
      },
    },
    {
      label: "刷新全部",
      click: async () => {
        try {
          const configs = await get(`http://${hostname}:${port}/api/configs`);
          if (configs && configs.configs) {
            for (const config of configs.configs) {
              if (config.enabled !== false) {
                await fetch(`http://${hostname}:${port}/api/configs/${config.id}/refresh`, { method: "POST" });
              }
            }
          }
          updateTrayData();
        } catch (e) {
          console.error("刷新失败:", e);
        }
      },
    },
    {
      label: "设置",
      click: () => {
        if (mainWindow) {
          mainWindow.loadURL(`http://${hostname}:${port}/settings.html`);
          mainWindow.show();
        }
      },
    },
    { type: "separator" },
    {
      label: "退出",
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
}

function createTray() {
  const iconPath = path.join(__dirname, "assets", "stream-traffic.png");
  const icon = nativeImage.createFromPath(iconPath);

  tray = new Tray(icon);

  // 初始状态
  tray.setToolTip("正在加载...");
  updateContextMenu(0, 0, 0);

  tray.on("click", () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
      }
    }
  });
}

// 在 Electron 应用准备就绪后打开外部链接
app.whenReady().then(async () => {
  // 先加载工具函数
  await loadUtils();

  createWindow();
  createTray();

  const appPath = app.isPackaged ? process.env.PORTABLE_EXECUTABLE_DIR : __dirname;
  // const appPath = app.isPackaged ? process.execPath : __dirname;

  // 启动 server.js
  import("./app/server.cjs").then((module) => {
    module.flowServer({
      port: port,
      path: appPath,
    });
    updateTrayData(); // 首次更新
    setInterval(updateTrayData, 5 * 60 * 1000); // 每 5 分钟更新一次
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  if (tray) {
    tray.destroy();
  }
});

/**
 * 获取所有配置的状态数据
 */
async function getAllConfigsData() {
  try {
    const configs = await get(`http://${hostname}:${port}/api/configs`);
    // API 返回 { configs: [...] } 结构
    if (!configs || !configs.configs || configs.configs.length === 0) {
      return { configs: [], dataMap: {} };
    }

    // 获取启用的配置
    const enabledConfigs = configs.configs.filter(cfg => cfg.enabled !== false);

    const dataMap = {};
    for (const config of enabledConfigs) {
      try {
        const data = await get(`http://${hostname}:${port}/data/${config.id}/current.json`);
        dataMap[config.id] = data;
      } catch (e) {
        console.error(`获取配置 ${config.id} 数据失败:`, e);
        dataMap[config.id] = null;
      }
    }

    return { configs: enabledConfigs, dataMap };
  } catch (e) {
    console.error("获取配置数据失败:", e);
    return { configs: [], dataMap: {} };
  }
}

/**
 * 获取状态图标
 */
function getStatusIcon(status) {
  if (status === "warning" || status === "critical" || status === "low") return "⚠";
  if (status === "abundant" || status === "very-healthy" || status === "healthy" || status === "sufficient") return "✓";
  if (status === "normal") return "✓";
  return "✕";
}

/**
 * 格式化配置状态文本
 * @param {string} panelType - 面板类型 (traffic, model-remain, simple, custom)
 * @param {object} data - 配置数据
 * @param {object} config - 完整配置对象 (用于获取 display)
 * @returns {string} 格式化后的状态文本
 */
function formatConfigStatus(panelType, data, config) {
  switch (panelType) {
    case "traffic": {
      const limit = data.monthly_bw_limit_b || 0;
      const used = data.bw_counter_b || 0;
      const resetDay = data.bw_reset_day_of_month || 1;
      const health = calculateTrafficHealth(used, limit, resetDay);
      const remainingDays = calculateRemainingDays(resetDay);
      const icon = getStatusIcon(health.status);
      return `${icon} ${config.name}: 已用 ${health.health}%, 剩余${remainingDays}天 (${health.statusText})`;
    }
    case "model-remain": {
      const health = calculateModelHealth(data.model || {});
      const icon = getStatusIcon(health.status);
      return `${icon} ${config.name}: 剩余 ${health.remainingCount}/${health.totalCount}次 (${health.statusText})`;
    }
    case "simple": {
      const icon = getStatusIcon("normal");
      return `${icon} ${config.panelData?.display?.label || "简单面板"}`;
    }
    case "custom": {
      const icon = getStatusIcon("normal");
      return `${icon} ${config.panelData?.display?.label || "自定义面板"}`;
    }
    default: {
      const icon = getStatusIcon("error");
      return `${icon} ${config.name}: 未知类型`;
    }
  }
}

/**
 * 获取聚合状态计数
 */
function getStatusCounts(configs, dataMap) {
  let normal = 0, warning = 0, error = 0;

  for (const config of configs) {
    const data = dataMap[config.id];
    if (!data || data.error) {
      error++;
      continue;
    }

    // 根据面板类型计算状态
    const panel = config.panel;
    if (panel === "traffic") {
      const health = calculateTrafficHealth(
        data.monthly_bw_limit_b || 0,
        data.bw_counter_b || 0,
        data.bw_reset_day_of_month || 1
      );
      if (health.status === "warning" || health.status === "critical") warning++;
      else if (health.status === "abundant" || health.status === "very-healthy" || health.status === "healthy") normal++;
      else normal++;
    } else if (panel === "model-remain") {
      const health = calculateModelHealth(data.model || {});
      if (health.status === "warning" || health.status === "critical") warning++;
      else normal++;
    } else {
      normal++;
    }
  }

  return { normal, warning, error };
}

/**
 * 更新托盘数据
 */
async function updateTrayData() {
  try {
    const { configs, dataMap } = await getAllConfigsData();

    if (!configs || configs.length === 0) {
      tray.setToolTip("暂无配置");
      updateContextMenu(0, 0, 0);
      return;
    }

    const statusCounts = getStatusCounts(configs, dataMap);

    // 构建 Tooltip
    let tooltip = "";
    for (const config of configs) {
      const data = dataMap[config.id];
      const panelType = config.panel;

      if (data && !data.error && panelType) {
        tooltip += formatConfigStatus(panelType, data, config) + "\n";
      } else {
        tooltip += `✕ ${config.name}: 离线或错误\n`;
      }
    }

    tooltip += `----------------------\n`;
    tooltip += `更新: ${new Date().toLocaleTimeString("zh-CN")}`;

    tray.setToolTip(tooltip);
    updateContextMenu(statusCounts.normal, statusCounts.warning, statusCounts.error);
  } catch (e) {
    console.error("更新托盘数据失败:", e);
    tray.setToolTip("获取数据失败");
  }
}
