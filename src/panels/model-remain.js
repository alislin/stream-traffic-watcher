// src/panels/model-remain.js - 模型配额面板解析器
import {
  PanelRegistry,
  getNestedValue,
} from "./registry.js";

/**
 * 工具函数：格式化时间戳
 * @param {number} timestamp - 时间戳（毫秒）
 * @returns {string} 格式化后的时间字符串
 */
function formatTimestamp(timestamp) {
  if (!timestamp) return "N/A";
  const date = new Date(timestamp);
  return date.toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * 计算可用度
 * @param {object} model - 模型数据
 * @returns {object} 可用度信息
 */
function calculateHealth(model) {
  const { start_time, end_time, current_interval_total_count, current_interval_usage_count } = model;

  const totalCount = current_interval_total_count || 0;
  const usageCount = current_interval_usage_count || 0;
  const usedCount = totalCount - usageCount;

  const now = Date.now();
  const start = start_time || now;
  const end = end_time || now;
  const totalDuration = end - start;
  const elapsed = now - start;
  const remaining = end - now;

  // 计算时间进度
  const timeProgress = totalDuration > 0 ? (elapsed / totalDuration) * 100 : 0;

  // 计算健康度：剩余配额能支撑的剩余时间 与 实际剩余时间的比较
  let health = 100;
  if (usedCount > 0 && elapsed > 0 && remaining > 0) {
    // 当前消耗速度 = 已使用配额 / 已过时间 (配额/毫秒)
    const consumptionRate = usedCount / elapsed;
    // 剩余配额能支撑的时间 = 剩余配额 / 消耗速度
    const supportedTime = usageCount / consumptionRate;
    // 健康度 = 支撑时间 / 剩余时间 * 100
    health = Math.round((supportedTime / remaining) * 100);
  } else if (usageCount > 0 && remaining > 0) {
    // 如果刚开始还没有消耗数据，假设匀速消耗
    // 预期消耗 = totalCount * (elapsed / totalDuration)
    // 预期剩余 = totalCount - 预期消耗 = totalCount * (remaining / totalDuration)
    // 健康度 = 实际剩余 / 预期剩余 * 100
    const expectedRemaining = totalCount * (remaining / totalDuration);
    health = Math.round((usageCount / expectedRemaining) * 100);
  }

  // 限制在 0-100 范围
  health = Math.max(0, Math.min(100, health));

  // 确定状态
  let status = "healthy";
  let statusText = "充裕";
  let statusClass = "status-healthy";

  if (health > 80) {
    status = "healthy";
    statusText = "充裕";
    statusClass = "status-healthy";
  } else if (health > 50) {
    status = "normal";
    statusText = "正常";
    statusClass = "status-normal";
  } else if (health > 25) {
    status = "warning";
    statusText = "预警";
    statusClass = "status-warning";
  } else {
    status = "critical";
    statusText = "危急";
    statusClass = "status-critical";
  }

  return {
    health,
    status,
    statusText,
    statusClass,
    timeProgress: timeProgress.toFixed(1),
    remainingCount: usageCount,
    usedCount,
    totalCount,
  };
}

/**
 * 模型配额面板解析器
 * 用于处理模型剩余配额数据
 */
const ModelRemainPanelParser = {
  type: "model-remain",

  /**
   * 解析模型配额数据
   * @param {object} config - 配置对象
   * @param {object} responseData - API 响应数据
   * @param {object} historyData - 历史数据（包含 periods、todayUsage、lastPeriodId）
   * @returns {object} 解析后的数据
   */
  parse(config, responseData, historyData = {}) {
    const panelData = config.panelData || {};
    const fields = panelData.fields || {};
    const listField = panelData.listField || "model_remains";

    // 获取模型列表
    const modelList = getNestedValue(responseData, listField) || [];

    // 历史数据
    const periods = historyData.periods || {};
    const lastPeriodId = historyData.lastPeriodId;
    let dailyUsage = historyData.todayUsage || 0;
    const newPeriods = { ...periods };
    let periodResetOccurred = false;
    let todayPeriodCount = Object.keys(newPeriods).length;

    // 解析每个模型的数据
    const models = modelList.map((model) => {
      const modelName = getNestedValue(model, fields.modelName?.field || "model_name") || "未知模型";
      const startTime = getNestedValue(model, fields.startTime?.field || "start_time");
      const endTime = getNestedValue(model, fields.endTime?.field || "end_time");
      const totalCount = getNestedValue(model, fields.totalCount?.field || "current_interval_total_count") || 0;
      const usageCount = getNestedValue(model, fields.usageCount?.field || "current_interval_usage_count") || 0;

      const periodId = startTime?.toString();

      if (periodId && periodId !== lastPeriodId) {
        // 新周期开始
        newPeriods[periodId] = {
          totalCount,
          initialRemaining: usageCount,
          capturedAt: new Date().toISOString(),
        };

        if (lastPeriodId) {
          periodResetOccurred = true;
        }

        // 计算上一个完整周期的使用量
        if (periods[lastPeriodId]) {
          const lastPeriod = periods[lastPeriodId];
          const periodUsage = lastPeriod.initialRemaining - usageCount;
          dailyUsage += Math.max(0, periodUsage);
        }
      } else if (periodId && periods[periodId]) {
        // 同一周期内，计算增量使用量
        const lastPeriod = periods[periodId];
        if (usageCount < lastPeriod.initialRemaining) {
          dailyUsage += lastPeriod.initialRemaining - usageCount;
          newPeriods[periodId] = {
            ...lastPeriod,
            initialRemaining: usageCount,
          };
        }
      }

      const health = calculateHealth({
        start_time: startTime,
        end_time: endTime,
        current_interval_total_count: totalCount,
        current_interval_usage_count: usageCount,
      });

      return {
        name: modelName,
        startTime,
        endTime,
        totalCount,
        usageCount,
        remainingCount: usageCount,
        usedCount: totalCount - usageCount,
        health,
        formatted: {
          startTime: formatTimestamp(startTime),
          endTime: formatTimestamp(endTime),
          totalCount: totalCount.toLocaleString(),
          usageCount: usageCount.toLocaleString(),
        },
      };
    });

    // 计算今日周期数（从 periods 中统计今天开始的周期）
    todayPeriodCount = Object.keys(newPeriods).length;

    return {
      models,
      totalModels: models.length,
      dailyUsage,
      todayPeriodCount,
      lastUpdated: new Date().toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
      }),
      raw: responseData,
      // 内部状态（供调度器保存）
      _periodStates: newPeriods,
      _lastPeriodId: Object.keys(newPeriods).pop(),
      _periodResetOccurred: periodResetOccurred,
    };
  },

  /**
   * 验证模型配额面板配置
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

    if (!panelData.listField) {
      errors.push("缺少 listField 配置（列表字段路径）");
    }

    // 验证必需字段
    const requiredFields = ["modelName", "startTime", "endTime", "totalCount", "usageCount"];
    requiredFields.forEach((field) => {
      if (!fields[field]) {
        errors.push(`缺少 ${field} 字段配置`);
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
      listField: "model_remains",
      fields: {
        modelName: { field: "model_name", type: "value" },
        startTime: { field: "start_time", type: "value" },
        endTime: { field: "end_time", type: "value" },
        totalCount: { field: "current_interval_total_count", type: "value" },
        usageCount: { field: "current_interval_usage_count", type: "value" },
      },
    };
  },
};

// 注册面板
PanelRegistry.register("model-remain", ModelRemainPanelParser);

export default ModelRemainPanelParser;
