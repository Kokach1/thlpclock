const { app, BrowserWindow, ipcMain, screen, Menu, shell } = require('electron');
const path = require('path');

let controlWindow = null;
let displayWindow = null;
let displayTopInterval = null;

function enforceDisplayTopmost() {
  if (displayWindow && !displayWindow.isDestroyed() && displayWindow.isVisible()) {
    displayWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    displayWindow.moveTop();
  }
}

function createControlWindow() {
  controlWindow = new BrowserWindow({
    width: 440,
    height: 600,
    resizable: false,
    maximizable: false,
    title: 'tlpclock',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    backgroundColor: '#111111',
    show: false, // Show once ready to prevent flash
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  controlWindow.loadFile('control-panel.html');

  // Prevent default title change to keep custom name
  controlWindow.on('page-title-updated', (e) => {
    e.preventDefault();
  });

  controlWindow.once('ready-to-show', () => {
    controlWindow.show();
  });

  // If control window is closed, close the entire application
  controlWindow.on('closed', () => {
    if (displayWindow && !displayWindow.isDestroyed()) {
      displayWindow.close();
    }
    app.quit();
  });
}

function showDisplayWindow() {
  if (displayWindow && !displayWindow.isDestroyed()) {
    displayWindow.showInactive();
    enforceDisplayTopmost();
    return;
  }

  // Detect monitors
  const displays = screen.getAllDisplays();
  // Find external display (display that is not at (0,0))
  const externalDisplay = displays.find((display) => {
    return display.bounds.x !== 0 || display.bounds.y !== 0;
  });

  const windowOpts = {
    fullscreen: true,
    frame: false,
    transparent: true,
    focusable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    title: 'Display - tlpclock',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  };

  if (externalDisplay) {
    // Open fullscreen on external display
    windowOpts.x = externalDisplay.bounds.x;
    windowOpts.y = externalDisplay.bounds.y;
  }

  displayWindow = new BrowserWindow(windowOpts);
  displayWindow.setIgnoreMouseEvents(true);
  displayWindow.loadFile('display.html');

  // Let displayWindow stay always on top, even over other topmost/fullscreen apps
  displayWindow.setAlwaysOnTop(true, 'screen-saver', 1);

  displayWindow.once('ready-to-show', () => {
    if (displayWindow && !displayWindow.isDestroyed()) {
      displayWindow.showInactive();
      enforceDisplayTopmost();
    }
  });

  if (displayTopInterval) {
    clearInterval(displayTopInterval);
  }
  displayTopInterval = setInterval(enforceDisplayTopmost, 500);

  displayWindow.on('closed', () => {
    if (displayTopInterval) {
      clearInterval(displayTopInterval);
      displayTopInterval = null;
    }
    displayWindow = null;
    // Tell control panel that display window is closed
    if (controlWindow && !controlWindow.isDestroyed()) {
      controlWindow.webContents.send('display-status', { visible: false });
    }
  });

  if (controlWindow && !controlWindow.isDestroyed()) {
    controlWindow.webContents.send('display-status', { visible: true });
  }
}

function hideDisplayWindow() {
  if (displayTopInterval) {
    clearInterval(displayTopInterval);
    displayTopInterval = null;
  }
  if (displayWindow && !displayWindow.isDestroyed()) {
    displayWindow.close();
    displayWindow = null;
  }
  if (controlWindow && !controlWindow.isDestroyed()) {
    controlWindow.webContents.send('display-status', { visible: false });
  }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createControlWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createControlWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC handlers
ipcMain.on('show-display', () => {
  showDisplayWindow();
});

ipcMain.on('hide-display', () => {
  hideDisplayWindow();
});

ipcMain.on('timer-sync', (event, data) => {
  if (displayWindow && !displayWindow.isDestroyed()) {
    displayWindow.webContents.send('timer-sync', data);
  }
});

ipcMain.handle('get-display-status', () => {
  return displayWindow !== null && !displayWindow.isDestroyed();
});

ipcMain.on('open-repo', () => {
  shell.openExternal('https://github.com/Kokach1/thlpclock');
});
