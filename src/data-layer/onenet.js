/**
 * OneNET API 封装 — 鉴权签名 + 设备属性查询
 */
const crypto = require('crypto');
const https = require('https');

/**
 * 生成 OneNET API 鉴权头
 */
function generateAuth(method, res, accessKey, etSeconds) {
  const version = '2022-05-01';
  const et = Math.ceil((Date.now() + etSeconds * 1000) / 1000);
  const base64Key = Buffer.from(accessKey, 'base64');
  const raw = et + '\n' + method + '\n' + res + '\n' + version;
  const sign = encodeURIComponent(
    crypto.createHmac(method, base64Key).update(raw).digest('base64')
  );
  const encodeRes = encodeURIComponent(res);
  return `version=${version}&res=${encodeRes}&et=${et}&method=${method}&sign=${sign}`;
}

/**
 * 通用 GET 请求
 */
function httpGet(hostname, path, headers) {
  return new Promise((resolve, reject) => {
    const req = https.request({ hostname, path, method: 'GET', headers }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { reject(new Error('JSON parse error: ' + data.substring(0, 200))); }
      });
    });
    req.on('error', reject);
    req.setTimeout(10000, () => { req.destroy(); reject(new Error('Request timeout')); });
    req.end();
  });
}

/**
 * 查询设备最新属性值
 */
async function queryDeviceProperties(config) {
  const { productId, deviceName, accessKey, apiHost } = config.onenet;
  const path = `/thingmodel/query-device-property?product_id=${productId}&device_name=${deviceName}`;
  const auth = generateAuth('sha1', `products/${productId}`, accessKey, 3600);

  const result = await httpGet(apiHost, path, { authorization: auth });

  if (result.code !== 0) {
    throw new Error(`OneNET API error: code=${result.code} msg=${result.msg}`);
  }

  // 转换 API 返回格式: [{identifier, value, time}] → {key: {value, time}}
  const properties = {};
  if (result.data && Array.isArray(result.data)) {
    result.data.forEach(item => {
      let val = item.value;
      // 类型转换
      if (item.data_type === 'int32') val = parseInt(val, 10);
      else if (item.data_type === 'float' || item.data_type === 'double') val = parseFloat(val);
      else if (item.data_type === 'enum') val = parseInt(val, 10);

      properties[item.identifier] = {
        value: val,
        time: parseInt(item.time, 10)
      };
    });
  }
  return properties;
}

module.exports = { queryDeviceProperties };
