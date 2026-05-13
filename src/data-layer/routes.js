/**
 * REST API 路由 — 供 Vue 前端调用
 */
const db = require('./database');

function setupRoutes(app, config) {
  const deviceName = config.onenet.deviceName;

  // 获取所有属性最新值
  app.get('/api/latest', async (_req, res) => {
    try {
      const data = await db.getLatest(deviceName);
      res.json({ code: 0, data });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // 获取单个属性最新值
  app.get('/api/latest/:property', async (req, res) => {
    try {
      const data = await db.getLatest(deviceName);
      const val = data[req.params.property];
      if (val !== undefined) {
        val.property = req.params.property;
      }
      res.json({ code: 0, data: val || null });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // 获取属性历史数据
  app.get('/api/history/:property', async (req, res) => {
    try {
      const { start, end, limit } = req.query;
      const rows = await db.getHistory(
        deviceName, req.params.property,
        start ? parseInt(start, 10) : null,
        end ? parseInt(end, 10) : null,
        limit ? parseInt(limit, 10) : 500
      );
      res.json({ code: 0, data: rows });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // 系统状态
  app.get('/api/status', async (_req, res) => {
    try {
      const lastTime = await db.getLastDataTime(deviceName);
      const now = Date.now();
      const online = (now - lastTime) < 60000; // 1分钟内有心跳视为在线
      res.json({
        code: 0,
        data: {
          deviceName,
          lastDataTime: lastTime,
          lastDataTimeStr: new Date(lastTime).toISOString(),
          online,
          pollInterval: config.server.pollInterval
        }
      });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });
}

module.exports = { setupRoutes };
