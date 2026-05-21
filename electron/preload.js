/**
 * Electron preload — 通过 contextBridge 安全暴露 API 给渲染进程
 */
const { contextBridge } = require('electron');

// 从 URL query 中解析 API 端口（Express 随机端口）
const urlParams = new URLSearchParams(window.location.search);
const apiPort = urlParams.get('apiPort') || '3000';

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  apiBase: `http://localhost:${apiPort}/api`
});
