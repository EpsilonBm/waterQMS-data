<template>
  <div class="config-section">
    <h3 style="margin-bottom:12px;font-size:14px;color:#8899aa">API 连接配置</h3>
    <label>数据层 API 地址</label>
    <input v-model="apiUrl" placeholder="http://localhost:3000/api" />
    <div class="hint">默认为 /api（Vite 代理到 localhost:3000）。<br/>
      若数据层部署在其他机器，请填写完整地址，如 http://192.168.1.100:3000/api</div>
    <button @click="save">保存并重连</button>
    <span v-if="saved" style="color:#4caf50;margin-left:12px;font-size:13px">{{ saved }}</span>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { setApiBase, getApiBase, fetchStatus } from '../utils/api.js';

const apiUrl = ref('');
const saved = ref('');

onMounted(() => { apiUrl.value = getApiBase(); });

async function save() {
  const url = apiUrl.value.trim() || '/api';
  setApiBase(url);
  try {
    const res = await fetchStatus();
    if (res.code === 0) {
      saved.value = '连接成功';
      setTimeout(() => location.reload(), 1500);  // 刷新页面加载新数据
    } else {
      saved.value = '连接失败: ' + (res.msg || '未知错误');
    }
  } catch (e) {
    saved.value = '连接失败: ' + e.message;
  }
}
</script>
