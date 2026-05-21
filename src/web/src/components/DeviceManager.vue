<template>
  <div v-if="visible" class="modal-overlay" @click.self="close">
    <div class="modal">
      <div class="modal-header">
        <h3>{{ isEdit ? '编辑设备' : '添加设备' }}</h3>
        <button class="modal-close" @click="close">&times;</button>
      </div>
      <div class="modal-body">
        <label>设备名称</label>
        <input v-model="form.label" placeholder="如：长江口监测站" />

        <label>Product ID <span class="required">*</span></label>
        <input v-model="form.productId" placeholder="OneNET 产品ID" />

        <label>Device Name (IMEI) <span class="required">*</span></label>
        <input v-model="form.deviceName" placeholder="设备IMEI" :disabled="isEdit" />

        <label>Access Key <span class="required">*</span></label>
        <input v-model="form.accessKey" placeholder="产品 AccessKey" />

        <label>API Host</label>
        <input v-model="form.apiHost" placeholder="iot-api.heclouds.com" />
      </div>
      <div class="modal-footer">
        <button class="btn btn-danger" v-if="isEdit" @click="confirmDelete">删除设备</button>
        <div class="modal-footer-right">
          <button class="btn btn-cancel" @click="close">取消</button>
          <button class="btn btn-save" @click="save" :disabled="saving">{{ saving ? '保存中...' : '保存' }}</button>
        </div>
      </div>
      <div v-if="msg" :class="['modal-msg', msgType]">{{ msg }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch } from 'vue';
import { fetchDevices, addDevice, updateDevice, deleteDevice } from '../utils/api.js';
import { deviceStore, setDevices, setCurrentDevice } from '../stores/device.js';

const props = defineProps({
  visible: Boolean,
  editDevice: Object
});
const emit = defineEmits(['close', 'saved']);

const isEdit = ref(false);
const saving = ref(false);
const msg = ref('');
const msgType = ref('');

const form = reactive({
  label: '',
  productId: '',
  deviceName: '',
  accessKey: '',
  apiHost: 'iot-api.heclouds.com'
});

watch(() => props.visible, (val) => {
  if (val) {
    msg.value = '';
    if (props.editDevice) {
      isEdit.value = true;
      form.label = props.editDevice.label || '';
      form.productId = props.editDevice.product_id || '';
      form.deviceName = props.editDevice.device_name || '';
      form.accessKey = props.editDevice.access_key || '';
      form.apiHost = props.editDevice.api_host || 'iot-api.heclouds.com';
    } else {
      isEdit.value = false;
      form.label = '';
      form.productId = '';
      form.deviceName = '';
      form.accessKey = '';
      form.apiHost = 'iot-api.heclouds.com';
    }
  }
});

async function save() {
  if (!form.productId || !form.deviceName || !form.accessKey) {
    msg.value = '请填写所有必填字段';
    msgType.value = 'error';
    return;
  }

  saving.value = true;
  msg.value = '';

  try {
    if (isEdit.value) {
      await updateDevice(props.editDevice.id, form);
      msg.value = '设备已更新';
    } else {
      await addDevice(form);
      msg.value = '设备已添加';
    }
    msgType.value = 'success';

    // 刷新设备列表
    await refreshDevices();

    setTimeout(() => { emit('saved'); close(); }, 800);
  } catch (e) {
    msg.value = '操作失败: ' + (e.response?.data?.msg || e.message);
    msgType.value = 'error';
  } finally {
    saving.value = false;
  }
}

async function confirmDelete() {
  if (!confirm(`确定删除设备 "${props.editDevice.label || props.editDevice.device_name}"？\n此操作将同时删除该设备的所有历史数据。`)) return;

  try {
    await deleteDevice(props.editDevice.id);
    await refreshDevices();
    emit('saved');
    close();
  } catch (e) {
    msg.value = '删除失败: ' + (e.response?.data?.msg || e.message);
    msgType.value = 'error';
  }
}

async function refreshDevices() {
  const res = await fetchDevices();
  if (res.code === 0) {
    setDevices(res.data);
    // 如果当前设备被删除，切换到第一个
    if (!res.data.find(d => d.id === deviceStore.currentDevice?.id)) {
      setCurrentDevice(res.data[0] || null);
    }
  }
}

function close() {
  emit('close');
}
</script>
