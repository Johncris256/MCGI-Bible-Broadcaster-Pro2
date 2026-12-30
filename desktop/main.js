'use strict';

const {
  app,
  BrowserWindow,
  dialog,
  shell
} = require('electron');

const fs = require('fs');
const path = require('path');

const APP_PORT = 3300;
const APP_HOST = '0.0.0.0';

let serverApi = null;
let mainWindow = null;
let appUrl = null;
let quitting = false;

app.setAppUserModelId('org.mcgi.biblebroadcast.pro');

function copyFileIfMissing(source, destination) {
  if (!fs.existsSync(source) || fs.existsSync(destination)) return;

  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

function copyDirectoryMissing(source, destination) {
  if (!fs.existsSync(source)) return;

  fs.mkdirSync(destination, { recursive: true });

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);

    if (entry.isDirectory()) {
      copyDirectoryMissing(from, to);
    } else if (entry.isFile() && !fs.existsSync(to)) {
      fs.copyFileSync(from, to);
    }
  }
}

function initializeAppData() {
  const appRoot = app.getAppPath();
  const dataDir = app.getPath('userData');

  fs.mkdirSync(dataDir, { recursive: true });

  // Preserve existing session data and uploaded backgrounds.
  copyFileIfMissing(
    path.join(appRoot, 'live-session-cache.json'),
    path.join(dataDir, 'live-session-cache.json')
  );

  copyDirectoryMissing(
    path.join(appRoot, 'uploads', 'backgrounds'),
    path.join(dataDir, 'uploads', 'backgrounds')
  );

  fs.mkdirSync(
    path.join(dataDir, 'uploads', 'backgrounds'),
    { recursive: true }
  );

  // Set these BEFORE requiring server.js.
  process.env.BIBLE_BROADCAST_DATA_DIR = dataDir;
  process.env.PORT = String(APP_PORT);
  process.env.HOST = APP_HOST;

  return dataDir;
}

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 650,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#111111',
    title: 'MCGI Bible Broadcaster Pro',

    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const appOrigin = new URL(appUrl).origin;

  // Preserve same-origin popup windows used by the application.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || new URL(url).origin === appOrigin) {
      return { action: 'allow' };
    }

    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    try {
      if (new URL(url).origin !== appOrigin) {
        event.preventDefault();
        shell.openExternal(url);
      }
    } catch (error) {
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(appUrl);
  mainWindow.show();
}

async function startApplication() {
  initializeAppData();

  // Load your existing server without modifying its broadcasting logic.
  const serverPath = path.join(app.getAppPath(), 'server.js');
  serverApi = require(serverPath);

  console.log('Starting MCGI Bible Broadcaster server...');

  await serverApi.startServer(APP_PORT, APP_HOST);

  const address = serverApi.server.address();

  if (!address) {
    throw new Error('The Bible Broadcaster server did not start.');
  }

  appUrl = `http://127.0.0.1:${address.port}/`;

  console.log(`Application URL: ${appUrl}`);
  console.log(`LAN server port: ${address.port}`);

  await createMainWindow();

  console.log('MCGI Bible Broadcaster Pro is ready.');
}

app.whenReady().then(startApplication).catch(async error => {
  console.error('Application startup failed:', error);

  let message = error.message;

  if (error.code === 'EADDRINUSE') {
    message =
      'Port 3300 is already in use.\n\n' +
      'Close another running Bible Broadcaster server and try again.';
  }

  dialog.showErrorBox(
    'MCGI Bible Broadcaster Pro',
    `Unable to start the application:\n\n${message}`
  );

  app.quit();
});

app.on('activate', () => {
  if (mainWindow === null && appUrl && !quitting) {
    createMainWindow().catch(console.error);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Shut down the local server when Electron exits.
app.on('before-quit', event => {
  if (quitting) return;

  event.preventDefault();
  quitting = true;

  let completed = false;

  const forceQuitTimer = setTimeout(() => {
    if (!completed) {
      console.warn('Forcing application shutdown.');
      app.exit(0);
    }
  }, 5000);

  forceQuitTimer.unref();

  Promise.resolve(
    serverApi ? serverApi.stopServer() : undefined
  )
    .catch(error => {
      console.error('Server shutdown warning:', error);
    })
    .finally(() => {
      completed = true;
      clearTimeout(forceQuitTimer);
      app.quit();
    });
});
