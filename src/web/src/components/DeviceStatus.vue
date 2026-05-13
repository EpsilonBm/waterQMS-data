<template>
  <div class="status-bar">
    <div>
      <span :class="['status-dot', status.online ? 'online' : 'offline']"></span>
      <span style="font-size:14px">{{ status.online ? '设备在线' : '设备离线' }}</span>
      <span style="font-size:12px;color:#556677;margin-left:12px">设备: {{ status.deviceName }}</span>
    </div>
    <div style="font-size:12px;color:#556677">
      最后数据: {{ status.lastDataTimeStr || '--' }}
      &nbsp;|&nbsp; 轮询间隔: {{ status.pollInterval }}ms
    </div>
  </div>
</template>

<script setup>
import { reactive, onMounted, onUnmounted } from 'vue';
import { fetchStatus } from '../utils/api.js';

const status = reactive({
  online: false, deviceName: '', lastDataTime: 0, lastDataTimeStr: '', pollInterval: 0
});

let timer;
async function refresh() {
  try {
    const res = await fetchStatus();
    if (res.code === 0) Object.assign(status, res.data);
  } catch (e) { status.online = false; }
}
onMounted(() => { refresh(); timer = setInterval(refresh, 10000); });
onUnmounted(() => clearInterval(timer));

defineExpose({ status });  // 保留暴露给父组件
</script>
