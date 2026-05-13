/**
 * SQLite 数据库 — 建表 + 持久化
 * 数据库文件: data/water_quality.db（自动创建，无需安装 MySQL）
 */
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

let db = null;

/**
 * 初始化数据库文件 + 建表
 */
function init(config) {
  const dbPath = config.sqlite.path;
  const dir = path.dirname(dbPath);

  // 确保目录存在
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');          // 写入性能
  db.pragma('busy_timeout = 5000');         // 5s 超时

  db.exec(`
    CREATE TABLE IF NOT EXISTS device_data (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_name TEXT NOT NULL DEFAULT '',
      property_key TEXT NOT NULL,
      property_value TEXT NOT NULL,
      data_time INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_device_time ON device_data(device_name, data_time);
    CREATE INDEX IF NOT EXISTS idx_property_time ON device_data(property_key, data_time);
  `);

  console.log('[DB] SQLite 就绪:', dbPath);
}

/**
 * 写入一条属性记录（值变化时才写入）
 */
function insertProperty(deviceName, key, value, time) {
  const stmt = db.prepare(
    'INSERT INTO device_data (device_name, property_key, property_value, data_time) VALUES (?, ?, ?, ?)'
  );
  stmt.run(deviceName, key, String(value), time);
}

/**
 * 获取所有属性最新值
 */
function getLatest(deviceName) {
  const stmt = db.prepare(`
    SELECT t1.property_key, t1.property_value, t1.data_time
    FROM device_data t1
    INNER JOIN (
      SELECT property_key, MAX(data_time) AS max_time
      FROM device_data WHERE device_name = ?
      GROUP BY property_key
    ) t2 ON t1.property_key = t2.property_key AND t1.data_time = t2.max_time
    WHERE t1.device_name = ?
  `);
  const rows = stmt.all(deviceName, deviceName);
  const result = {};
  rows.forEach(r => {
    result[r.property_key] = { value: r.property_value, time: r.data_time };
  });
  return result;
}

/**
 * 查询单个属性历史数据
 */
function getHistory(deviceName, property, startTime, endTime, limit = 500) {
  let sql = 'SELECT property_value AS value, data_time AS time FROM device_data WHERE device_name = ? AND property_key = ?';
  const params = [deviceName, property];

  if (startTime) { sql += ' AND data_time >= ?'; params.push(startTime); }
  if (endTime)   { sql += ' AND data_time <= ?'; params.push(endTime); }
  sql += ' ORDER BY data_time ASC LIMIT ?';
  params.push(limit);

  return db.prepare(sql).all(...params).map(r => ({
    value: parseFloat(r.value) || r.value,
    time: r.time
  }));
}

/**
 * 获取最后数据时间（判断设备在线）
 */
function getLastDataTime(deviceName) {
  const row = db.prepare(
    'SELECT MAX(data_time) AS last_time FROM device_data WHERE device_name = ?'
  ).get(deviceName);
  return row?.last_time || 0;
}

module.exports = { init, insertProperty, getLatest, getHistory, getLastDataTime };
