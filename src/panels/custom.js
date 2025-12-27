// src/panels/custom.js - 自定义面板解析器
import { PanelRegistry, getNestedValue } from "./registry.js";

/**
 * 自定义面板解析器
 * 用于处理任意结构的自定义数据
 */
const CustomPanelParser = {
  type: "custom",

  /**
   * 解析自定义数据
   * @param {object} config - 配置对象
   * @param {object} responseData - API 响应数据
   * @param {object} historyData - 历史数据
   * @returns {object} 解析后的数据
   */
  parse(config, responseData, historyData = {}) {
    const panelData = config.panelData || {};
    const fields = panelData.fields || {};
    const display = panelData.display || {};

    // 提取所有配置的字段
    const extractedData = {};
    Object.entries(fields).forEach(([key, fieldConfig]) => {
      if (fieldConfig && typeof fieldConfig === "object") {
        const rawValue = getNestedValue(responseData, fieldConfig.field);
        extractedData[key] = {
          raw: rawValue,
          type: fieldConfig.type || "value",
        };

        // 如果是累计值，计算增量
        if (fieldConfig.type === "cumulative" && historyData[key] !== undefined) {
          extractedData[key].delta = rawValue - historyData[key];
        }
      } else {
        // 兼容旧格式：fieldConfig 直接是字符串
        extractedData[key] = {
          raw: getNestedValue(responseData, fieldConfig),
          type: "value",
        };
      }
    });

    // 应用自定义模板
    let rendered = "";
    if (display?.template) {
      rendered = display.template.replace(/{(\w+(?:\.\w+)*)}/g, (match, path) => {
        const parts = path.split(".");
        let value = extractedData;
        for (const part of parts) {
          value = value?.[part];
        }
        return value?.raw ?? match;
      });
    }

    // 转换为对象格式
    const renderedObject = {};
    Object.entries(extractedData).forEach(([key, data]) => {
      renderedObject[key] = data.raw;
    });

    return {
      fields: extractedData,
      rendered,
      renderedObject,
      display: {
        template: display?.template || "",
      },
      lastUpdated: new Date().toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
      }),
      raw: responseData,
    };
  },

  /**
   * 验证自定义面板配置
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

    if (Object.keys(fields).length === 0) {
      errors.push("fields 配置不能为空");
    }

    // 验证每个字段配置
    Object.entries(fields).forEach(([key, fieldConfig]) => {
      if (!fieldConfig) {
        errors.push(`字段 ${key} 配置不能为空`);
        return;
      }

      if (typeof fieldConfig === "string") {
        // 旧格式：直接是路径字符串
        return;
      }

      if (!fieldConfig.field) {
        errors.push(`字段 ${key} 缺少 field 配置`);
      }

      if (fieldConfig.type && !["cumulative", "value"].includes(fieldConfig.type)) {
        errors.push(`字段 ${key} 的 type 必须是 cumulative 或 value`);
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
      fields: {},
      display: {
        template: "",
      },
    };
  },
};

// 注册面板
PanelRegistry.register("custom", CustomPanelParser);

export default CustomPanelParser;
