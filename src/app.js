// src/app.js - 前端主应用模块
/**
 * 前端主应用模块
 * 负责加载配置、渲染面板、处理 WebSocket
 */

class App {
  constructor() {
    this.configs = [];
    this.panels = new Map();
    this.ws = null;
    this.reconnectTimeout = null;
    this.chart = null;
  }

  /**
   * 初始化应用
   */
  async init() {
    try {
      // 加载配置
      await this.loadConfigs();

      // 初始化 WebSocket
      this.initWebSocket();

      // 渲染面板
      this.renderPanels();

      console.log("应用初始化完成");
    } catch (error) {
      console.error("应用初始化失败:", error);
    }
  }

  /**
   * 加载配置
   */
  async loadConfigs() {
    try {
      const response = await fetch("/api/configs");
      const data = await response.json();
      this.configs = data.configs || [];
      console.log("加载配置:", this.configs);
    } catch (error) {
      console.error("加载配置失败:", error);
      this.configs = [];
    }
  }

  /**
   * 初始化 WebSocket
   */
  initWebSocket() {
    const wsPort = window.location.port ? parseInt(window.location.port) + 1 : 23111;
    this.ws = new WebSocket(`ws://localhost:${wsPort}`);

    this.ws.onopen = () => {
      console.log("WebSocket 已连接");
      this.updateStatus("connected");
    };

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === "update") {
          console.log("收到更新消息:", message);
          this.refreshPanel(message.configId);
        }
      } catch (error) {
        // 非 JSON 消息（兼容旧版本）
        if (event.data === "reload") {
          console.log("收到刷新消息");
          this.refreshAllPanels();
        }
      }
    };

    this.ws.onclose = () => {
      console.log("WebSocket 已断开");
      this.updateStatus("disconnected");
      this.scheduleReconnect();
    };

    this.ws.onerror = (error) => {
      console.error("WebSocket 错误:", error);
      this.updateStatus("error");
    };
  }

  /**
   * 计划重连
   */
  scheduleReconnect() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
    this.reconnectTimeout = setTimeout(() => {
      console.log("尝试重新连接...");
      this.initWebSocket();
    }, 10000);
  }

  /**
   * 更新连接状态
   * @param {string} status - 状态
   */
  updateStatus(status) {
    const icon = document.getElementById("websocket-icon");
    if (icon) {
      icon.className = `fas fa-circle websocket-${status}`;
    }
  }

  /**
   * 渲染所有面板
   */
  renderPanels() {
    const container = document.getElementById("data-display");
    if (!container) return;

    container.innerHTML = "";

    this.configs.forEach((config) => {
      if (config.enabled !== false) {
        const panel = this.createPanel(config);
        container.appendChild(panel);
        this.loadPanelData(config.id);
      }
    });
  }

  /**
   * 创建面板元素
   * @param {object} config - 配置
   * @returns {HTMLElement} 面板元素
   */
  createPanel(config) {
    const panel = document.createElement("div");
    panel.className = "data-item";
    panel.id = `panel-${config.id}`;
    panel.innerHTML = `
      <h4>${config.name}</h4>
      <div class="panel-content" id="panel-content-${config.id}">
        <span class="loading">加载中...</span>
      </div>
      <div class="panel-status" id="panel-status-${config.id}">
        <span class="status-indicator"><i class="fas fa-circle"></i></span>
      </div>
    `;
    return panel;
  }

  /**
   * 加载面板数据
   * @param {string} configId - 配置 ID
   */
  async loadPanelData(configId) {
    try {
      const response = await fetch(`/data/${configId}/current.json`);
      if (!response.ok) {
        throw new Error("数据加载失败");
      }
      const data = await response.json();
      this.updatePanel(configId, data);
    } catch (error) {
      console.error(`加载数据失败 [${configId}]:`, error);
      this.setPanelError(configId, error.message);
    }
  }

  /**
   * 刷新面板
   * @param {string} configId - 配置 ID
   */
  refreshPanel(configId) {
    this.loadPanelData(configId);
  }

  /**
   * 刷新所有面板
   */
  refreshAllPanels() {
    this.configs.forEach((config) => {
      if (config.enabled !== false) {
        this.loadPanelData(config.id);
      }
    });
  }

  /**
   * 更新面板内容
   * @param {string} configId - 配置 ID
   * @param {object} data - 数据
   */
  updatePanel(configId, data) {
    const config = this.configs.find((c) => c.id === configId);
    if (!config) return;

    const container = document.getElementById(`panel-content-${configId}`);
    if (!container) return;

    // 根据面板类型渲染
    switch (config.panel) {
      case "traffic":
        this.renderTrafficPanel(container, data, config);
        break;
      case "model-remain":
        this.renderModelRemainPanel(container, data, config);
        break;
      case "simple":
        this.renderSimplePanel(container, data, config);
        break;
      case "custom":
        this.renderCustomPanel(container, data, config);
        break;
      default:
        container.innerHTML = `<span>未知面板类型: ${config.panel}</span>`;
    }

    // 更新状态指示
    this.updatePanelStatus(configId, "success");
  }

  /**
   * 渲染流量面板
   * @param {HTMLElement} container - 容器
   * @param {object} data - 数据
   * @param {object} config - 配置
   */
  renderTrafficPanel(container, data, config) {
    container.innerHTML = `
      <div class="traffic-data">
        <div>总流量: <span class="value">${data.formatted?.limit || "N/A"}</span></div>
        <div>已使用: <span class="value">${data.formatted?.used || "N/A"}</span></div>
        <div>剩余: <span class="value">${data.formatted?.remaining || "N/A"}</span> (${data.usagePercent || 0}%)</div>
        <div>剩余天数: <span class="value">${data.remainingDays ?? "N/A"}</span></div>
        <div>今日已用: <span class="value">${data.formatted?.dailyDelta || "N/A"}</span></div>
      </div>
    `;
  }

  /**
   * 渲染模型配额面板
   * @param {HTMLElement} container - 容器
   * @param {object} data - 数据
   * @param {object} config - 配置
   */
  renderModelRemainPanel(container, data, config) {
    const modelsHtml = (data.models || []).map((model) => `
      <div class="model-item">
        <div class="model-name">${model.name}</div>
        <div class="model-health status-${model.health.status}">
          <span class="health-bar" style="width: ${Math.min(model.health.health, 100)}%"></span>
          <span class="health-text">${model.health.statusText} (${model.health.health}%)</span>
        </div>
        <div class="model-info">
          剩余: ${model.formatted?.usageCount || 0} / ${model.formatted?.totalCount || 0}
        </div>
        <div class="model-time">
          有效期: ${model.formatted?.startTime} - ${model.formatted?.endTime}
        </div>
      </div>
    `).join("");

    container.innerHTML = `
      <div class="model-remain-data">
        ${modelsHtml || '<span>无模型数据</span>'}
      </div>
    `;
  }

  /**
   * 渲染简单面板
   * @param {HTMLElement} container - 容器
   * @param {object} data - 数据
   * @param {object} config - 配置
   */
  renderSimplePanel(container, data, config) {
    container.innerHTML = `
      <div class="simple-data">
        <span class="value">${data.formatted || data.value || "N/A"}</span>
      </div>
    `;
  }

  /**
   * 渲染自定义面板
   * @param {HTMLElement} container - 容器
   * @param {object} data - 数据
   * @param {object} config - 配置
   */
  renderCustomPanel(container, data, config) {
    container.innerHTML = `
      <div class="custom-data">
        ${data.rendered || JSON.stringify(data.renderedObject) || "N/A"}
      </div>
    `;
  }

  /**
   * 设置面板错误状态
   * @param {string} configId - 配置 ID
   * @param {string} error - 错误信息
   */
  setPanelError(configId, error) {
    const container = document.getElementById(`panel-content-${configId}`);
    if (container) {
      container.innerHTML = `<span class="error">错误: ${error}</span>`;
    }
    this.updatePanelStatus(configId, "error");
  }

  /**
   * 更新面板状态指示
   * @param {string} configId - 配置 ID
   * @param {string} status - 状态
   */
  updatePanelStatus(configId, status) {
    const statusEl = document.getElementById(`panel-status-${configId}`);
    if (statusEl) {
      const icon = statusEl.querySelector("i");
      if (icon) {
        icon.className = `fas fa-circle status-${status}`;
      }
    }
  }
}

// 导出
export default App;
