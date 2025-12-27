// src/scheduler.js - 调度器模块
import cron from "node-cron";
import { loadConfig, getEnabledConfigs } from "./config.js";
import { DataStore } from "./dataStore.js";
import "./panels/index.js";
import { PanelRegistry } from "./panels/registry.js";
import fetch from "node-fetch";

/**
 * 配置调度器
 * 管理多个配置的独立定时任务
 */
export class Scheduler {
  constructor(options = {}) {
    this.configPath = options.configPath || "data/config.json";
    this.urlFile = options.urlFile || "url.txt";
    this.dataPath = options.dataPath || "data";
    this.logger = options.logger || console;
    this.dataStore = new DataStore(this.dataPath);
    this.tasks = new Map(); // configId -> task
    this.onUpdate = options.onUpdate || (() => {});
  }

  /**
   * 启动调度器
   */
  start() {
    this.loadAndSchedule();
    this.logger.log("调度器已启动");
  }

  /**
   * 停止调度器
   */
  stop() {
    this.tasks.forEach((task, configId) => {
      this.stopTask(configId);
    });
    this.logger.log("调度器已停止");
  }

  /**
   * 重新加载配置
   */
  reload() {
    this.stop();
    this.start();
  }

  /**
   * 加载配置并安排任务
   */
  loadAndSchedule() {
    const config = loadConfig({
      configPath: this.configPath,
      urlFile: this.urlFile,
    });

    // 检查是否是兼容模式（无 config.json）
    const hasConfigFile = fs.existsSync(this.configPath);
    if (!hasConfigFile && fs.existsSync(this.urlFile)) {
      // 兼容模式：创建默认配置
      const defaultConfig = loadConfig({
        configPath: this.configPath,
        urlFile: this.urlFile,
      });
      if (defaultConfig.configs?.length > 0) {
        this.scheduleConfig(defaultConfig.configs[0]);
      }
      return;
    }

    const enabledConfigs = getEnabledConfigs(config);
    enabledConfigs.forEach((cfg) => {
      this.scheduleConfig(cfg);
    });
  }

  /**
   * 为单个配置安排任务
   * @param {object} configItem - 配置项
   */
  scheduleConfig(configItem) {
    const { id, interval } = configItem;
    const cronExpression = `*/${interval} * * * *`;

    if (this.tasks.has(id)) {
      this.stopTask(id);
    }

    try {
      const task = cron.schedule(cronExpression, async () => {
        await this.runTask(configItem);
      });

      this.tasks.set(id, task);
      this.logger.log(`任务已安排 [${id}]: 每 ${interval} 分钟执行`);
    } catch (error) {
      this.logger.error(`安排任务失败 [${id}]:`, error);
    }
  }

  /**
   * 停止单个任务
   * @param {string} configId - 配置 ID
   */
  stopTask(configId) {
    const task = this.tasks.get(configId);
    if (task) {
      task.stop();
      this.tasks.delete(configId);
      this.logger.log(`任务已停止 [${configId}]`);
    }
  }

  /**
   * 执行单个配置的任务
   * @param {object} configItem - 配置项
   */
  async runTask(configItem) {
    const { id, request } = configItem;
    this.logger.log(`开始执行任务 [${id}]`);

    try {
      // 发送请求获取数据
      const responseData = await this.fetchData(request);

      if (!responseData) {
        this.logger.error(`获取数据失败 [${id}]`);
        return;
      }

      // 解析数据
      const historyData = this.dataStore.loadHistoryData(id);
      const parsedData = PanelRegistry.parse(configItem.panel, configItem, responseData, historyData);

      if (!parsedData) {
        this.logger.error(`解析数据失败 [${id}]`);
        return;
      }

      // 保存数据
      this.dataStore.saveCurrentData(id, parsedData);

      // 对于 model-remain 类型，保存周期状态历史
      if (configItem.panel === "model-remain" && parsedData._periodStates) {
        this.dataStore.saveHistoryData(id, {
          periods: parsedData._periodStates,
          todayUsage: parsedData.dailyUsage,
          lastPeriodId: parsedData._lastPeriodId,
        });

        // 保存每日数据
        this.dataStore.saveDailyData(id, {
          dailyUsage: parsedData.dailyUsage,
          periodCount: parsedData.todayPeriodCount,
          remaining: parsedData.models?.[0]?.usageCount,
        });

        // 如果检测到周期重置，触发即时刷新
        if (parsedData._periodResetOccurred) {
          this.scheduleImmediateRefresh(id);
        }
      } else {
        // 其他类型保存历史数据（用于增量计算）
        const fields = configItem.panelData?.fields || {};
        const newHistory = {};

        // 如果是流量面板且没有昨天的历史数据，用当前值初始化昨天数据
        // 这样今日增量 = 0，直到明天才会有正确的增量
        if (configItem.panel === "traffic" && !historyData.yesterday) {
          historyData.yesterday = { used: parsedData.used };
          this.logger.log(`初始化昨天历史数据 [${id}]: used = ${parsedData.used}`);
        }

        Object.entries(fields).forEach(([key, field]) => {
          if (field?.type === "cumulative") {
            // 保存当前小时的数据供下个小时计算增量
            newHistory.lastHour = { [key]: parsedData[key] };
          }
        });

        // 保留昨天的历史数据
        if (historyData.yesterday) {
          newHistory.yesterday = historyData.yesterday;
        }

        this.dataStore.saveHistoryData(id, newHistory);

        // 更新每日数据（如果是流量面板）
        if (configItem.panel === "traffic" && parsedData.dailyDelta !== undefined) {
          this.dataStore.saveDailyData(id, {
            used: parsedData.used,
            dailyDelta: parsedData.dailyDelta,
            hourlyDelta: parsedData.hourlyDelta,
          });
        }
      }

      // 通知更新
      this.onUpdate(id, parsedData);
      this.logger.log(`任务执行完成 [${id}]`);
    } catch (error) {
      this.logger.error(`任务执行错误 [${id}]:`, error);
    }
  }

  /**
   * 获取数据
   * @param {object} requestConfig - 请求配置
   * @returns {object|null} 响应数据
   */
  async fetchData(requestConfig) {
    const { method = "GET", url, headers = {}, body } = requestConfig;

    try {
      const options = {
        method,
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
      };

      if (body && ["POST", "PUT", "PATCH"].includes(method)) {
        options.body = body;
      }

      const response = await fetch(url, options);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      this.logger.error("获取数据失败:", error.message);
      return null;
    }
  }

  /**
   * 获取运行中的任务列表
   * @returns {Array} 任务列表
   */
  getRunningTasks() {
    return Array.from(this.tasks.keys());
  }

  /**
   * 立即执行一次任务（不等待 cron）
   * @param {string} configId - 配置 ID
   */
  async runTaskNow(configId) {
    const config = loadConfig({
      configPath: this.configPath,
      urlFile: this.urlFile,
    });
    const configItem = config.configs?.find((c) => c.id === configId);
    if (configItem) {
      await this.runTask(configItem);
    }
  }

  /**
   * 周期结束前刷新（距离下一个周期开始前1分钟）
   * @param {string} configId - 配置 ID
   */
  scheduleImmediateRefresh(configId) {
    const now = Date.now();
    const periodDuration = 5 * 60 * 60 * 1000; // 5小时周期
    const nextPeriodStart = Math.ceil(now / periodDuration) * periodDuration;
    const delay = nextPeriodStart - now - 60000; // 提前1分钟

    if (delay > 0 && delay < periodDuration) {
      this.logger.log(`计划立即刷新 [${configId}]: ${Math.round(delay / 1000)}秒后执行`);
      setTimeout(() => {
        this.runTaskNow(configId);
      }, delay);
    }
  }
}

import fs from "fs";

export default Scheduler;
