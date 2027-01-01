// the only things the map can ask the app for
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('deskUpdate', {
  platform: process.platform,
  check: () => ipcRenderer.invoke('update:check'),
  install: () => ipcRenderer.invoke('update:install'),
  started: () => ipcRenderer.invoke('update:started'),
  onProgress: fn => { ipcRenderer.on('update:progress', (_e, p) => fn(p)) }
})
