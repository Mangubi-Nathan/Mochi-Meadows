const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mm2Desktop', {
  isDesktop: true,
  platform: process.platform,
  arch: process.arch,
  toggleFullscreen: () => ipcRenderer.invoke('mm2:toggle-fullscreen'),
  isFullscreen: () => ipcRenderer.invoke('mm2:is-fullscreen'),
});
