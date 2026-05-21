/**
 * 设备共享状态 — 响应式存储，所有组件共享
 */
import { reactive } from 'vue';

export const deviceStore = reactive({
  currentDevice: null,      // 当前选中设备对象 { id, label, device_name, ... }
  devices: [],              // 所有设备列表
  loading: false
});

export function setCurrentDevice(device) {
  deviceStore.currentDevice = device;
}

export function setDevices(devices) {
  deviceStore.devices = devices;
}

export function getCurrentDeviceName() {
  return deviceStore.currentDevice?.device_name || '';
}
