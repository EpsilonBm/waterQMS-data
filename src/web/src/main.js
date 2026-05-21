import { createApp } from 'vue';
import App from './App.vue';
import './style.css';
import { setApiBase } from './utils/api.js';

// Electron 环境：使用主进程传入的 API 地址（随机端口）
if (window.electronAPI?.apiBase) {
  setApiBase(window.electronAPI.apiBase);
} else {
  // 浏览器环境：检查 URL 是否带 apiPort 参数（兼容调试）
  const params = new URLSearchParams(window.location.search);
  const apiPort = params.get('apiPort');
  if (apiPort) {
    setApiBase(`http://localhost:${apiPort}/api`);
  }
}

createApp(App).mount('#app');
