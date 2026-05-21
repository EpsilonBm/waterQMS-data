/**
 * DeviceManager — 多设备轮询引擎
 * 每台设备独立 setInterval 定时器，独立去重，独立启停
 */
const onenet = require('./onenet');
const database = require('./database');

class DeviceManager {
  constructor(config) {
    this.config = config;
    this.timers = {};        // device_name → setTimeout id
    this.lastValues = {};    // device_name → { property_key: value }
    this.pollInterval = config.server.pollInterval || 5000;
    this.pollCounts = {};    // device_name → count
    this.activeDeviceName = null;
  }

  /**
   * 启动所有启用设备的轮询
   */
  async start() {
    const devices = database.getAllDevices();
    console.log(`[DeviceManager] 加载了 ${devices.length} 台设备`);

    for (const device of devices) {
      if (device.enabled) {
        this.startPolling(device);
      }
    }

    // 设置默认活跃设备
    if (devices.length > 0 && !this.activeDeviceName) {
      const first = devices.find(d => d.enabled) || devices[0];
      this.activeDeviceName = first.device_name;
    }
  }

  /**
   * 为某台设备启动轮询
   */
  startPolling(device) {
    const { device_name, product_id, access_key, api_host } = device;

    // 避免重复启动
    if (this.timers[device_name]) {
      console.log(`[DeviceManager] 设备已在轮询中: ${device_name}`);
      return;
    }

    // 初始化去重字典
    if (!this.lastValues[device_name]) {
      this.lastValues[device_name] = {};
    }
    if (!this.pollCounts[device_name]) {
      this.pollCounts[device_name] = 0;
    }

    // 构建设备专属配置（符合 onenet.queryDeviceProperties 的签名）
    const deviceConfig = {
      onenet: {
        productId: product_id,
        deviceName: device_name,
        accessKey: access_key,
        apiHost: api_host || 'iot-api.heclouds.com'
      }
    };

    console.log(`[DeviceManager] 启动轮询: ${device.label || device_name} (${device_name})`);

    const tick = async () => {
      this.pollCounts[device_name]++;

      try {
        const properties = await onenet.queryDeviceProperties(deviceConfig);
        const keys = Object.keys(properties);

        if (keys.length > 0) {
          for (const key of keys) {
            const { value, time } = properties[key];
            const prevValue = this.lastValues[device_name][key];

            if (prevValue !== value) {
              await database.insertProperty(device_name, key, value, time);
              this.lastValues[device_name][key] = value;
            }
          }

          // 每10次打印摘要
          if (this.pollCounts[device_name] % 10 === 0) {
            const summary = keys.map(k => `${k}=${properties[k].value}`).join(' ');
            console.log(`[Poll ${device_name} #${this.pollCounts[device_name]}] ${summary}`);
          }
        }
      } catch (err) {
        if (this.pollCounts[device_name] <= 3 || this.pollCounts[device_name] % 20 === 0) {
          console.error(`[Poll ${device_name} #${this.pollCounts[device_name]}] 错误:`, err.message);
        }
      }

      // 仅当定时器仍存在时才继续（防止 stop 后残留）
      if (this.timers[device_name]) {
        this.timers[device_name] = setTimeout(tick, this.pollInterval);
      }
    };

    // 延迟 1s 后启动首次轮询
    this.timers[device_name] = setTimeout(tick, 1000);
  }

  /**
   * 停止某台设备的轮询
   */
  stopPolling(deviceName) {
    const timer = this.timers[deviceName];
    if (timer) {
      clearTimeout(timer);
      delete this.timers[deviceName];
      console.log(`[DeviceManager] 已停止轮询: ${deviceName}`);
    }
  }

  /**
   * 重启设备轮询（配置变更后）
   */
  restartPolling(device) {
    this.stopPolling(device.device_name);
    this.startPolling(device);
  }

  /**
   * 获取当前活跃设备名（向后兼容）
   */
  getActiveDeviceName() {
    return this.activeDeviceName;
  }

  /**
   * 设置活跃设备名
   */
  setActiveDeviceName(deviceName) {
    this.activeDeviceName = deviceName;
  }

  /**
   * 停止所有轮询
   */
  stopAll() {
    Object.keys(this.timers).forEach(name => this.stopPolling(name));
  }
}

module.exports = DeviceManager;
