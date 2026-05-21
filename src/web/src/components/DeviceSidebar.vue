<template>
  <div class="sidebar">
    <div class="sidebar-header">
      <span class="sidebar-title">监测站点</span>
      <button class="sidebar-add-btn" @click="$emit('open-manager')" title="管理设备">+</button>
    </div>
    <div class="sidebar-list">
      <div
        v-for="device in store.devices"
        :key="device.id"
        :class="['sidebar-item', { active: store.currentDevice?.id === device.id }]"
        @click="select(device)"
      >
        <span :class="['sidebar-dot', device.enabled ? 'online' : 'offline']"></span>
        <span class="sidebar-label">{{ device.label || device.device_name }}</span>
        <span v-if="device.enabled" class="sidebar-badge">运行中</span>
      </div>
      <div v-if="store.devices.length === 0" class="sidebar-empty">
        暂无设备，点击 + 添加
      </div>
    </div>
  </div>
</template>

<script setup>
import { deviceStore, setCurrentDevice } from '../stores/device.js';

const store = deviceStore;
const emit = defineEmits(['open-manager']);

function select(device) {
  setCurrentDevice(device);
}
</script>
