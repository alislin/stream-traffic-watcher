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
let formatBytes, calculateRemainingDays, calculateTrafficHealth, calculateModelHealth, get,
    getStatusIcon, formatTrayStatus, getTrayStatusCounts;

async function loadUtils() {
  try {
    const utils = await import("./app/utils.cjs");
    formatBytes = utils.formatBytes || ((b) => "N/A");
    calculateRemainingDays = utils.calculateRemainingDays || ((d) => 0);
    calculateTrafficHealth = utils.calculateTrafficHealth || (() => ({ health: 100, status: "normal", statusText: "正常" }));
    calculateModelHealth = utils.calculateModelHealth || (() => ({ health: 100, status: "normal", statusText: "正常", remainingCount: 0 }));
    get = utils.get || (async () => null);
    getStatusIcon = utils.getStatusIcon || ((status) => "✓");
    formatTrayStatus = utils.formatTrayStatus || ((panelType, data, config) => `${config.name}: 状态正常`);
    getTrayStatusCounts = utils.getTrayStatusCounts || (() => ({ normal: 0, warning: 0, error: 0 }));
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
    getStatusIcon = (status) => {
      if (status === "warning" || status === "critical" || status === "low") return "⚠";
      if (status === "abundant" || status === "very-healthy" || status === "healthy" || status === "sufficient") return "✓";
      if (status === "normal") return "✓";
      return "✕";
    };
    formatTrayStatus = (panelType, data, config) => `${config.name}: 状态正常`;
    getTrayStatusCounts = () => ({ normal: 0, warning: 0, error: 0 });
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

  // 在创建窗口前检查更新
  const UpdateChecker = (await import("./app/update.cjs")).default || (await import("./app/update.cjs"));
  const shouldQuit = await UpdateChecker.checkAndPerformUpdate(app.quit, true);
  if (shouldQuit) {
    return;
  }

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

  // 启动后每 10 分钟定时检查更新
  UpdateChecker.startPeriodicCheck(app.quit, 10 * 60 * 1000, true);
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

    const statusCounts = getTrayStatusCounts(configs, dataMap);

    // 构建 Tooltip
    let tooltip = "";
    for (const config of configs) {
      const data = dataMap[config.id];
      const panelType = config.panel;

      if (data && !data.error && panelType) {
        tooltip += formatTrayStatus(panelType, data, config) + "\n";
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
