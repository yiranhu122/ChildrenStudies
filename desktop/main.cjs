const { app, BrowserWindow, dialog, session } = require('electron');
const path = require('node:path');

app.whenReady().then(async () => {
  const profile = session.defaultSession;
  profile.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  profile.webRequest.onBeforeRequest({urls:['http://*/*', 'https://*/*']},
    (_details, callback) => callback({cancel:true}));
  const window = new BrowserWindow({
    width: 1230, height: 850, minWidth: 600, minHeight: 480,
    backgroundColor: '#f6f6ef',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  window.removeMenu();
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  await window.loadFile(path.join(__dirname, 'Study.html'));
}).catch(error => {
  dialog.showErrorBox('Field Notes could not open', error.message);
  app.quit();
});

app.on('window-all-closed', () => app.quit());
