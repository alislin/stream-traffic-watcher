// src/panels/index.js - 面板模块导出
import "./traffic.js";
import "./model-remain.js";
import "./simple.js";
import "./custom.js";

export { PanelRegistry, formatBytes, calculateRemainingDays, getNestedValue, calculateDelta } from "./registry.js";

export { default as TrafficPanelParser } from "./traffic.js";
export { default as ModelRemainPanelParser } from "./model-remain.js";
export { default as SimplePanelParser } from "./simple.js";
export { default as CustomPanelParser } from "./custom.js";
