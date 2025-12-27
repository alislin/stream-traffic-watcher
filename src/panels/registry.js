// src/panels/registry.js - 面板注册中心
import { getFieldValue, setFieldValue } from "../config.js";

/**
 * 面板解析器接口
 * @interface PanelParser
 * @property {string} type - 面板类型标识
 * @property {Function} parse - 解析数据
 * @property {Function} validate - 验证配置
 * @property {Function} getDefaults - 获取默认配置
 */

/**
 * 面板注册中心
 */
export const PanelRegistry = {
  parsers: new Map(),

  /**
   * 注册面板解析器
   * @param {string} type - 面板类型
   * @param {object} parser - 解析器对象
   */
  register(type, parser) {
    this.parsers.set(type, parser);
    console.log(`面板注册: ${type}`);
  },

  /**
   * 获取面板解析器
   * @param {string} type - 面板类型
   * @returns {object|null} 解析器对象
   */
  get(type) {
    return this.parsers.get(type) || null;
  },

  /**
   * 获取所有已注册的面板类型
   * @returns {string[]} 面板类型列表
   */
  getTypes() {
    return Array.from(this.parsers.keys());
  },

  /**
   * 检查面板类型是否已注册
   * @param {string} type - 面板类型
   * @returns {boolean}
   */
  has(type) {
    return this.parsers.has(type);
  },

  /**
   * 使用配置解析数据
   * @param {string} type - 面板类型
   * @param {object} config - 配置对象
   * @param {object} responseData - API 响应数据
   * @param {object} historyData - 历史数据（用于增量计算）
   * @returns {object} 解析后的数据
   */
  parse(type, config, responseData, historyData = {}) {
    const parser = this.get(type);
    if (!parser) {
      console.error(`未注册的面板类型: ${type}`);
      return null;
    }
    return parser.parse(config, responseData, historyData);
  },

  /**
   * 验证面板配置
   * @param {string} type - 面板类型
   * @param {object} panelData - 面板数据配置
   * @returns {object} 验证结果
   */
  validate(type, panelData) {
    const parser = this.get(type);
    if (!parser) {
      return { valid: false, errors: [`未注册的面板类型: ${type}`] };
    }
    return parser.validate(panelData);
  },

  /**
   * 获取面板默认配置
   * @param {string} type - 面板类型
   * @returns {object} 默认配置
   */
  getDefaults(type) {
    const parser = this.get(type);
    if (!parser) {
      return null;
    }
    return parser.getDefaults();
  },
};

/**
 * 工具函数：格式化字节
 * @param {number} bytes - 字节数
 * @returns {string} 格式化后的字符串
 */
export function formatBytes(bytes) {
  if (bytes === null || bytes === undefined) return "N/A";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let unitIndex = 0;
  let value = bytes;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${value.toFixed(2)} ${units[unitIndex]}`;
}

/**
 * 工具函数：计算剩余天数
 * @param {number} resetDay - 重置日
 * @returns {number} 剩余天数
 */
export function calculateRemainingDays(resetDay) {
  const today = new Date();
  const currentDay = today.getDate();

  // 如果重置日在本月还没到，remainingDays > 0
  // 如果重置日在本月已过，需要等到下月
  if (resetDay > currentDay) {
    return resetDay - currentDay;
  } else {
    // 已过重置日，计算到下月重置日的天数
    const daysInNextMonth = new Date(today.getFullYear(), today.getMonth() + 2, 0).getDate();
    return daysInNextMonth - currentDay + resetDay;
  }
}

/**
 * 工具函数：获取嵌套字段值
 * @param {object} data - 数据对象
 * @param {string} fieldPath - 字段路径
 * @returns {any} 字段值
 */
export function getNestedValue(data, fieldPath) {
  return getFieldValue(data, fieldPath);
}

/**
 * 工具函数：计算累计值增量
 * @param {number} currentValue - 当前值
 * @param {number} previousValue - 上次值
 * @param {number} resetThreshold - 重置阈值（用于检测计数器重置）
 * @returns {number} 增量值
 */
export function calculateDelta(currentValue, previousValue, resetThreshold = 0) {
  if (previousValue === null || previousValue === undefined) {
    return 0;
  }
  const delta = currentValue - previousValue;
  // 如果差值为负，可能是计数器重置，使用当前值
  if (delta < 0) {
    return currentValue;
  }
  return delta;
}

export default {
  PanelRegistry,
  formatBytes,
  calculateRemainingDays,
  getNestedValue,
  calculateDelta,
};
