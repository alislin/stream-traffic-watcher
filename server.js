import http from "http";
import fs from "fs";
import path from "path";
import cron from "node-cron";
import { WebSocketServer } from "ws";
import { fileURLToPath } from "url";
import { loadConfig, saveConfig, getEnabledConfigs, getConfigById, upsertConfig, deleteConfig, validateConfig } from "./src/config.js";
import { Scheduler } from "./src/scheduler.js";
import "./src/panels/index.js";
import { calculateTrafficHealth, calculateModelHealth } from "./src/panels/registry.js";
import { checkAndPerformUpdate, startPeriodicCheck, _readCurrentVersion } from "./src/update.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataPath = path.resolve("./");

export async function flowServer(opt) {
  const hostname = "127.0.0.1";
  const port = opt?.port ?? 23110;
  const wsPort = +port + 1;
  const directoryToServe = opt?.path ?? __dirname;
  const logger = opt?.logger ?? console;
  const configPath = path.join(directoryToServe, "data", "config.json");

  // 创建 WebSocket 服务器
  const wss = new WebSocketServer({ port: wsPort });

  wss.on("connection", (ws) => {
    logger.log("Client connected");
    ws.on("close", () => logger.log("Client disconnected"));
  });

  /**
   * 广播 WebSocket 消息
   * @param {string|object} message - 消息内容
   */
  function broadcast(message) {
    const msgStr = typeof message === "string" ? message : JSON.stringify(message);
    wss.clients.forEach((client) => {
      if (client.readyState === 1) {
        // WebSocket.OPEN
        client.send(msgStr);
      }
    });
  }

  /**
   * 广播配置更新
   * @param {string} configId - 配置 ID
   */
  function broadcastUpdate(configId) {
    broadcast({
      type: "update",
      configId,
      timestamp: Date.now(),
    });
  }

  // 创建调度器
  const scheduler = new Scheduler({
    configPath,
    urlFile: path.join(directoryToServe, "url.txt"),
    dataPath: path.join(directoryToServe, "data"),
    logger,
    onUpdate: (configId, data) => {
      broadcastUpdate(configId);
    },
  });

  const server = http.createServer((req, res) => {
    let filePath = path.join(
      __dirname,
      req.url === "/" ? "index.html" : req.url
    );

    // 处理 /api/configs 端点
    if (req.url.startsWith("/api/configs")) {
      handleConfigApi(req, res);
      return;
    }

    // 处理 /api/version 端点
    if (req.url === "/api/version") {
      handleVersionApi(req, res);
      return;
    }

    // 处理 /data 目录的请求
    if (req.url.startsWith("/data")) {
      const dataFilePath = path.join(directoryToServe ?? dataPath, req.url);
      logger.log("/data ----> ", dataFilePath);

      fs.readFile(dataFilePath, (err, content) => {
        if (err) {
          if (err.code === "ENOENT") {
            res.writeHead(404);
            res.end("404 Not Found");
          } else {
            res.writeHead(500);
            res.end("500 Internal Server Error: " + err.code);
          }
        } else {
          const contentType = getContentType(dataFilePath);

          // 对于 JSON 文件，动态计算健康度（实时值，不存储）
          if (contentType.includes("application/json")) {
            try {
              const data = JSON.parse(content.toString());

              // 检查是否是流量面板数据（包含 used, limit, resetDay 字段）
              if (typeof data.used === "number" && typeof data.limit === "number" && data.resetDay !== null && data.resetDay !== undefined) {
                const health = calculateTrafficHealth(data.used, data.limit, data.resetDay);
                data.health = health;
              }

              // 检查是否是模型配额数据（包含 models 数组）
              if (Array.isArray(data.models)) {
                data.models = data.models.map((model) => ({
                  ...model,
                  health: calculateModelHealth({
                    start_time: model.startTime,
                    end_time: model.endTime,
                    current_interval_total_count: model.totalCount,
                    current_interval_usage_count: model.usageCount,
                  }),
                }));
              }

              res.writeHead(200, { "Content-Type": contentType });
              res.end(JSON.stringify(data));
            } catch (parseError) {
              res.writeHead(200, { "Content-Type": contentType });
              res.end(content);
            }
          } else {
            res.writeHead(200, { "Content-Type": contentType });
            res.end(content);
          }
        }
      });
    } else if (req.url === "/info") {
      const dataFilePath = path.join(directoryToServe ?? dataPath, req.url);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`req: ${req.url} \npath: ${dataFilePath}`);
    } else {
      logger.log("file ----> ", filePath);
      fs.readFile(filePath, (err, content) => {
        if (err) {
          if (err.code === "ENOENT") {
            res.writeHead(404);
            res.end("404 Not Found");
          } else {
            res.writeHead(500);
            res.end("500 Internal Server Error: " + err.code);
          }
        } else {
          const contentType = getContentType(filePath);
          res.writeHead(200, { "Content-Type": contentType });
          res.end(content);
        }
      });
    }
  });

  /**
   * 处理版本 API 请求
   * @param {object} req - 请求对象
   * @param {object} res - 响应对象
   */
  function handleVersionApi(req, res) {
    try {
      // 检测是否在 Electron 打包环境中运行
      const isElectron = !!process.resourcesPath;
      const versionInfo = _readCurrentVersion(isElectron);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(versionInfo));
    } catch (error) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: error.message }));
    }
  }

  /**
   * 处理配置 API 请求
   * @param {object} req - 请求对象
   * @param {object} res - 响应对象
   */
  function handleConfigApi(req, res) {
    const url = new URL(req.url, `http://${hostname}:${port}`);
    const pathname = url.pathname;

    // 设置 CORS
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      // GET /api/configs - 获取所有配置
      if (req.method === "GET" && pathname === "/api/configs") {
        const config = loadConfig({ configPath });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(config));
        return;
      }

      // PUT /api/configs/reorder - 重新排序配置（必须在 idMatch 检查之前）
      if (req.method === "PUT" && pathname === "/api/configs/reorder") {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
          try {
            const { configIds } = JSON.parse(body);
            const config = loadConfig({ configPath });

            // 根据新顺序重新排列
            const sortedConfigs = [];
            configIds.forEach((id) => {
              const item = config.configs.find((c) => c.id === id);
              if (item) sortedConfigs.push(item);
            });
            // 添加未在列表中的配置（保留禁用或旧的配置）
            config.configs.forEach((item) => {
              if (!configIds.includes(item.id)) {
                sortedConfigs.push(item);
              }
            });
            config.configs = sortedConfigs;

            if (saveConfig(config, configPath)) {
              // 广播更新信号，让前端重新加载配置
              broadcast({ type: "reload" });
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ success: true, config }));
            } else {
              res.writeHead(500, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ success: false, error: "保存失败" }));
            }
          } catch (error) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
        return;
      }

      // POST /api/configs - 保存配置
      if (req.method === "POST" && pathname === "/api/configs") {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
          try {
            const newConfig = JSON.parse(body);
            const config = loadConfig({ configPath });

            if (Array.isArray(newConfig)) {
              // 批量保存
              config.configs = newConfig;
            } else {
              // 单个配置添加/更新
              upsertConfig(config, newConfig);
            }

            if (saveConfig(config, configPath)) {
              // 重新加载调度器
              scheduler.reload();
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ success: true, config }));
            } else {
              res.writeHead(500, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ success: false, error: "保存失败" }));
            }
          } catch (error) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
        return;
      }

      // GET /api/configs/:id - 获取单个配置
      const idMatch = pathname.match(/^\/api\/configs\/([^/]+)$/);
      // 匹配 /api/configs/:id/* 子路径（如 /api/configs/xxx/refresh）
      const idSubpathMatch = pathname.match(/^\/api\/configs\/([^/]+)\/(.+)$/);
      if (req.method === "GET" && idMatch) {
        const id = idMatch[1];
        const config = loadConfig({ configPath });
        const configItem = getConfigById(config, id);

        if (configItem) {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(configItem));
        } else {
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "配置不存在" }));
        }
        return;
      }

      // PUT /api/configs/:id - 更新配置
      if (req.method === "PUT" && idMatch) {
        const id = idMatch[1];
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
          try {
            const updates = JSON.parse(body);
            const config = loadConfig({ configPath });
            const existingConfig = getConfigById(config, id);

            if (!existingConfig) {
              res.writeHead(404, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ error: "配置不存在" }));
              return;
            }

            const updatedConfig = { ...existingConfig, ...updates, id };
            upsertConfig(config, updatedConfig);

            if (saveConfig(config, configPath)) {
              scheduler.reload();
              broadcastUpdate(id);
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ success: true, config: updatedConfig }));
            } else {
              res.writeHead(500, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ success: false, error: "保存失败" }));
            }
          } catch (error) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
        return;
      }

      // DELETE /api/configs/:id - 删除配置
      if (req.method === "DELETE" && idMatch) {
        const id = idMatch[1];
        const config = loadConfig({ configPath });

        if (!getConfigById(config, id)) {
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "配置不存在" }));
          return;
        }

        deleteConfig(config, id);

        if (saveConfig(config, configPath)) {
          scheduler.reload();
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true }));
        } else {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: false, error: "删除失败" }));
        }
        return;
      }

      // POST /api/configs/test - 测试连接（不依赖现有配置）
      if (req.method === "POST" && pathname === "/api/configs/test") {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", async () => {
          try {
            const data = JSON.parse(body);
            const requestConfig = data.request || data;
            const result = await testConnection(requestConfig);
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, data: result }));
          } catch (error) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
        return;
      }

      // POST /api/configs/:id/test - 测试现有配置连接
      if (req.method === "POST" && pathname.endsWith("/test") && idSubpathMatch) {
        const id = idSubpathMatch[1];
        const config = loadConfig({ configPath });
        const configItem = getConfigById(config, id);

        if (!configItem) {
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "配置不存在" }));
          return;
        }

        testConnection(configItem.request)
          .then((data) => {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, data }));
          })
          .catch((error) => {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: error.message }));
          });
        return;
      }

      // POST /api/configs/:id/refresh - 立即触发数据刷新
      if (req.method === "POST" && pathname.endsWith("/refresh") && idSubpathMatch) {
        const id = idSubpathMatch[1];
        const config = loadConfig({ configPath });
        const configItem = getConfigById(config, id);

        if (!configItem) {
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "配置不存在" }));
          return;
        }

        // 异步执行刷新任务，完成后通过 WebSocket 通知前端
        scheduler.runTaskNow(id).then(() => {
          logger.log(`手动刷新完成 [${id}]`);
        }).catch((error) => {
          logger.error(`手动刷新失败 [${id}]:`, error);
        });

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: true, message: "刷新任务已启动" }));
        return;
      }

      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "端点不存在" }));
    } catch (error) {
      logger.error("Config API error:", error);
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: error.message }));
    }
  }

  /**
   * 测试连接
   * @param {object} requestConfig - 请求配置
   * @returns {Promise<object>} 响应数据
   */
  async function testConnection(requestConfig) {
    const { method = "GET", url, headers = {}, body } = requestConfig;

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
  }

  function getContentType(filePath) {
    let extname = path.extname(filePath);
    switch (extname) {
      case ".html":
        return "text/html; charset=utf-8";
      case ".js":
        return "text/javascript; charset=utf-8";
      case ".css":
        return "text/css; charset=utf-8";
      case ".json":
        return "application/json; charset=utf-8";
      case ".png":
        return "image/png";
      case ".jpg":
        return "image/jpg";
      default:
        return "application/octet-stream";
    }
  }

  // 启动调度器
  scheduler.start();

  // 启动前检查更新
  const shouldExit = await checkAndPerformUpdate(process.exit);
  if (shouldExit) {
    return;
  }

  server.listen(port, hostname, () => {
    const serviceUrl = `http://${hostname}:${port}/`;
    logger.log(`HTTP Server running at ${serviceUrl}`);
    logger.log(`WebSocket Server running at ws://${hostname}:${wsPort}`);

    // 启动后每 10 分钟定时检查更新
    startPeriodicCheck(process.exit, 10 * 60 * 1000);
  });
}
