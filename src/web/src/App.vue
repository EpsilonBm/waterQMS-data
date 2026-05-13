<template>
  <div>
    <header class="header">
      <h1>水质检测站监控</h1>
      <p>基于中国移动 OneNET 物联网平台</p>
    </header>

    <DeviceStatus ref="statusRef" />
    <Dashboard ref="dashboardRef" />
    <HistoryChart />
    <ConfigPanel />
  </div>
</template>

<script setup>
import DeviceStatus from './components/DeviceStatus.vue';
import Dashboard from './components/Dashboard.vue';
import HistoryChart from './components/HistoryChart.vue';
import ConfigPanel from './components/ConfigPanel.vue';
</script>
