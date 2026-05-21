/**
 * Electron 主进程
 * 职责：创建 BrowserWindow → 启动 Express 后端 → 加载前端
 *
 * Dev 模式：加载 http://localhost:5173（Vite dev server）
 * Prod 模式：加载 file://dist/index.html
 */
const { app, BrowserWindow } = require('electron');
const path = require('path');
const { createApp } = require('../src/data-layer/index');

// 判断是否为开发模式
const isDev = !app.isPackaged;

let mainWindow = null;
let server = null;
let apiPort = 0;

async function createWindow() {
  // 1. 启动 Express 后端（嵌入 Electron 主进程）
  const userDataPath = app.getPath('userData');
  const sqlitePath = path.join(userDataPath, 'data', 'water_quality.db');

  console.log('[Electron] userData:', userDataPath);
  console.log('[Electron] sqlitePath:', sqlitePath);

  try {
    const result = await createApp({
      port: 0,            // 随机端口，避免冲突
      sqlitePath: sqlitePath
    });
    server = result.server;
    apiPort = result.port;
    console.log(`[Electron] Express 已启动，端口: ${apiPort}`);
  } catch (err) {
    console.error('[Electron] Express 启动失败:', err);
    app.quit();
    return;
  }

  // 2. 创建浏览器窗口
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: '水质检测站监控',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // 移除默认菜单栏（可选，按需保留）
  // mainWindow.setMenuBarVisibility(false);

  // 3. 加载前端
  if (isDev) {
    // 开发模式：连接 Vite dev server
    const viteUrl = `http://localhost:5173?apiPort=${apiPort}`;
    console.log('[Electron] Dev 模式，加载:', viteUrl);
    mainWindow.loadURL(viteUrl);
    mainWindow.webContents.openDevTools();
  } else {
    // 生产模式：加载打包后的 dist
    const distPath = path.join(__dirname, '..', 'src', 'web', 'dist', 'index.html');
    const loadUrl = `file://${distPath}?apiPort=${apiPort}`;
    console.log('[Electron] Prod 模式，加载:', loadUrl);
    mainWindow.loadURL(loadUrl);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (server) {
    server.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('before-quit', () => {
  if (server) {
    server.close();
  }
});
