// src/config.js - 配置解析和管理模块
import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";

const CONFIG_FILE = "data/config.json";
const SCHEMA_FILE = "data/config.schema.json";

/**
 * 从 url.txt 创建默认配置
 * @param {string} urlFile - url.txt 文件路径
 * @returns {object} 默认配置对象
 */
export function createDefaultConfigFromUrlFile(urlFile) {
  let url = "";
  if (fs.existsSync(urlFile)) {
    url = fs.readFileSync(urlFile, "utf-8").trim();
  }

  return {
    id: "default",
    name: "默认配置",
    enabled: true,
    interval: 30,
    request: {
      method: "GET",
      url: url || "https://flow.net/members/getbwcounter.php?id=998706&id=d7e932de-eb68-4c00-8e90-63b420e0824c",
      headers: {},
      body: null,
    },
    panel: "traffic",
    panelData: {
      fields: {
        used: { field: "bw_counter_b", type: "cumulative" },
        limit: { field: "monthly_bw_limit_b", type: "value" },
        resetDay: { field: "bw_reset_day_of_month", type: "value" },
      },
    },
  };
}

/**
 * 加载配置
 * @param {object} options - 选项
 * @param {string} options.configPath - 配置文件路径
 * @param {string} options.urlFile - url.txt 文件路径（用于兼容模式）
 * @returns {object} 配置对象
 */
export function loadConfig(options = {}) {
  const { configPath = CONFIG_FILE, urlFile = "url.txt" } = options;

  // 如果 config.json 不存在，尝试从 url.txt 创建默认配置
  if (!fs.existsSync(configPath)) {
    if (fs.existsSync(urlFile)) {
      const defaultConfig = {
        configs: [createDefaultConfigFromUrlFile(urlFile)],
      };
      return defaultConfig;
    }
    // 返回空配置
    return { configs: [] };
  }

  try {
    const content = fs.readFileSync(configPath, "utf-8");
    return JSON.parse(content);
  } catch (error) {
    console.error("加载配置文件失败:", error);
    return { configs: [] };
  }
}

/**
 * 保存配置
 * @param {object} config - 配置对象
 * @param {string} configPath - 配置文件路径
 */
export function saveConfig(config, configPath = CONFIG_FILE) {
  try {
    // 确保 configs 数组存在
    if (!config.configs) {
      config.configs = [];
    }

    // 生成 ID（如果不存在）
    config.configs.forEach((cfg) => {
      if (!cfg.id) {
        cfg.id = uuidv4();
      }
    });

    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    return true;
  } catch (error) {
    console.error("保存配置文件失败:", error);
    return false;
  }
}

/**
 * 获取启用的配置列表
 * @param {object} config - 配置对象
 * @returns {Array} 启用的配置数组
 */
export function getEnabledConfigs(config) {
  return (config.configs || []).filter((cfg) => cfg.enabled !== false);
}

/**
 * 根据 ID 获取配置
 * @param {object} config - 配置对象
 * @param {string} id - 配置 ID
 * @returns {object|null} 配置对象
 */
export function getConfigById(config, id) {
  return (config.configs || []).find((cfg) => cfg.id === id) || null;
}

/**
 * 添加或更新配置
 * @param {object} config - 配置对象
 * @param {object} newConfig - 新配置
 * @returns {object} 更新后的配置对象
 */
export function upsertConfig(config, newConfig) {
  if (!config.configs) {
    config.configs = [];
  }

  const index = config.configs.findIndex((cfg) => cfg.id === newConfig.id);
  if (index >= 0) {
    config.configs[index] = { ...config.configs[index], ...newConfig };
  } else {
    config.configs.push(newConfig);
  }
  return config;
}

/**
 * 删除配置
 * @param {object} config - 配置对象
 * @param {string} id - 要删除的配置 ID
 * @returns {object} 更新后的配置对象
 */
export function deleteConfig(config, id) {
  if (config.configs) {
    config.configs = config.configs.filter((cfg) => cfg.id !== id);
  }
  return config;
}

/**
 * 验证配置
 * @param {object} configItem - 单个配置项
 * @returns {object} 验证结果 { valid: boolean, errors: string[] }
 */
export function validateConfig(configItem) {
  const errors = [];

  if (!configItem.id) {
    errors.push("缺少配置 ID");
  }
  if (!configItem.name) {
    errors.push("缺少配置名称");
  }
  if (!configItem.request?.url) {
    errors.push("缺少请求 URL");
  }
  if (!configItem.panel) {
    errors.push("缺少面板类型");
  }
  if (!configItem.panelData?.fields) {
    errors.push("缺少字段映射配置");
  }
  if (configItem.interval !== undefined && (configItem.interval < 1 || configItem.interval > 1440)) {
    errors.push("interval 必须在 1-1440 之间");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * 获取字段值（支持嵌套路径）
 * @param {object} data - 数据对象
 * @param {string} fieldPath - 字段路径（支持点分隔的嵌套路径）
 * @returns {any} 字段值
 */
export function getFieldValue(data, fieldPath) {
  if (!fieldPath || !data) return undefined;

  const parts = fieldPath.split(".");
  let value = data;

  for (const part of parts) {
    if (value === null || value === undefined) return undefined;
    value = value[part];
  }

  return value;
}

/**
 * 设置字段值（支持嵌套路径）
 * @param {object} data - 数据对象
 * @param {string} fieldPath - 字段路径
 * @param {any} value - 要设置的值
 */
export function setFieldValue(data, fieldPath, value) {
  if (!fieldPath || !data) return;

  const parts = fieldPath.split(".");
  let current = data;

  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (current[part] === null || current[part] === undefined) {
      current[part] = {};
    }
    current = current[part];
  }

  current[parts[parts.length - 1]] = value;
}

export default {
  loadConfig,
  saveConfig,
  getEnabledConfigs,
  getConfigById,
  upsertConfig,
  deleteConfig,
  validateConfig,
  getFieldValue,
  setFieldValue,
  createDefaultConfigFromUrlFile,
};
