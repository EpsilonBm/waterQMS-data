/**
 * 配置模板 — 提交到 git
 * 复制为 config.local.js 并填入真实值
 */
module.exports = {
  // OneNET 平台配置
  onenet: {
    productId: 'YOUR_PRODUCT_ID',
    deviceName: 'YOUR_DEVICE_IMEI',
    accessKey: 'YOUR_ACCESS_KEY',
    apiHost: 'iot-api.heclouds.com'
  },

  // MySQL 数据库配置
  mysql: {
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'YOUR_PASSWORD',
    database: 'water_quality'
  },

  // 服务配置
  server: {
    port: 3000,
    pollInterval: 5000   // OneNET 轮询间隔 (毫秒)
  }
};
