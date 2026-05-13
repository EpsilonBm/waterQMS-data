/**
 * 数据层主入口
 * 功能：定时轮询 OneNET → 存入 SQLite → 提供 REST API
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// ---------- 加载配置 ----------
const configPath = path.join(__dirname, 'config.local.js');
const examplePath = path.join(__dirname, 'config.example.js');

let config;
if (fs.existsSync(configPath)) {
  config = require(configPath);
  console.log('[Config] 使用本地配置 (config.local.js)');
} else {
  config = require(examplePath);
  console.warn('[Config] ⚠️  未找到 config.local.js，使用示例配置 (config.example.js)');
  console.warn('[Config] ⚠️  请复制 config.example.js → config.local.js 并填入真实密钥');
}

// ---------- 依赖 ----------
const onenet = require('./onenet');
const database = require('./database');
const { setupRoutes } = require('./routes');

// ---------- 主逻辑 ----------
const app = express();
app.use(cors());
app.use(express.json());

async function main() {
  console.log('[启动] 水质检测站数据层');

  // 1. 初始化数据库
  try {
    await database.init(config);
  } catch (err) {
    console.error('[DB] 初始化失败:', err.message);
    console.error('[DB] 请确认 config.local.js 中 sqlite.path 路径可写');
    process.exit(1);
  }

  // 2. 设置 API 路由
  setupRoutes(app, config);

  // 3. 启动 HTTP 服务
  const port = config.server.port || 3000;
  app.listen(port, () => {
    console.log(`[Server] REST API 已启动: http://localhost:${port}`);
    console.log(`[Server] 接口列表:`);
    console.log(`  GET /api/latest          — 所有属性最新值`);
    console.log(`  GET /api/latest/:key     — 单个属性最新值`);
    console.log(`  GET /api/history/:key    — 属性历史数据 ?start=&end=&limit=`);
    console.log(`  GET /api/status          — 系统状态`);
  });

  // 4. 启动轮询循环
  pollLoop(config);
}

// ---------- 轮询循环 ----------
let pollCount = 0;
let lastValues = {}; // 用于去重：只写入变化的属性

async function pollLoop(config) {
  const interval = config.server.pollInterval || 5000;
  const deviceName = config.onenet.deviceName;

  console.log(`[Poll] 开始轮询 OneNET，间隔 ${interval}ms`);

  const tick = async () => {
    pollCount++;
    try {
      const properties = await onenet.queryDeviceProperties(config);
      const count = Object.keys(properties).length;

      if (count > 0) {
        // 写入数据库
        const keys = Object.keys(properties);
        for (const key of keys) {
          const { value, time } = properties[key];
          // 去重：只写入变化的属性（减少数据库写入）
          const prevKey = `${key}`;
          if (lastValues[prevKey] !== value) {
            await database.insertProperty(deviceName, key, value, time);
            lastValues[prevKey] = value;
          }
        }
        // 每10次轮询打印一次摘要
        if (pollCount % 10 === 0) {
          const summary = keys.map(k => `${k}=${properties[k].value}`).join(' ');
          console.log(`[Poll #${pollCount}] ${summary}`);
        }
      }
    } catch (err) {
      if (pollCount <= 3 || pollCount % 20 === 0) {
        console.error(`[Poll #${pollCount}] 错误:`, err.message);
      }
    }
    setTimeout(tick, interval);
  };

  // 启动第一次延迟(让服务先 ready)
  setTimeout(tick, 1000);
}

main().catch(err => {
  console.error('启动失败:', err);
  process.exit(1);
});
