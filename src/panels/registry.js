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

/**
 * 计算流量健康度/可用度（实时计算，不存储）
 * @param {number} used - 已使用流量
 * @param {number} limit - 总流量限制
 * @param {number} resetDay - 重置日
 * @returns {object} 健康度信息
 */
export function calculateTrafficHealth(used, limit, resetDay) {
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  // 时间进度：周期已过天数 / 周期总天数
  // 周期从 resetDay 开始，到下月 resetDay 结束
  const currentDayOfMonth = now.getDate();
  const daysInCurrentMonth = daysInMonth;

  // 计算周期开始日到当前日期的天数（已过天数）
  let daysPassed;
  if (currentDayOfMonth >= resetDay) {
    // 当前日期在重置日之后，周期已开始
    daysPassed = currentDayOfMonth - resetDay;
  } else {
    // 当前日期在重置日之前，周期从上月开始
    const daysInPreviousMonth = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    daysPassed = daysInPreviousMonth - resetDay + currentDayOfMonth;
  }

  // 计算周期总天数
  const cycleTotalDays = (daysInCurrentMonth - resetDay) + resetDay; // 本月剩余天数 + 下月重置日天数

  // 时间进度 = 已过天数 / 周期总天数
  const timeProgress = cycleTotalDays > 0 ? (daysPassed / cycleTotalDays) * 100 : 0;

  // 计算健康指数
  let health = 100; // 默认 100%

  if (limit > 0) {
    const actualRemaining = Math.max(0, limit - used);
    const remainingDays = calculateRemainingDays(resetDay);

    if (remainingDays > 0) {
      // 预期剩余流量 = 总流量 × (剩余天数 / 月总天数)
      const expectedRemaining = limit * (remainingDays / daysInMonth);
      if (expectedRemaining > 0) {
        health = (actualRemaining / expectedRemaining) * 100;
      }
    } else if (remainingDays <= 0) {
      // 已过重置日但还未重置（理论情况），或者即将重置
      health = actualRemaining > 0 ? 300 : 0;
    }
  }

  // 限制在 0%-300% 范围（允许为0表示已超额）
  health = Math.max(0, Math.min(300, health));

  // 确定状态
  let status = "normal";
  let statusText = "正常";
  let statusClass = "status-normal";

  if (health > 300) {
    status = "abundant";
    statusText = "极度充裕";
    statusClass = "status-abundant";
  } else if (health > 200) {
    status = "very-healthy";
    statusText = "非常充裕";
    statusClass = "status-very-healthy";
  } else if (health > 150) {
    status = "healthy";
    statusText = "充裕";
    statusClass = "status-healthy";
  } else if (health > 120) {
    status = "sufficient";
    statusText = "充足";
    statusClass = "status-sufficient";
  } else if (health >= 100) {
    status = "normal";
    statusText = "正常";
    statusClass = "status-normal";
  } else if (health >= 80) {
    status = "low";
    statusText = "偏低";
    statusClass = "status-low";
  } else if (health >= 50) {
    status = "warning";
    statusText = "预警";
    statusClass = "status-warning";
  } else {
    status = "critical";
    statusText = "危急";
    statusClass = "status-critical";
  }

  return {
    health: Math.round(health),
    status,
    statusText,
    statusClass,
    timeProgress: parseFloat(timeProgress.toFixed(1)),
  };
}

/**
 * 计算模型配额可用度（实时计算，不存储）
 * @param {object} model - 模型数据（包含 start_time, end_time, current_interval_* 字段）
 * @param {object} options - 可选参数
 * @param {number} options.weeklyStartTime - 周周期开始时间
 * @param {number} options.weeklyEndTime - 周周期结束时间
 * @param {number} options.weeklyTotalCount - 周总配额
 * @param {number} options.weeklyUsageCount - 周使用量
 * @param {boolean} options.useWeekly - 是否使用周周期数据计算
 * @returns {object} 可用度信息
 */
export function calculateModelHealth(model, options = {}) {
  const { start_time, end_time, current_interval_total_count, current_interval_usage_count } = model;
  const {
    weeklyStartTime,
    weeklyEndTime,
    weeklyTotalCount: optWeeklyTotalCount,
    weeklyUsageCount: optWeeklyUsageCount,
    useWeekly = false,
  } = options;

  // 解析周周期数据
  // 支持两种输入格式：从 model 对象读取 或从选项参数读取
  const weeklyStart = weeklyStartTime || model.weekly_start_time || model.weeklyStartTime || null;
  const weeklyEnd = weeklyEndTime || model.weekly_end_time || model.weeklyEndTime || null;
  const weeklyTotalCount = optWeeklyTotalCount || model.weekly_total_count || model.weeklyTotalCount || 0;
  const weeklyUsageCount = optWeeklyUsageCount || model.weekly_usage_count || model.weeklyUsageCount || 0;

  // 当前周期数据
  // 支持 start_time/startTime 两种格式
  const totalCount = current_interval_total_count || model.totalCount || 0;
  const usageCount = current_interval_usage_count || model.usageCount || 0;  // 剩余配额
  const usedCount = totalCount - usageCount;              // 已使用配额

  const now = Date.now();
  const start = start_time || model.startTime || now;
  const end = end_time || model.endTime || now;
  const totalDuration = end - start;
  const elapsed = now - start;
  const remaining = end - now;

  // 计算时间进度
  const timeProgress = totalDuration > 0 ? (elapsed / totalDuration) * 100 : 0;

  // 计算剩余配额指数
  // 预期剩余配额 = 总配额 × (剩余时间 / 总时间)
  // 剩余配额指数 = 实际剩余配额 / 预期剩余配额 × 100
  let surplusIndex = 100;  // 默认 100%

  if (totalDuration > 0 && remaining > 0) {
    const expectedRemaining = totalCount * (remaining / totalDuration);
    if (expectedRemaining > 0) {
      surplusIndex = (usageCount / expectedRemaining) * 100;
    }
  }

  // 限制在 20%-300% 范围
  surplusIndex = Math.max(20, Math.min(300, surplusIndex));

  // 确定状态
  let status = "normal";
  let statusText = "正常";
  let statusClass = "status-normal";

  if (surplusIndex > 300) {
    status = "abundant";
    statusText = "极度充裕";
    statusClass = "status-abundant";
  } else if (surplusIndex > 200) {
    status = "very-healthy";
    statusText = "非常充裕";
    statusClass = "status-very-healthy";
  } else if (surplusIndex > 150) {
    status = "healthy";
    statusText = "充裕";
    statusClass = "status-healthy";
  } else if (surplusIndex > 120) {
    status = "sufficient";
    statusText = "充足";
    statusClass = "status-sufficient";
  } else if (surplusIndex >= 100) {
    status = "normal";
    statusText = "正常";
    statusClass = "status-normal";
  } else if (surplusIndex >= 80) {
    status = "low";
    statusText = "偏低";
    statusClass = "status-low";
  } else if (surplusIndex >= 50) {
    status = "warning";
    statusText = "预警";
    statusClass = "status-warning";
  } else {
    status = "critical";
    statusText = "危急";
    statusClass = "status-critical";
  }

  return {
    health: Math.round(surplusIndex),
    status,
    statusText,
    statusClass,
    timeProgress: parseFloat(timeProgress.toFixed(1)),
    remainingCount: usageCount,
    usedCount,
    totalCount,
    // 周周期数据
    weekly: useWeekly ? {
      startTime: weeklyStart,
      endTime: weeklyEnd,
      totalCount: weeklyTotalCount,
      usageCount: weeklyUsageCount,
      remainingCount: weeklyTotalCount - weeklyUsageCount,
    } : null,
  };
}

/**
 * 获取状态图标
 * @param {string} status - 状态类型
 * @returns {string} 状态图标
 */
export function getStatusIcon(status) {
  if (status === "warning" || status === "critical" || status === "low") return "⚠";
  if (status === "abundant" || status === "very-healthy" || status === "healthy" || status === "sufficient") return "✓";
  if (status === "normal") return "✓";
  return "✕";
}

/**
 * 格式化托盘状态文本
 * @param {string} panelType - 面板类型 (traffic, model-remain, simple, custom)
 * @param {object} data - 配置数据
 * @param {object} config - 完整配置对象 (用于获取 display)
 * @returns {string} 格式化后的状态文本
 */
export function formatTrayStatus(panelType, data, config) {
  switch (panelType) {
    case "traffic": {
      const used = data.used || 0;
      const limit = data.limit || 0;
      const resetDay = data.resetDay || 1;
      const remainingDays = data.remainingDays || calculateRemainingDays(resetDay);
      const health = calculateTrafficHealth(used, limit, resetDay);
      const icon = getStatusIcon(health.status);
      return `${icon} ${config.name}: 可用度 ${health.health}%, 剩余${remainingDays}天 (${health.statusText})`;
    }
    case "model-remain": {
      const modelData = data.models?.[0] || {};
      // 获取配置选项
      const displayOptions = config.panelData?.display || {};
      const showWeekly = displayOptions.showWeekly || false;
      const useWeeklyHealth = displayOptions.useWeeklyHealth || false;

      // 计算健康度，可选传入周周期数据
      const health = calculateModelHealth({
        start_time: modelData.startTime,
        end_time: modelData.endTime,
        current_interval_total_count: modelData.totalCount,
        current_interval_usage_count: modelData.usageCount,
      }, {
        weeklyStartTime: modelData.weeklyStartTime,
        weeklyEndTime: modelData.weeklyEndTime,
        weeklyTotalCount: modelData.weeklyTotalCount,
        weeklyUsageCount: modelData.weeklyUsageCount,
        useWeekly: useWeeklyHealth,
      });
      const icon = getStatusIcon(health.status);

      // 构建状态文本
      let statusText = `${health.remainingCount}/${health.totalCount}次 (${health.statusText})`;

      // 可选显示周使用量
      if (showWeekly && modelData.weeklyUsageCount !== undefined) {
        const weeklyUsed = modelData.weeklyUsageCount;
        const weeklyTotal = modelData.weeklyTotalCount || 0;
        statusText += `, 周已用 ${weeklyUsed.toLocaleString()}${weeklyTotal > 0 ? `/${weeklyTotal.toLocaleString()}` : ''}`;
      }

      return `${icon} ${config.name}: ${statusText}`;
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
 * 获取托盘状态统计
 * @param {Array} configs - 配置列表
 * @param {object} dataMap - 数据映射 {configId: data}
 * @returns {object} { normal, warning, error }
 */
export function getTrayStatusCounts(configs, dataMap) {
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
      const used = data.used || 0;
      const limit = data.limit || 0;
      const resetDay = data.resetDay || 1;
      const health = calculateTrafficHealth(used, limit, resetDay);
      if (health.status === "warning" || health.status === "critical") warning++;
      else if (health.status === "abundant" || health.status === "very-healthy" || health.status === "healthy") normal++;
      else normal++;
    } else if (panel === "model-remain") {
      const modelData = data.models?.[0] || {};
      const health = calculateModelHealth(modelData);
      if (health.status === "warning" || health.status === "critical") warning++;
      else normal++;
    } else {
      normal++;
    }
  }

  return { normal, warning, error };
}

export default {
  PanelRegistry,
  formatBytes,
  calculateRemainingDays,
  getNestedValue,
  calculateDelta,
  calculateTrafficHealth,
  calculateModelHealth,
  getStatusIcon,
  formatTrayStatus,
  getTrayStatusCounts,
};
