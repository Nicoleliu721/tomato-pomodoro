const { app, BrowserWindow, Menu, ipcMain, screen, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

const WINDOW_WIDTH = 284;
const WINDOW_HEIGHT = 454;

let mainWindow = null;
let bottomMode = false;

const settingsPath = path.join(app.getPath('userData'), 'tomato-pomodoro-settings.json');

function readSettings() {
  try {
    return JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  } catch (error) {
    return {};
  }
}

function writeSettings(patch) {
  const next = { ...readSettings(), ...patch };
  try {
    fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify(next, null, 2));
  } catch (error) {
    // Position and layer preferences are optional; keep the timer usable without them.
  }
}

function applyLayer(bottom) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (bottom) {
    try {
      // One layer below normal windows: behind app windows, still above the desktop.
      mainWindow.setAlwaysOnTop(true, 'normal', -1);
    } catch (error) {
      // Older Electron versions may reject a negative relative level.
      mainWindow.setAlwaysOnTop(false);
    }
  } else {
    mainWindow.setAlwaysOnTop(true, 'floating');
  }
}

function bringToFront() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  bottomMode = false;
  applyLayer(false);
  writeSettings({ bottomMode: false });
  mainWindow.moveTop();
  mainWindow.show();
  mainWindow.focus();
}

function showContextMenu() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const template = [
    {
      label: bottomMode ? '恢复最顶层' : '放在最底层',
      click: () => {
        bottomMode = !bottomMode;
        applyLayer(bottomMode);
        writeSettings({ bottomMode });
      }
    },
    { type: 'separator' },
    {
      label: '开始设置时间',
      click: () => mainWindow.webContents.send('open-settings')
    },
    { type: 'separator' },
    {
      label: '退出番茄',
      click: () => app.quit()
    }
  ];
  Menu.buildFromTemplate(template).popup({ window: mainWindow });
}

ipcMain.handle('get-position', () => {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow.getPosition() : [0, 0];
});

ipcMain.on('set-position', (event, x, y) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  mainWindow.setPosition(Math.round(x), Math.round(y));
});

ipcMain.on('show-context-menu', showContextMenu);

ipcMain.on('timer-finished', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  // The reminder always jumps above every window, even if the user left it at the bottom.
  mainWindow.setAlwaysOnTop(true, 'floating');
  mainWindow.moveTop();
  mainWindow.show();
});

ipcMain.on('alert-done', () => {
  applyLayer(bottomMode);
});

function createWindow() {
  const saved = readSettings();
  bottomMode = Boolean(saved.bottomMode);

  const workArea = screen.getPrimaryDisplay().workArea;
  let x = typeof saved.x === 'number' ? saved.x : workArea.x + workArea.width - WINDOW_WIDTH - 24;
  let y = typeof saved.y === 'number' ? saved.y : workArea.y + 24;
  x = Math.max(workArea.x, Math.min(x, workArea.x + workArea.width - WINDOW_WIDTH));
  y = Math.max(workArea.y, Math.min(y, workArea.y + workArea.height - WINDOW_HEIGHT));

  mainWindow = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    x,
    y,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    hasShadow: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  applyLayer(bottomMode);

  let saveTimer = null;
  mainWindow.on('move', () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const [px, py] = mainWindow.getPosition();
      writeSettings({ x: px, y: py });
    }, 250);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  const registered = globalShortcut.register('Command+1', bringToFront);
  if (!registered) {
    console.warn('Failed to register global shortcut Command+1');
  }

  app.on('activate', () => {
    if (!mainWindow) createWindow();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
