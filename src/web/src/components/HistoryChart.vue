<template>
  <div class="chart-section">
    <div class="chart-header">
      <span style="font-size:14px;font-weight:600">历史数据</span>
      <div>
        <label style="font-size:12px;color:#8899aa;margin-right:4px">属性:</label>
        <select v-model="property" @change="load">
          <option v-for="p in properties" :key="p.key" :value="p.key">{{ p.name }}</option>
        </select>
      </div>
      <div>
        <label style="font-size:12px;color:#8899aa;margin-right:4px">时间段:</label>
        <select v-model="range" @change="load">
          <option value="1h">最近1小时</option>
          <option value="6h">最近6小时</option>
          <option value="24h">最近24小时</option>
          <option value="7d">最近7天</option>
        </select>
      </div>
      <button @click="load">刷新</button>
    </div>
    <div ref="chartDom" style="width:100%;height:400px"></div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue';
import * as echarts from 'echarts';
import { fetchHistory } from '../utils/api.js';
import { deviceStore } from '../stores/device.js';

const properties = [
  { key: 'PH', name: 'pH值' },
  { key: 'TDS', name: 'TDS' },
  { key: 'Temperature', name: '温度' },
  { key: 'Turbidity', name: '浊度' }
];

const property = ref('PH');
const range = ref('1h');
const chartDom = ref(null);
let chart = null;

function getTimeRange() {
  const now = Date.now();
  const map = { '1h': 3600000, '6h': 21600000, '24h': 86400000, '7d': 604800000 };
  return { start: now - (map[range.value] || 3600000), end: now };
}

async function load() {
  if (!deviceStore.currentDevice) return;
  try {
    const { start, end } = getTimeRange();
    const res = await fetchHistory(property.value, start, end);
    if (res.code === 0 && chart) {
      const xData = [], yData = [];
      (res.data || []).forEach(p => {
        xData.push(new Date(p.time).toLocaleString('zh-CN'));
        yData.push(p.value);
      });
      chart.setOption({
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: xData, axisLabel: { color: '#8899aa', fontSize: 11, rotate: 30 } },
        yAxis: { type: 'value', axisLabel: { color: '#8899aa' }, splitLine: { lineStyle: { color: '#1a2f50' } } },
        grid: { left: 50, right: 20, top: 20, bottom: 60 },
        series: [{
          type: 'line', data: yData, smooth: true, symbol: 'none',
          lineStyle: { color: '#4fc3f7', width: 2 },
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(79,195,247,0.3)' },
            { offset: 1, color: 'rgba(79,195,247,0.02)' }
          ])}
        }]
      }, true);
    }
  } catch (e) { /* silent */ }
}

// 监听设备切换
watch(() => deviceStore.currentDevice?.device_name, () => {
  load();
});

onMounted(async () => {
  await nextTick();
  if (chartDom.value) {
    chart = echarts.init(chartDom.value);
    await load();

    // 监听窗口大小变化
    const resizeObserver = new ResizeObserver(() => chart?.resize());
    resizeObserver.observe(chartDom.value);
  }
});
onUnmounted(() => { chart?.dispose(); });
</script>
