<template>
  <div class="dashboard">
    <div class="card" v-for="item in items" :key="item.key">
      <h3>{{ item.name }}</h3>
      <div>
        <span :class="['value', item.cls]">{{ item.display }}</span>
        <span class="unit" v-if="item.unit">{{ item.unit }}</span>
      </div>
      <div class="range">{{ item.rangeText }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { fetchLatest } from '../utils/api.js';
import { deviceStore } from '../stores/device.js';

const data = ref({});

const propDefs = {
  PH:              { name: 'pH值', cls: 'ph', unit: '',     min: 0,  max: 14,  step: 0.01 },
  TDS:             { name: 'TDS',  cls: 'tds', unit: 'ppm', min: 0,  max: 5000, step: 1 },
  Temperature:     { name: '温度', cls: 'temp', unit: '°C', min: -6, max: 130, step: 0.1 },
  Turbidity:       { name: '浊度', cls: 'turb', unit: 'NTU', min: 0, max: 400, step: 0.1 },
  Turbidity_state: { name: '浊度状况', cls: 'state', unit: '', min: 1, max: 4, step: 1,
    labels: { 1: 'EXCELLENT', 2: 'GOOD', 3: 'MODERATE', 4: 'POOR' } }
};

const items = computed(() => {
  return Object.entries(propDefs).map(([key, def]) => {
    const val = data.value[key]?.value;
    let display = '--';
    if (val !== undefined && val !== null) {
      if (def.labels) {
        display = def.labels[val] || val;
      } else {
        display = typeof val === 'number' ? val.toFixed(def.step < 1 ? 2 : 0) : val;
      }
    }
    return {
      key, name: def.name, cls: def.cls, unit: def.unit, display,
      rangeText: `${def.min} ~ ${def.max}`
    };
  });
});

let timer;
async function refresh() {
  if (!deviceStore.currentDevice) return;
  try {
    const res = await fetchLatest();
    if (res.code === 0) data.value = res.data;
  } catch (e) { /* silent */ }
}

// 监听设备切换
watch(() => deviceStore.currentDevice?.device_name, () => {
  data.value = {};
  refresh();
});

onMounted(() => { refresh(); timer = setInterval(refresh, 3000); });
onUnmounted(() => clearInterval(timer));
</script>
