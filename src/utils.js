// src/utils.js - 工具函数导出模块
// 此模块聚合所有可复用的工具函数，供外部模块导入使用

// 从 config.js 导出字段操作函数
export { getFieldValue, setFieldValue } from './config.js';

// 从 api.js 导出 API 请求函数
export { fetchData, createRequestConfig, get, post } from './api.js';

// 从 panels/registry.js 导出面板工具函数
export {
  formatBytes,
  calculateRemainingDays,
  calculateTrafficHealth,
  calculateModelHealth,
  getNestedValue,
  calculateDelta,
  getStatusIcon,
  formatTrayStatus,
  getTrayStatusCounts
} from './panels/registry.js';
