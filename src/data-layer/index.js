/**
 * 数据层主入口
 * 功能：定时轮询 OneNET → 存入 SQLite → 提供 REST API
 *
 * 用法：
 *   1. CLI 模式: node index.js
 *   2. 模块模式: const { createApp } = require('./index');
 *                 const { app, server, deviceManager, port } = await createApp({ port: 3000 });
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const onenet = require('./onenet');
const database = require('./database');
const DeviceManager = require('./device-manager');
const { setupRoutes } = require('./routes');

/**
 * 加载配置（优先 config.local.js → config.example.js）
 */
function loadConfig(overrides = {}) {
  const configPath = path.join(__dirname, 'config.local.js');
  const examplePath = path.join(__dirname, 'config.example.js');

  let config;
  if (fs.existsSync(configPath)) {
    config = require(configPath);
    console.log('[Config] 使用本地配置 (config.local.js)');
  } else {
    config = require(examplePath);
    console.warn('[Config] 未找到 config.local.js，使用示例配置');
  }

  // 应用覆盖
  if (overrides.sqlitePath) {
    config.sqlite = { ...config.sqlite, path: overrides.sqlitePath };
  }
  if (overrides.port) {
    config.server = { ...config.server, port: overrides.port };
  }
  if (overrides.pollInterval) {
    config.server = { ...config.server, pollInterval: overrides.pollInterval };
  }

  return config;
}

/**
 * 创建并启动数据层应用
 * @param {object} options - 可选覆盖配置
 * @param {string} options.sqlitePath - SQLite 数据库路径
 * @param {number} options.port - HTTP 端口（0 = 随机端口）
 * @param {number} options.pollInterval - 轮询间隔（毫秒）
 * @returns {Promise<{app, server, deviceManager, port}>}
 */
async function createApp(options = {}) {
  const config = loadConfig(options);

  const app = express();
  app.use(cors());
  app.use(express.json());

  console.log('[启动] 水质检测站数据层');

  // 1. 初始化数据库
  try {
    database.init(config);
  } catch (err) {
    console.error('[DB] 初始化失败:', err.message);
    throw err;
  }

  // 2. 从 config.local.js 迁移单设备到 devices 表
  database.migrateFromConfig(config);

  // 3. 创建设备管理器
  const deviceManager = new DeviceManager(config);

  // 4. 设置 API 路由
  setupRoutes(app, deviceManager);

  // 5. 启动 HTTP 服务
  const port = config.server.port || 3000;

  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => {
      const actualPort = server.address().port;
      console.log(`[Server] REST API 已启动: http://localhost:${actualPort}`);
      console.log(`[Server] 接口列表:`);
      console.log(`  GET    /api/latest              — 所有属性最新值 [?device=]`);
      console.log(`  GET    /api/latest/:key         — 单个属性最新值 [?device=]`);
      console.log(`  GET    /api/history/:key        — 属性历史数据 [?device=&start=&end=&limit=]`);
      console.log(`  GET    /api/status              — 系统状态 [?device=]`);
      console.log(`  GET    /api/devices             — 设备列表`);
      console.log(`  POST   /api/devices             — 添加设备`);
      console.log(`  PUT    /api/devices/:id         — 编辑设备`);
      console.log(`  DELETE /api/devices/:id         — 删除设备`);
      console.log(`  PUT    /api/devices/:id/toggle  — 启停轮询`);

      // 6. 启动多设备轮询
      deviceManager.start().then(() => {
        resolve({ app, server, deviceManager, port: actualPort, config });
      }).catch(reject);
    });

    server.on('error', reject);
  });
}

// ==================== CLI 模式（node index.js 直接运行） ====================
if (require.main === module) {
  createApp().catch(err => {
    console.error('启动失败:', err);
    process.exit(1);
  });
}

module.exports = { createApp };
