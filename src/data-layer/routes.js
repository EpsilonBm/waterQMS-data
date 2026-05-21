/**
 * REST API 路由 — 供 Vue 前端调用
 * 支持多设备：所有数据端点接受 ?device=DEVICE_NAME 可选参数
 */
const db = require('./database');

function setupRoutes(app, deviceManager) {

  // 解析目标设备名（query 参数 > 活跃设备 > 第一台启用设备）
  function resolveDevice(req) {
    const qDevice = req.query.device;
    if (qDevice) return qDevice;

    const active = deviceManager.getActiveDeviceName();
    if (active) return active;

    const devices = db.getAllDevices();
    const first = devices.find(d => d.enabled) || devices[0];
    return first ? first.device_name : '';
  }

  // ==================== 设备数据端点（多设备支持） ====================

  // 获取所有属性最新值
  app.get('/api/latest', async (req, res) => {
    try {
      const deviceName = resolveDevice(req);
      if (!deviceName) return res.json({ code: -1, msg: '没有可用的设备' });
      const data = await db.getLatest(deviceName);
      res.json({ code: 0, data, device: deviceName });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // 获取单个属性最新值
  app.get('/api/latest/:property', async (req, res) => {
    try {
      const deviceName = resolveDevice(req);
      if (!deviceName) return res.json({ code: -1, msg: '没有可用的设备' });
      const data = await db.getLatest(deviceName);
      const val = data[req.params.property];
      if (val !== undefined) {
        val.property = req.params.property;
      }
      res.json({ code: 0, data: val || null, device: deviceName });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // 获取属性历史数据
  app.get('/api/history/:property', async (req, res) => {
    try {
      const deviceName = resolveDevice(req);
      if (!deviceName) return res.json({ code: -1, msg: '没有可用的设备' });
      const { start, end, limit } = req.query;
      const rows = await db.getHistory(
        deviceName, req.params.property,
        start ? parseInt(start, 10) : null,
        end ? parseInt(end, 10) : null,
        limit ? parseInt(limit, 10) : 500
      );
      res.json({ code: 0, data: rows, device: deviceName });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // 系统状态
  app.get('/api/status', async (req, res) => {
    try {
      const deviceName = resolveDevice(req);
      if (!deviceName) return res.json({ code: -1, msg: '没有可用的设备' });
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
          pollInterval: deviceManager.pollInterval
        }
      });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // ==================== 设备管理 CRUD 端点 ====================

  // 获取设备列表
  app.get('/api/devices', (_req, res) => {
    try {
      const devices = db.getAllDevices();
      res.json({ code: 0, data: devices });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // 添加设备
  app.post('/api/devices', (req, res) => {
    try {
      const { label, productId, deviceName, accessKey, apiHost } = req.body;
      if (!productId || !deviceName || !accessKey) {
        return res.json({ code: -1, msg: '缺少必填字段: productId, deviceName, accessKey' });
      }

      // 检查 device_name 是否已存在
      const existing = db.getDeviceByName(deviceName);
      if (existing) {
        return res.json({ code: -1, msg: `设备 ${deviceName} 已存在` });
      }

      const result = db.insertDevice({
        label: label || deviceName,
        productId,
        deviceName,
        accessKey,
        apiHost: apiHost || 'iot-api.heclouds.com'
      });

      const device = db.getDevice(result.id);

      // 自动启动轮询
      if (device.enabled) {
        deviceManager.startPolling(device);
      }

      // 如果是第一台设备，设为活跃
      const allDevices = db.getAllDevices();
      if (allDevices.length === 1) {
        deviceManager.setActiveDeviceName(device.device_name);
      }

      res.json({ code: 0, data: device });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // 编辑设备
  app.put('/api/devices/:id', (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      const existing = db.getDevice(id);
      if (!existing) {
        return res.json({ code: -1, msg: '设备不存在' });
      }

      const { label, productId, deviceName, accessKey, apiHost } = req.body;

      // 检查修改后的 device_name 是否与其他设备冲突
      if (deviceName && deviceName !== existing.device_name) {
        const conflict = db.getDeviceByName(deviceName);
        if (conflict) {
          return res.json({ code: -1, msg: `设备 ${deviceName} 已存在` });
        }
      }

      const updated = db.updateDevice(id, {
        label: label || existing.label,
        productId: productId || existing.product_id,
        deviceName: deviceName || existing.device_name,
        accessKey: accessKey || existing.access_key,
        apiHost: apiHost || existing.api_host
      });

      // 重启轮询以应用新配置
      if (updated) {
        deviceManager.restartPolling(updated);
      }

      res.json({ code: 0, data: updated });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // 删除设备（级联删除数据）
  app.delete('/api/devices/:id', (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      const device = db.getDevice(id);
      if (!device) {
        return res.json({ code: -1, msg: '设备不存在' });
      }

      // 停止轮询
      deviceManager.stopPolling(device.device_name);

      // 删除设备和数据
      db.deleteDevice(id);

      // 如果当前活跃设备被删，切换到下一个
      if (deviceManager.getActiveDeviceName() === device.device_name) {
        const remaining = db.getAllDevices();
        const next = remaining.find(d => d.enabled) || remaining[0];
        deviceManager.setActiveDeviceName(next ? next.device_name : null);
      }

      console.log(`[Routes] 已删除设备: ${device.label || device.device_name} (${device.device_name})`);
      res.json({ code: 0, data: device });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  // 切换设备启用/禁用
  app.put('/api/devices/:id/toggle', (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      const toggled = db.toggleDevice(id);
      if (!toggled) {
        return res.json({ code: -1, msg: '设备不存在' });
      }

      if (toggled.enabled) {
        deviceManager.startPolling(toggled);
      } else {
        deviceManager.stopPolling(toggled.device_name);
      }

      res.json({ code: 0, data: toggled });
    } catch (err) {
      res.json({ code: -1, msg: err.message });
    }
  });

  console.log('[Routes] API 路由已设置');
}

module.exports = { setupRoutes };
