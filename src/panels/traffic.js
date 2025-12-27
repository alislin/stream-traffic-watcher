// src/panels/traffic.js - 流量面板解析器
import {
  PanelRegistry,
  formatBytes,
  calculateRemainingDays,
  getNestedValue,
  calculateDelta,
} from "./registry.js";

/**
 * 流量面板解析器
 * 用于处理流量监控数据
 */
const TrafficPanelParser = {
  type: "traffic",

  /**
   * 解析流量数据
   * @param {object} config - 配置对象
   * @param {object} responseData - API 响应数据
   * @param {object} historyData - 历史数据
   * @returns {object} 解析后的数据
   */
  parse(config, responseData, historyData = {}) {
    const panelData = config.panelData || {};
    const fields = panelData.fields || {};

    // 提取各字段值
    const usedField = fields.used || { field: "bw_counter_b", type: "cumulative" };
    const limitField = fields.limit || { field: "monthly_bw_limit_b", type: "value" };
    const resetDayField = fields.resetDay || { field: "bw_reset_day_of_month", type: "value" };

    const usedValue = getNestedValue(responseData, usedField.field);
    const limitValue = getNestedValue(responseData, limitField.field);
    const resetDayValue = getNestedValue(responseData, resetDayField.field);

    // 计算增量（如果是累计值）
    let dailyDelta = 0;
    let hourlyDelta = 0;

    if (usedField.type === "cumulative") {
      const yesterdayValue = historyData.yesterday?.used || null;
      dailyDelta = calculateDelta(usedValue, yesterdayValue);

      const lastHourValue = historyData.lastHour?.used || null;
      hourlyDelta = calculateDelta(usedValue, lastHourValue);
    }

    // 计算使用百分比
    const usagePercent =
      limitValue > 0 ? Math.round((usedValue / limitValue) * 100) : 0;

    // 计算剩余流量
    const remainingValue = limitValue - usedValue;

    // 计算剩余天数
    const remainingDays = resetDayValue
      ? calculateRemainingDays(resetDayValue)
      : null;

    return {
      used: usedValue,
      limit: limitValue,
      resetDay: resetDayValue,
      remaining: remainingValue,
      usagePercent,
      remainingDays,
      dailyDelta,
      hourlyDelta,
      formatted: {
        used: formatBytes(usedValue),
        limit: formatBytes(limitValue),
        remaining: formatBytes(remainingValue),
        dailyDelta: formatBytes(dailyDelta),
        hourlyDelta: formatBytes(hourlyDelta),
      },
      raw: responseData,
      lastUpdated: new Date().toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
      }),
    };
  },

  /**
   * 验证流量面板配置
   * @param {object} panelData - 面板数据配置
   * @returns {object} 验证结果
   */
  validate(panelData) {
    const errors = [];
    const fields = panelData?.fields;

    if (!fields) {
      errors.push("缺少 fields 配置");
      return { valid: false, errors };
    }

    if (!fields.used) {
      errors.push("缺少 used 字段配置");
    }
    if (!fields.limit) {
      errors.push("缺少 limit 字段配置");
    }
    if (!fields.resetDay) {
      errors.push("缺少 resetDay 字段配置");
    }

    // 验证字段类型
    const validTypes = ["cumulative", "value"];
    Object.entries(fields).forEach(([key, field]) => {
      if (field && typeof field === "object") {
        if (field.type && !validTypes.includes(field.type)) {
          errors.push(`字段 ${key} 的 type 必须是 cumulative 或 value`);
        }
      }
    });

    return {
      valid: errors.length === 0,
      errors,
    };
  },

  /**
   * 获取默认配置
   * @returns {object} 默认配置
   */
  getDefaults() {
    return {
      fields: {
        used: { field: "bw_counter_b", type: "cumulative" },
        limit: { field: "monthly_bw_limit_b", type: "value" },
        resetDay: { field: "bw_reset_day_of_month", type: "value" },
      },
    };
  },
};

// 注册面板
PanelRegistry.register("traffic", TrafficPanelParser);

export default TrafficPanelParser;
