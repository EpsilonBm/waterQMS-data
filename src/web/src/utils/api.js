import axios from 'axios';
import { deviceStore } from '../stores/device.js';

// 默认使用 Vite 代理 (/api → localhost:3000)
// 可在配置面板中修改为完整 URL
const STORAGE_KEY = 'wq_api_base';

function getBaseURL() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) return stored;
  return '/api';
}

const api = axios.create({ baseURL: getBaseURL(), timeout: 10000 });

export function setApiBase(url) {
  localStorage.setItem(STORAGE_KEY, url);
  api.defaults.baseURL = url;
}

export function getApiBase() {
  return api.defaults.baseURL;
}

// 获取当前活跃设备名
function deviceParam() {
  const name = deviceStore.currentDevice?.device_name;
  return name ? { device: name } : {};
}

// ==================== 数据端点（多设备） ====================

export async function fetchLatest(deviceName) {
  const params = {};
  const name = deviceName || deviceStore.currentDevice?.device_name;
  if (name) params.device = name;
  const { data } = await api.get('/latest', { params });
  return data;
}

export async function fetchHistory(property, start, end, limit = 500) {
  const params = { limit };
  if (start) params.start = start;
  if (end) params.end = end;
  const name = deviceStore.currentDevice?.device_name;
  if (name) params.device = name;
  const { data } = await api.get(`/history/${property}`, { params });
  return data;
}

export async function fetchStatus(deviceName) {
  const params = {};
  const name = deviceName || deviceStore.currentDevice?.device_name;
  if (name) params.device = name;
  const { data } = await api.get('/status', { params });
  return data;
}

// ==================== 设备管理 CRUD ====================

export async function fetchDevices() {
  const { data } = await api.get('/devices');
  return data;
}

export async function addDevice({ label, productId, deviceName, accessKey, apiHost }) {
  const { data } = await api.post('/devices', {
    label, productId, deviceName, accessKey, apiHost
  });
  return data;
}

export async function updateDevice(id, { label, productId, deviceName, accessKey, apiHost }) {
  const { data } = await api.put(`/devices/${id}`, {
    label, productId, deviceName, accessKey, apiHost
  });
  return data;
}

export async function deleteDevice(id) {
  const { data } = await api.delete(`/devices/${id}`);
  return data;
}

export async function toggleDevice(id) {
  const { data } = await api.put(`/devices/${id}/toggle`);
  return data;
}
