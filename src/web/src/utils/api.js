import axios from 'axios';

// 默认使用 Vite 代理 (/api → localhost:3000)
// 可在配置面板中修改为完整 URL (如 http://192.168.1.100:3000/api)
const STORAGE_KEY = 'wq_api_base';

function getBaseURL() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) return stored;
  return '/api';  // Vite 代理
}

const api = axios.create({ baseURL: getBaseURL(), timeout: 10000 });

export function setApiBase(url) {
  localStorage.setItem(STORAGE_KEY, url);
  api.defaults.baseURL = url;
}

export function getApiBase() {
  return api.defaults.baseURL;
}

export async function fetchLatest() {
  const { data } = await api.get('/latest');
  return data;
}

export async function fetchHistory(property, start, end, limit = 500) {
  const params = { limit };
  if (start) params.start = start;
  if (end) params.end = end;
  const { data } = await api.get(`/history/${property}`, { params });
  return data;
}

export async function fetchStatus() {
  const { data } = await api.get('/status');
  return data;
}
