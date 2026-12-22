const path = require('path');
const { app, BrowserWindow, Menu } = require('electron');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 460,
    height: 790,
    minWidth: 380,
    minHeight: 680,
    title: 'MYCALC 680X EDU',
    backgroundColor: '#eef2f6',
    icon: path.join(__dirname, '..', 'www', 'icons', 'icon-512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'www', 'index.html'));

  const menu = Menu.buildFromTemplate([
    {
      label: 'MYCALC',
      submenu: [
        {
          label: 'Ghim luôn nổi trên màn hình (Always on Top)',
          type: 'checkbox',
          checked: false,
          click: (item) => mainWindow && mainWindow.setAlwaysOnTop(item.checked)
        },
        { type: 'separator' },
        { role: 'reload', label: 'Tải lại' },
        { role: 'togglefullscreen', label: 'Toàn màn hình' },
        { type: 'separator' },
        { role: 'quit', label: 'Thoát MYCALC' }
      ]
    }
  ]);
  Menu.setApplicationMenu(menu);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
