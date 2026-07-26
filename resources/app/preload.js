const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
  readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
  openFile: (filePath) => ipcRenderer.invoke('open-file', filePath),
  renderMarkdown: (md) => ipcRenderer.invoke('render-markdown', md),
  saveFile: (filePath, content) => ipcRenderer.invoke('save-file', { filePath, content }),
  onTriggerOpen: (callback) => {
    const listener = () => callback();
    ipcRenderer.removeListener('trigger-open-file', listener);
    ipcRenderer.on('trigger-open-file', listener);
  },
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  onMaximizedChanged: (callback) => {
    const listener = (_event, isMaximized) => callback(isMaximized);
    ipcRenderer.removeListener('window-maximized-changed', listener);
    ipcRenderer.on('window-maximized-changed', listener);
  },
  closeWindow: () => ipcRenderer.send('window-close'),
});
