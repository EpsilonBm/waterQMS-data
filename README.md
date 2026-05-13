# 水质检测站

基于银尔达 M100M-B2 DTU + 中国移动 OneNET 物联网平台的水质远程监测系统。

## 系统架构

```
MCU/传感器 ──UART(TTL)──► M100M-B2 DTU ──MQTT/4G──► 移动OneNET平台 ──REST API──► Node.js ──► Vue Web仪表盘
```

## 当前进度

- [x] 设备配置（DTU 网络通道参数）
- [x] 物模型配置（属性：PH、TDS、温度、浊度、浊度状况）
- [x] DTU 任务脚本（MQTT ↔ 串口双向桥接）
- [x] OneNET REST API 数据获取验证
- [x] Node.js 数据层（轮询 + MySQL 存储 + REST API）
- [x] Vue + ECharts Web 仪表盘

## 物模型属性

| 标识符 | 名称 | 类型 | 范围 | 单位 |
|--------|------|------|------|------|
| PH | pH值 | float | 0 ~ 14 | - |
| TDS | 总溶解固体量 | int32 | 0 ~ 5000 | ppm |
| Temperature | 温度 | float | -6 ~ 130 | °C |
| Turbidity | 浊度 | float | 0 ~ 400 | NTU |
| Turbidity_state | 浊度状况 | enum | 1~4 | EXCELLENT/GOOD/MODERATE/POOR |

---

## MCU 接入指南（重要）

### 硬件连接

MCU 通过 TTL 串口与 M100M-B2 DTU 连接：

```
MCU 端          M100M-B2 端
─────────────────────────────
TXD  ─────────►  RXD     (串口接收)
RXD  ◄─────────  TXD     (串口发送)
GND  ──────────  GND     (共地)
3.3V/5V ───────  VIN     (供电 5~12V，功率 ≥10W)
```

> **注意**：DTU 串口兼容 3.3V 和 5V 电平。强烈建议 MCU 控制 DTU 的 RST 引脚（兼容 3.3~5V），便于异常恢复。

### 串口参数

| 参数 | 值 |
|------|-----|
| 波特率 | 115200（默认，可在 DTU 配置平台修改） |
| 数据位 | 8 |
| 停止位 | 1 |
| 校验位 | 无 |
| 电平 | 3.3V / 5V 兼容 |

### 串口通信协议

**概述**：纯文本 ASCII 格式，`KEY=VALUE` 键值对，逗号分隔。无需刻意添加 `\r\n` 结尾（脚本自动裁剪空白字符）。MCU 只需实现以下 3 种消息：

---

#### 格式 1：主动上报属性值（MCU → DTU）

**发送格式**（每次上报一行）：
```
PH=7.2,TDS=350,Temperature=25.5,Turbidity=1.2,Turbidity_state=1
```

**规则**：
- 每个属性 `KEY=VALUE`，逗号分隔
- 支持部分上报（不需要每次上报全部 5 个属性）
- 上报后 DTU 自动组装 OneJSON 发布到 OneNET 平台
- Turbidity_state 取值：1=EXCELLENT, 2=GOOD, 3=MODERATE, 4=POOR

**MCU 伪代码**：
```c
// 每10秒上报一次
void report_properties() {
    float ph = read_ph_sensor();
    int tds = read_tds_sensor();
    float temp = read_temperature();
    float turb = read_turbidity();
    int turb_state = calc_turbidity_state(turb);

    printf("PH=%.2f,TDS=%d,Temperature=%.1f,Turbidity=%.1f,Turbidity_state=%d",
           ph, tds, temp, turb, turb_state);
}
```

---

#### 格式 2：接收属性设置（DTU → MCU）

**接收格式**（DTU 发来，需 MCU 解析并执行）：
```
SET:PH=7.2
SET:Temperature=25.0,PH=8.0
```

**规则**：
- 以 `SET:` 为前缀
- 后续为 `KEY=VALUE` 键值对，逗号分隔
- 可能同时包含多个属性设置

**MCU 伪代码**：
```c
void parse_dtu_command(char* data) {
    if (strncmp(data, "SET:", 4) == 0) {
        char* ptr = data + 4;           // 跳过 "SET:"
        char* pair = strtok(ptr, ",");
        while (pair) {
            char key[32];
            float value;
            sscanf(pair, "%[^=]=%f", key, &value);
            apply_setting(key, value);  // 执行设备设置
            pair = strtok(NULL, ",");
        }
    }
}
```

---

#### 格式 3：接收属性查询通知（DTU → MCU）

**接收格式**（平台查询时 DTU 转发通知）：
```
GET:PH,Temperature
```

**规则**：
- 以 `GET:` 为前缀
- 后续为属性标识符列表，逗号分隔
- DTU 已从内部缓存直接回复平台，**MCU 无需回复此消息**
- 可选：收到后上报一次当前值确保数据同步

**MCU 伪代码**：
```c
if (strncmp(data, "GET:", 4) == 0) {
    // DTU 已从缓存回复平台，此处仅作通知
    // 可选：主动上报一次确保数据一致
    // report_properties();
}
```

---

### DTU 任务脚本部署

脚本文件: `function/task.lua`（在项目根目录 `function/` 下，不在仓库内）

**部署步骤**：
1. 登录银尔达 DTU 配置平台
2. 找到设备 → 任务设置 → 粘贴脚本内容
3. 保存参数，断电重启设备

**调试日志**：
- 脚本运行时会在串口输出 `[LOG]` 前缀的调试信息
- 调试完成后将脚本顶部 `debugToUart = true` 改为 `false` 即可关闭串口日志

---

## 数据层启动（Node.js + MySQL）

### 1. 环境准备

```bash
# 安装 MySQL，创建数据库
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS water_quality DEFAULT CHARSET utf8mb4;"

# 安装依赖
cd src/data-layer
npm install
```

### 2. 配置密钥

```bash
# 复制配置模板 → 填入真实值
cp config.example.js config.local.js
```

编辑 `config.local.js`，填入 OneNET 的 productId、deviceName、accessKey，以及 MySQL 连接信息。

> `config.local.js` 已在 `.gitignore` 中，不会被提交到仓库。

### 3. 启动

```bash
npm start        # 生产启动
npm run dev      # 开发模式（文件变更自动重启）
```

服务默认监听 `http://localhost:3000`，提供以下 API：

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/latest | 所有属性最新值 |
| GET | /api/latest/:property | 单个属性最新值 |
| GET | /api/history/:property?start=&end= | 历史数据 |
| GET | /api/status | 设备在线状态 |

---

## 应用层启动（Vue + ECharts）

### 1. 安装依赖

```bash
cd src/web
npm install
```

### 2. 启动

```bash
npm run dev      # 开发服务器 (http://localhost:5173)
npm run build    # 生产构建 (输出到 dist/)
```

Vite 已配置代理：`/api` → `http://localhost:3000`。若数据层部署在其他地址，可在页面底部的**配置面板**中修改 API 地址。

### 3. 页面组成

| 组件 | 说明 |
|------|------|
| DeviceStatus | 设备在线状态 + 最后数据时间 |
| Dashboard | 5属性实时卡片，3秒自动刷新 |
| HistoryChart | ECharts 历史折线图（1h/6h/24h/7d） |
| ConfigPanel | API 地址配置入口（localStorage 持久化） |

---

## 密钥安全

- `docs/` 目录（含 key.txt、model JSON）→ `.gitignore` 排除
- `function/` 目录（含 task.lua）→ `.gitignore` 排除
- `config.local.js`（真实密钥）→ `.gitignore` 排除
- `config.example.js`（模板）→ 提交到仓库

## 文件结构

```
水质检测站/
├── README.md
├── .gitignore
├── docs/                        # 文档 + 密钥（gitignore）
│   ├── 开发说明.md
│   ├── M100M-B2.md
│   ├── key.txt                  # 设备密钥（敏感）
│   ├── model-6QNAK9n6Eh.json
│   └── ...
├── function/                    # DTU 脚本（gitignore）
│   └── task.lua
└── src/
    ├── data-layer/              # Node.js 数据层
    │   ├── package.json
    │   ├── config.example.js    # 配置模板
    │   ├── config.local.js      # 本地密钥（gitignore）
    │   ├── index.js             # 主入口
    │   ├── onenet.js            # OneNET API 封装
    │   ├── database.js          # MySQL 操作
    │   └── routes.js            # REST API 路由
    └── web/                     # Vue 前端
        ├── package.json
        ├── vite.config.js
        ├── index.html
        └── src/
            ├── App.vue
            ├── main.js
            ├── style.css
            ├── utils/api.js
            └── components/
                ├── Dashboard.vue
                ├── HistoryChart.vue
                ├── DeviceStatus.vue
                └── ConfigPanel.vue
```
