const { app, BrowserWindow, protocol, net, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([{ scheme: 'yoru-music', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true } }]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const musicDir = () => { const d = path.join(app.getAppPath(), 'music'); fs.mkdirSync(d, { recursive: true }); return d; };

ipcMain.handle('music:list', () => {
  const d = musicDir();
  return fs.readdirSync(d).filter((f) => /\.(mp3|ogg|wav|flac|m4a)$/i.test(f)).sort()
    .map((f) => ({ name: f.replace(/\.[^.]+$/, ''), url: 'yoru-music://local/' + encodeURIComponent(f) }));
});
ipcMain.handle('music:dir', () => musicDir());

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 720, backgroundColor: '#0d0b14', autoHideMenuBar: true, title: 'Yoru Café',
    webPreferences: { contextIsolation: true, preload: path.join(__dirname, 'preload.cjs') }
  });
  if (process.env.VITE_DEV_SERVER_URL) win.loadURL(process.env.VITE_DEV_SERVER_URL);
  else win.loadFile(path.join(__dirname, '../dist/index.html'));
}

app.whenReady().then(() => {
  protocol.handle('yoru-music', (req) => {
    const f = path.basename(decodeURIComponent(new URL(req.url).pathname.slice(1)));
    return net.fetch(pathToFileURL(path.join(musicDir(), f)).toString(), { headers: req.headers });
  });
  createWindow();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
