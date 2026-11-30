const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  showDisplay: () => ipcRenderer.send('show-display'),
  hideDisplay: () => ipcRenderer.send('hide-display'),
  syncTimer: (data) => ipcRenderer.send('timer-sync', data),
  onTimerSync: (callback) => ipcRenderer.on('timer-sync', (_event, value) => callback(value)),
  onDisplayStatus: (callback) => ipcRenderer.on('display-status', (_event, value) => callback(value)),
  getDisplayStatus: () => ipcRenderer.invoke('get-display-status'),
  openRepo: () => ipcRenderer.send('open-repo')
});
