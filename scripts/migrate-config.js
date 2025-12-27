// scripts/migrate-config.js - 配置迁移脚本
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const CONFIG_FILE = path.join(projectRoot, "data", "config.json");
const URL_FILE = path.join(projectRoot, "url.txt");
const OLD_DATA_DIR = path.join(projectRoot, "data");
const BACKUP_DIR = path.join(projectRoot, "data", "backup");

/**
 * 创建备份
 * @param {string} source - 源文件/目录
 * @param {string} backupPath - 备份路径
 */
function backupFile(source, backupPath) {
  if (fs.existsSync(source)) {
    const dir = path.dirname(backupPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.copyFileSync(source, backupPath);
    console.log(`备份: ${source} -> ${backupPath}`);
  }
}

/**
 * 从 url.txt 创建默认配置
 */
function createDefaultConfig() {
  let url = "";
  if (fs.existsSync(URL_FILE)) {
    url = fs.readFileSync(URL_FILE, "utf-8").trim();
  }

  const config = {
    configs: [
      {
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
      },
    ],
  };

  return config;
}

/**
 * 迁移旧数据
 */
function migrate() {
  console.log("=== 配置迁移脚本 ===\n");

  // 检查是否已有新配置文件
  if (fs.existsSync(CONFIG_FILE)) {
    console.log("发现已存在的 config.json，跳过迁移。");
    console.log("如需重新迁移，请先删除 data/config.json");
    return;
  }

  // 检查是否有旧数据
  const hasOldData = fs.existsSync(URL_FILE) || fs.existsSync(path.join(OLD_DATA_DIR, "data.json"));

  if (!hasOldData) {
    console.log("未发现旧数据，创建默认配置...");
    const config = createDefaultConfig();
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
    console.log(`创建配置: ${CONFIG_FILE}`);
    return;
  }

  // 创建备份目录
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  // 备份旧文件
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  console.log("正在备份旧文件...\n");

  if (fs.existsSync(URL_FILE)) {
    backupFile(URL_FILE, path.join(BACKUP_DIR, `url.txt.${timestamp}`));
  }

  if (fs.existsSync(path.join(OLD_DATA_DIR, "data.json"))) {
    backupFile(path.join(OLD_DATA_DIR, "data.json"), path.join(BACKUP_DIR, `data.json.${timestamp}`));
  }

  if (fs.existsSync(path.join(OLD_DATA_DIR, "daily-data.json"))) {
    backupFile(path.join(OLD_DATA_DIR, "daily-data.json"), path.join(BACKUP_DIR, `daily-data.json.${timestamp}`));
  }

  const monthlyFiles = fs.readdirSync(OLD_DATA_DIR).filter(
    (f) => f.startsWith("daily-data-") && f.endsWith(".json") && f !== "daily-data.json"
  );
  monthlyFiles.forEach((file) => {
    backupFile(path.join(OLD_DATA_DIR, file), path.join(BACKUP_DIR, `${file}.${timestamp}`));
  });

  // 迁移数据
  console.log("\n正在迁移数据...\n");

  // 创建默认配置
  const config = createDefaultConfig();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
  console.log(`创建配置: ${CONFIG_FILE}`);

  // 迁移旧数据到默认配置目录
  const defaultDataDir = path.join(OLD_DATA_DIR, "default");
  if (!fs.existsSync(defaultDataDir)) {
    fs.mkdirSync(defaultDataDir, { recursive: true });
  }

  // 迁移 data.json
  const oldDataFile = path.join(OLD_DATA_DIR, "data.json");
  if (fs.existsSync(oldDataFile)) {
    const data = JSON.parse(fs.readFileSync(oldDataFile, "utf-8"));
    data.lastUpdated = new Date().toLocaleString("zh-CN", {
      timeZone: "Asia/Shanghai",
    });
    fs.writeFileSync(path.join(defaultDataDir, "current.json"), JSON.stringify(data, null, 2));
    console.log(`迁移数据: data/data.json -> data/default/current.json`);
  }

  // 迁移 daily-data.json
  const oldDailyFile = path.join(OLD_DATA_DIR, "daily-data.json");
  if (fs.existsSync(oldDailyFile)) {
    fs.copyFileSync(oldDailyFile, path.join(defaultDataDir, "daily-recent.json"));
    console.log(`迁移数据: data/daily-data.json -> data/default/daily-recent.json`);
  }

  // 迁移月度数据
  monthlyFiles.forEach((file) => {
    const source = path.join(OLD_DATA_DIR, file);
    const dest = path.join(defaultDataDir, file);
    fs.copyFileSync(source, dest);
    console.log(`迁移数据: data/${file} -> data/default/${file}`);
  });

  console.log("\n=== 迁移完成 ===");
  console.log(`备份位置: ${BACKUP_DIR}`);
  console.log("建议操作:");
  console.log("1. 检查新配置是否符合预期");
  console.log("2. 测试数据获取是否正常");
  console.log("3. 确认无误后可删除备份目录");
}

/**
 * 回滚迁移
 */
function rollback() {
  console.log("=== 回滚迁移 ===\n");

  if (!fs.existsSync(BACKUP_DIR)) {
    console.log("未找到备份目录");
    return;
  }

  const backups = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith(".json") || f === "url.txt");
  if (backups.length === 0) {
    console.log("备份目录为空");
    return;
  }

  // 获取最新备份
  const latestBackup = backups.sort().pop();
  const timestamp = latestBackup.split(".").slice(-2).join(".");

  console.log(`使用备份时间戳: ${timestamp}\n`);

  // 恢复文件
  const filesToRestore = [
    { backup: `url.txt.${timestamp}`, dest: URL_FILE },
    { backup: `data.json.${timestamp}`, dest: path.join(OLD_DATA_DIR, "data.json") },
    { backup: `daily-data.json.${timestamp}`, dest: path.join(OLD_DATA_DIR, "daily-data.json") },
  ];

  filesToRestore.forEach(({ backup, dest }) => {
    const backupPath = path.join(BACKUP_DIR, backup);
    if (fs.existsSync(backupPath)) {
      fs.copyFileSync(backupPath, dest);
      console.log(`恢复: ${backup} -> ${dest}`);
    }
  });

  // 恢复月度数据
  const monthlyBackups = fs.readdirSync(BACKUP_DIR).filter(
    (f) => f.startsWith("daily-data-") && f.endsWith(`.${timestamp}.json`)
  );
  monthlyBackups.forEach((file) => {
    const source = path.join(BACKUP_DIR, file);
    const dest = path.join(OLD_DATA_DIR, file.replace(`.${timestamp}`, ""));
    if (fs.existsSync(source)) {
      fs.copyFileSync(source, dest);
      console.log(`恢复: ${file} -> ${dest.replace(`.${timestamp}`, "")}`);
    }
  });

  // 删除新配置文件和数据目录
  if (fs.existsSync(CONFIG_FILE)) {
    fs.unlinkSync(CONFIG_FILE);
    console.log(`删除: ${CONFIG_FILE}`);
  }

  if (fs.existsSync(path.join(OLD_DATA_DIR, "default"))) {
    fs.rmSync(path.join(OLD_DATA_DIR, "default"), { recursive: true, force: true });
    console.log(`删除: ${path.join(OLD_DATA_DIR, "default")}`);
  }

  console.log("\n=== 回滚完成 ===");
}

// 主逻辑
const command = process.argv[2] || "migrate";

if (command === "migrate") {
  migrate();
} else if (command === "rollback") {
  rollback();
} else if (command === "status") {
  console.log("=== 迁移状态 ===");
  console.log(`配置文件存在: ${fs.existsSync(CONFIG_FILE)}`);
  console.log(`url.txt 存在: ${fs.existsSync(URL_FILE)}`);
  console.log(`旧数据存在: ${fs.existsSync(path.join(OLD_DATA_DIR, "data.json"))}`);
  console.log(`备份存在: ${fs.existsSync(BACKUP_DIR)}`);
} else {
  console.log(`未知命令: ${command}`);
  console.log("用法: node migrate-config.js [migrate|rollback|status]");
}
