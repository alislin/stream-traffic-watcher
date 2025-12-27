// src/dataStore.js - 数据存储模块
import fs from "fs";
import path from "path";

/**
 * 数据存储管理器
 * 按配置隔离数据存储
 */
export class DataStore {
  constructor(dataPath = "data") {
    this.dataPath = dataPath;
    this.ensureDataDir();
  }

  /**
   * 确保数据目录存在
   */
  ensureDataDir() {
    if (!fs.existsSync(this.dataPath)) {
      fs.mkdirSync(this.dataPath, { recursive: true });
    }
  }

  /**
   * 获取配置数据目录
   * @param {string} configId - 配置 ID
   * @returns {string} 配置数据目录路径
   */
  getConfigDir(configId) {
    const configDir = path.join(this.dataPath, configId);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
    return configDir;
  }

  /**
   * 获取当前数据文件路径
   * @param {string} configId - 配置 ID
   * @returns {string} 数据文件路径
   */
  getCurrentDataPath(configId) {
    return path.join(this.getConfigDir(configId), "current.json");
  }

  /**
   * 获取每日数据文件路径
   * @param {string} configId - 配置 ID
   * @param {Date} date - 日期
   * @returns {string} 每日数据文件路径
   */
  getDailyDataPath(configId, date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return path.join(this.getConfigDir(configId), `daily-${year}${month}.json`);
  }

  /**
   * 获取最近每日数据文件路径
   * @param {string} configId - 配置 ID
   * @returns {string} 最近每日数据文件路径
   */
  getRecentDailyDataPath(configId) {
    return path.join(this.getConfigDir(configId), "daily-recent.json");
  }

  /**
   * 保存当前数据
   * @param {string} configId - 配置 ID
   * @param {object} data - 数据对象
   */
  saveCurrentData(configId, data) {
    const filePath = this.getCurrentDataPath(configId);
    data.lastUpdated = new Date().toLocaleString("zh-CN", {
      timeZone: "Asia/Shanghai",
    });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  }

  /**
   * 加载当前数据
   * @param {string} configId - 配置 ID
   * @returns {object|null} 数据对象
   */
  loadCurrentData(configId) {
    const filePath = this.getCurrentDataPath(configId);
    if (!fs.existsSync(filePath)) {
      return null;
    }
    try {
      return JSON.parse(fs.readFileSync(filePath, "utf-8"));
    } catch (error) {
      console.error(`加载数据失败 [${configId}]:`, error);
      return null;
    }
  }

  /**
   * 保存每日数据
   * @param {string} configId - 配置 ID
   * @param {object} data - 数据对象（包含今日使用量）
   */
  saveDailyData(configId, data) {
    const filePath = this.getDailyDataPath(configId);
    let monthlyData = {};

    if (fs.existsSync(filePath)) {
      try {
        monthlyData = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      } catch (error) {
        console.error(`加载月数据失败 [${configId}]:`, error);
      }
    }

    const today = new Date().toISOString().split("T")[0];
    monthlyData[today] = data;

    fs.writeFileSync(filePath, JSON.stringify(monthlyData, null, 2));
    this.updateRecentDailyData(configId, monthlyData);
  }

  /**
   * 更新最近 30 天数据
   * @param {string} configId - 配置 ID
   * @param {object} monthlyData - 月数据
   */
  updateRecentDailyData(configId, monthlyData) {
    const filePath = this.getRecentDailyDataPath(configId);
    const recentData = {};
    const dates = Object.keys(monthlyData).sort().slice(-30);

    dates.forEach((date) => {
      recentData[date] = monthlyData[date];
    });

    fs.writeFileSync(filePath, JSON.stringify(recentData, null, 2));
  }

  /**
   * 加载最近每日数据
   * @param {string} configId - 配置 ID
   * @returns {object} 最近 30 天数据
   */
  loadRecentDailyData(configId) {
    const filePath = this.getRecentDailyDataPath(configId);
    if (!fs.existsSync(filePath)) {
      return {};
    }
    try {
      return JSON.parse(fs.readFileSync(filePath, "utf-8"));
    } catch (error) {
      console.error(`加载最近日数据失败 [${configId}]:`, error);
      return {};
    }
  }

  /**
   * 加载指定日期的每日数据
   * @param {string} configId - 配置 ID
   * @param {Date} date - 日期
   * @returns {object} 每日数据
   */
  loadDailyData(configId, date = new Date()) {
    const filePath = this.getDailyDataPath(configId, date);
    if (!fs.existsSync(filePath)) {
      return {};
    }
    try {
      return JSON.parse(fs.readFileSync(filePath, "utf-8"));
    } catch (error) {
      console.error(`加载日数据失败 [${configId}]:`, error);
      return {};
    }
  }

  /**
   * 保存历史记录
   * @param {string} configId - 配置 ID
   * @param {object} historyData - 历史数据
   */
  saveHistoryData(configId, historyData) {
    const filePath = path.join(this.getConfigDir(configId), "history.json");
    fs.writeFileSync(filePath, JSON.stringify(historyData, null, 2));
  }

  /**
   * 加载历史记录
   * @param {string} configId - 配置 ID
   * @returns {object} 历史数据
   */
  loadHistoryData(configId) {
    const filePath = path.join(this.getConfigDir(configId), "history.json");
    if (!fs.existsSync(filePath)) {
      return {};
    }
    try {
      return JSON.parse(fs.readFileSync(filePath, "utf-8"));
    } catch (error) {
      console.error(`加载历史数据失败 [${configId}]:`, error);
      return {};
    }
  }

  /**
   * 获取配置目录大小
   * @param {string} configId - 配置 ID
   * @returns {number} 目录大小（字节）
   */
  getConfigDirSize(configId) {
    const configDir = this.getConfigDir(configId);
    let totalSize = 0;

    const calculateSize = (dir) => {
      const files = fs.readdirSync(dir);
      files.forEach((file) => {
        const filePath = path.join(dir, file);
        const stats = fs.statSync(filePath);
        if (stats.isDirectory()) {
          calculateSize(filePath);
        } else {
          totalSize += stats.size;
        }
      });
    };

    calculateSize(configDir);
    return totalSize;
  }

  /**
   * 删除配置数据
   * @param {string} configId - 配置 ID
   */
  deleteConfigData(configId) {
    const configDir = this.getConfigDir(configId);
    if (fs.existsSync(configDir)) {
      fs.rmSync(configDir, { recursive: true, force: true });
    }
  }
}

export default DataStore;
