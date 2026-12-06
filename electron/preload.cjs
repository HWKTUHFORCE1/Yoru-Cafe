const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('yoru', {
  listMusic: () => ipcRenderer.invoke('music:list'),
  musicDir: () => ipcRenderer.invoke('music:dir')
});
