const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('MYCALC_DESKTOP', {
  platform: process.platform,
  isElectron: true
});
