const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tomatoApi', {
  showContextMenu: () => ipcRenderer.send('show-context-menu'),
  getPosition: () => ipcRenderer.invoke('get-position'),
  setPosition: (x, y) => ipcRenderer.send('set-position', x, y),
  timerFinished: () => ipcRenderer.send('timer-finished'),
  alertDone: () => ipcRenderer.send('alert-done'),
  onOpenSettings: (callback) => ipcRenderer.on('open-settings', callback)
});
