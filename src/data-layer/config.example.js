/**
 * 配置模板 — 提交到 git
 * 复制为 config.local.js 并填入真实值
 */
const path = require('path');

module.exports = {
  // OneNET 平台配置
  onenet: {
    productId: 'YOUR_PRODUCT_ID',
    deviceName: 'YOUR_DEVICE_IMEI',
    accessKey: 'YOUR_ACCESS_KEY',
    apiHost: 'iot-api.heclouds.com'
  },

  // SQLite 数据库（零安装，自动创建）
  sqlite: {
    path: path.join(__dirname, 'data', 'water_quality.db')
  },

  // 服务配置
  server: {
    port: 3000,
    pollInterval: 5000         // OneNET 轮询间隔（毫秒）
  }
};
