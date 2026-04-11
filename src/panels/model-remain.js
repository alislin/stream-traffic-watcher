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
 * 解析多计量类型（token、字符、图片、语音等）
 * @param {object} model - 模型数据对象
 * @param {object} fields - 字段配置
 * @param {object} panelData - 面板配置
 * @returns {array} 计量类型数组
 */
function parseQuotaTypes(model, fields, panelData) {
  // 默认计量类型配置
  const defaultQuotaTypes = [
    { key: "token", label: "Token", primary: true },
    { key: "character", label: "字符", primary: false },
    { key: "image", label: "图片", primary: false },
    { key: "audio", label: "语音", primary: false },
  ];

  const configQuotaTypes = panelData?.quotaTypes || defaultQuotaTypes;

  return configQuotaTypes.map((type) => {
    const key = type.key;
    const primary = type.primary || false;

    // 获取该类型的字段映射
    const totalField = fields[`${key}TotalCount`]?.field || fields[`${key}Total`]?.field || `${key}_total`;
    const usageField = fields[`${key}UsageCount`]?.field || fields[`${key}Usage`]?.field || `${key}_usage`;

    const totalCount = getNestedValue(model, totalField) || 0;
    const usageCount = getNestedValue(model, usageField) || 0;

    return {
      key,
      label: type.label,
      primary,
      totalCount,
      usageCount,
      remainingCount: usageCount,
      usedCount: totalCount - usageCount,
      formatted: {
        totalCount: totalCount.toLocaleString(),
        usageCount: usageCount.toLocaleString(),
      },
    };
  }).filter((t) => t.totalCount > 0); // 过滤掉没有数据的类型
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
    let totalWeeklyUsageCount = 0;
    const models = modelList.map((model) => {
      const modelName = getNestedValue(model, fields.modelName?.field || "model_name") || "未知模型";
      // 当前周期（interval）
      const startTime = getNestedValue(model, fields.startTime?.field || "start_time");
      const endTime = getNestedValue(model, fields.endTime?.field || "end_time");
      const totalCount = getNestedValue(model, fields.totalCount?.field || "current_interval_total_count") || 0;
      const usageCount = getNestedValue(model, fields.usageCount?.field || "current_interval_usage_count") || 0;
      // 周周期 (weekly) - 新增
      const weeklyStartTime = getNestedValue(model, fields.weeklyStartTime?.field || "weekly_start_time");
      const weeklyEndTime = getNestedValue(model, fields.weeklyEndTime?.field || "weekly_end_time");
      const weeklyTotalCount = getNestedValue(model, fields.weeklyTotalCount?.field || "current_weekly_total_count") || 0;
      const weeklyUsageCount = getNestedValue(model, fields.weeklyUsageCount?.field || "current_weekly_usage_count") || 0;
      const weeklyRemainsTime = getNestedValue(model, fields.weeklyRemainsTime?.field || "weekly_remains_time") || 0;

      // 累加周使用量
      totalWeeklyUsageCount += weeklyUsageCount || 0;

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

      // 解析多计量类型（支持 token、字符、图片、语音等）
      const quotaTypes = parseQuotaTypes(model, fields, panelData);

      return {
        name: modelName,
        startTime,
        endTime,
        totalCount,
        usageCount,
        remainingCount: usageCount,
        usedCount: totalCount - usageCount,
        // 周周期数据
        weeklyStartTime,
        weeklyEndTime,
        weeklyTotalCount,
        weeklyUsageCount,
        weeklyRemainsTime,
        // 多计量类型
        quotaTypes,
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
      // 周周期数据
      weeklyUsageCount: totalWeeklyUsageCount,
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
        // 当前周期（interval）
        startTime: { field: "start_time", type: "value" },
        endTime: { field: "end_time", type: "value" },
        totalCount: { field: "current_interval_total_count", type: "value" },
        usageCount: { field: "current_interval_usage_count", type: "value" },
        // 周周期 (weekly) - 新增
        weeklyStartTime: { field: "weekly_start_time", type: "value" },
        weeklyEndTime: { field: "weekly_end_time", type: "value" },
        weeklyTotalCount: { field: "current_weekly_total_count", type: "value" },
        weeklyUsageCount: { field: "current_weekly_usage_count", type: "value" },
        weeklyRemainsTime: { field: "weekly_remains_time", type: "value" },
        // 多计量类型字段
        tokenTotalCount: { field: "token_total", type: "value" },
        tokenUsageCount: { field: "token_usage", type: "value" },
        characterTotalCount: { field: "character_total", type: "value" },
        characterUsageCount: { field: "character_usage", type: "value" },
        imageTotalCount: { field: "image_total", type: "value" },
        imageUsageCount: { field: "image_usage", type: "value" },
        audioTotalCount: { field: "audio_total", type: "value" },
        audioUsageCount: { field: "audio_usage", type: "value" },
      },
      // 默认计量类型配置
      quotaTypes: [
        { key: "token", label: "Token", primary: true },
        { key: "character", label: "字符", primary: false },
        { key: "image", label: "图片", primary: false },
        { key: "audio", label: "语音", primary: false },
      ],
    };
  },
};

// 注册面板
PanelRegistry.register("model-remain", ModelRemainPanelParser);

export default ModelRemainPanelParser;
