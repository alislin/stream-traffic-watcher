// src/api.js - 独立 API 请求模块
import fetch from "node-fetch";

/**
 * 请求配置接口
 * @typedef {Object} RequestConfig
 * @property {string} method - HTTP 方法 (GET, POST, PUT, PATCH, DELETE)
 * @property {string} url - 请求 URL
 * @property {Object.<string, string>} headers - 请求头
 * @property {string|null} body - 请求体
 */

/**
 * 创建请求配置
 * @param {string} url - 请求 URL
 * @param {string} method - HTTP 方法 (默认 GET)
 * @param {Object.<string, string>} headers - 请求头
 * @param {string|null} body - 请求体
 * @returns {RequestConfig} 请求配置对象
 */
export function createRequestConfig(url, method = "GET", headers = {}, body = null) {
  return {
    method,
    url,
    headers,
    body,
  };
}

/**
 * 发送 HTTP 请求获取数据
 * @param {RequestConfig} requestConfig - 请求配置
 * @param {Object} options - 可选配置
 * @param {Function} options.logger - 日志记录器
 * @returns {Promise<object|null>} 响应数据 (JSON)
 */
export async function fetchData(requestConfig, options = {}) {
  const { logger = console } = options;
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
    logger.error("获取数据失败:", error.message);
    return null;
  }
}

/**
 * 发送 GET 请求的简便方法
 * @param {string} url - 请求 URL
 * @param {Object.<string, string>} headers - 请求头
 * @param {Object} options - 可选配置
 * @returns {Promise<object|null>} 响应数据
 */
export async function get(url, headers = {}, options = {}) {
  return fetchData({ method: "GET", url, headers, body: null }, options);
}

/**
 * 发送 POST 请求的简便方法
 * @param {string} url - 请求 URL
 * {string|null} body - 请求体
 * @param {Object.<string, string>} headers - 请求头
 * @param {Object} options - 可选配置
 * @returns {Promise<object|null>} 响应数据
 */
export async function post(url, body, headers = {}, options = {}) {
  return fetchData({ method: "POST", url, headers, body }, options);
}

export default {
  fetchData,
  createRequestConfig,
  get,
  post,
};
