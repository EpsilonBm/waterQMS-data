/**
 * MySQL 数据库 — 连接池 + 持久化
 */
const mysql = require('mysql2/promise');

let pool = null;

/**
 * 初始化连接池 + 建表
 */
async function init(config) {
  const { host, port, user, password, database } = config.mysql;

  pool = mysql.createPool({ host, port, user, password, database, waitForConnections: true });

  const conn = await pool.getConnection();
  try {
    await conn.execute(`CREATE TABLE IF NOT EXISTS device_data (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      device_name VARCHAR(64) NOT NULL DEFAULT '',
      property_key VARCHAR(64) NOT NULL,
      property_value VARCHAR(255) NOT NULL,
      data_time BIGINT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_device_time (device_name, data_time),
      INDEX idx_property_time (property_key, data_time)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    console.log('[DB] 数据库就绪');
  } finally {
    conn.release();
  }
}

/**
 * 写入一条属性记录
 */
async function insertProperty(deviceName, key, value, time) {
  if (!pool) throw new Error('DB not initialized');
  await pool.execute(
    'INSERT INTO device_data (device_name, property_key, property_value, data_time) VALUES (?, ?, ?, ?)',
    [deviceName, key, String(value), time]
  );
}

/**
 * 获取所有属性最新值 (每个 property_key 最近一条)
 */
async function getLatest(deviceName) {
  if (!pool) throw new Error('DB not initialized');
  const [rows] = await pool.execute(
    `SELECT t1.property_key, t1.property_value, t1.data_time
     FROM device_data t1
     INNER JOIN (
       SELECT property_key, MAX(data_time) AS max_time
       FROM device_data WHERE device_name = ?
       GROUP BY property_key
     ) t2 ON t1.property_key = t2.property_key AND t1.data_time = t2.max_time
     WHERE t1.device_name = ?`,
    [deviceName, deviceName]
  );
  const result = {};
  rows.forEach(r => {
    result[r.property_key] = { value: r.property_value, time: r.data_time };
  });
  return result;
}

/**
 * 查询单个属性历史数据
 */
async function getHistory(deviceName, property, startTime, endTime, limit = 500) {
  if (!pool) throw new Error('DB not initialized');
  let sql = 'SELECT property_value AS value, data_time AS time FROM device_data WHERE device_name = ? AND property_key = ?';
  const params = [deviceName, property];

  if (startTime) { sql += ' AND data_time >= ?'; params.push(startTime); }
  if (endTime)   { sql += ' AND data_time <= ?'; params.push(endTime); }
  sql += ' ORDER BY data_time ASC LIMIT ?';
  params.push(limit);

  const [rows] = await pool.execute(sql, params);
  return rows.map(r => ({ value: parseFloat(r.value) || r.value, time: r.time }));
}

/**
 * 获取最后数据时间 (用于判断设备在线状态)
 */
async function getLastDataTime(deviceName) {
  if (!pool) throw new Error('DB not initialized');
  const [rows] = await pool.execute(
    'SELECT MAX(data_time) AS last_time FROM device_data WHERE device_name = ?',
    [deviceName]
  );
  return rows[0]?.last_time || 0;
}

module.exports = { init, insertProperty, getLatest, getHistory, getLastDataTime };
