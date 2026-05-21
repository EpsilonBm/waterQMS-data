<template>
  <div class="app-layout">
    <DeviceSidebar @open-manager="showManager = true; editTarget = null" />

    <div class="main-content">
      <header class="header">
        <h1>水质检测站监控</h1>
        <p>基于中国移动 OneNET 物联网平台</p>
      </header>

      <DeviceStatus />
      <Dashboard />
      <HistoryChart />
      <ConfigPanel />
    </div>

    <DeviceManager
      :visible="showManager"
      :editDevice="editTarget"
      @close="showManager = false"
      @saved="onDeviceSaved"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import DeviceSidebar from './components/DeviceSidebar.vue';
import DeviceStatus from './components/DeviceStatus.vue';
import Dashboard from './components/Dashboard.vue';
import HistoryChart from './components/HistoryChart.vue';
import ConfigPanel from './components/ConfigPanel.vue';
import DeviceManager from './components/DeviceManager.vue';
import { fetchDevices } from './utils/api.js';
import { deviceStore, setDevices, setCurrentDevice } from './stores/device.js';

const showManager = ref(false);
const editTarget = ref(null);

async function loadDevices() {
  try {
    const res = await fetchDevices();
    if (res.code === 0) {
      setDevices(res.data);
      if (!deviceStore.currentDevice && res.data.length > 0) {
        setCurrentDevice(res.data[0]);
      }
    }
  } catch (e) { /* silent */ }
}

function onDeviceSaved() {
  showManager.value = false;
  editTarget.value = null;
}

onMounted(loadDevices);
</script>
