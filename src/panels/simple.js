// src/panels/simple.js - 简单面板解析器
import { PanelRegistry, getNestedValue } from "./registry.js";

/**
 * 简单面板解析器
 * 用于显示单个数值
 */
const SimplePanelParser = {
  type: "simple",

  /**
   * 解析简单数据
   * @param {object} config - 配置对象
   * @param {object} responseData - API 响应数据
   * @param {object} historyData - 历史数据
   * @returns {object} 解析后的数据
   */
  parse(config, responseData, historyData = {}) {
    const panelData = config.panelData || {};
    const fields = panelData.fields || {};
    const display = panelData.display || {};

    const valueField = fields.value || { field: "value", type: "value" };
    const rawValue = getNestedValue(responseData, valueField.field);

    // 根据类型处理值
    let displayValue = rawValue;
    let formattedValue = rawValue;

    if (valueField.type === "cumulative" && historyData.previousValue !== undefined) {
      displayValue = rawValue - historyData.previousValue;
    }

    // 格式化
    if (display?.unit) {
      const units = ["B", "KB", "MB", "GB", "TB"];
      let unitIndex = units.indexOf(display.unit.toUpperCase());
      if (unitIndex < 0) unitIndex = 0;

      let value = displayValue;
      while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex++;
      }

      formattedValue = display.format
        ? display.format.replace("{value}", value.toFixed(2)).replace("{unit}", units[unitIndex])
        : `${value.toFixed(2)} ${units[unitIndex]}`;
    } else {
      formattedValue = displayValue?.toLocaleString() ?? "N/A";
    }

    return {
      value: displayValue,
      rawValue,
      formatted: formattedValue,
      display: {
        unit: display?.unit || "",
        format: display?.format || "",
      },
      lastUpdated: new Date().toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
      }),
      raw: responseData,
    };
  },

  /**
   * 验证简单面板配置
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

    if (!fields.value) {
      errors.push("缺少 value 字段配置");
    }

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
        value: { field: "value", type: "value" },
      },
    };
  },
};

// 注册面板
PanelRegistry.register("simple", SimplePanelParser);

export default SimplePanelParser;
