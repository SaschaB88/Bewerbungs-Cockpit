"use strict";

// Main process for Electron: verbindet die Module beim Start.

const { app, BrowserWindow, ipcMain, Notification, session } = require("electron");
const { setupProfile } = require("./profile");
const { isQuitting, markQuitting, quitApp } = require("./lifecycle");
const mainWin = require("./window");
const { openAppDatabase, notifyDatabaseRecovery } = require("./database");
const { createTheme } = require("./theme");
const { createTray } = require("./tray");
const { loadDeviceSettings, saveWindowState, applyLoginItem, refreshLoginItem } = require("./autostart");
const { createReminderNotifier, createBackupNotifier } = require("./notifications");
const { currentReminders } = require("../src/currentReminders");
const { runAutoBackupIfDue, startSchedules } = require("./scheduler");
const { startUpdates } = require("./updates");
const { installAppMenu } = require("./menu");
const { blockDictionaryDownloads, installContextMenu } = require("./contextMenu");
const { guardNavigation } = require("./navigation");
const { denyPermissions } = require("./permissions");
const { registerIpcHandlers } = require("./ipc");
const { createSenderCheck } = require("./ipc/handle");
const { getStats } = require("../src/domain");
const deviceSettings = require("../src/deviceSettings");
const { APP_ID } = require("../src/appId");
const { CHANNELS } = require("./channels");

const { isDev } = setupProfile();

// { db, documentsDir } nach dem Start.
let data = null;
let updateManager = null;
const getDb = () => (data ? data.db : null);
const theme = createTheme(getDb);
const tray = createTray({ show: mainWin.showMainWindow, quit: quitApp, getWindow: mainWin.getMainWindow, loadDeviceSettings });
const installMenu = () => installAppMenu({ isDev, theme: theme.preference(), quit: quitApp });

// Single-Instance-Lock (Review B1-1): Zwei Instanzen würden je ihren eigenen
// Stand im Speicher halten und sich gegenseitig überschreiben. Der Lock gilt
// pro userData-Ordner, daher erst nach setupProfile anfordern (so können
// Dev-, Test- und installierte App weiterhin parallel laufen).
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) app.quit();
else app.on("second-instance", () => mainWin.showMainWindow());

function createWindow({ hidden = false } = {}) {
  const win = mainWin.createWindow({
    hidden,
    backgroundColor: theme.windowBackground(),
    hideOnClose: () => deviceSettings.shouldHideOnClose(loadDeviceSettings(), isQuitting()),
    onHide: tray.ensure,
    onSessionEnd: markQuitting,
    fallbackStats: () => (getDb() ? getStats(getDb()) : null),
    windowState: { load: () => loadDeviceSettings().window, save: saveWindowState },
  });
  installContextMenu(win);
  return win;
}

function registerIpc(backupNotifier) {
  registerIpcHandlers({
    ipcMain,
    // Nur die eigene, gebaute Oberfläche darf den Main-Prozess aufrufen.
    isTrustedSender: createSenderCheck(mainWin.DIST_INDEX),
    getDb,
    getDocumentsDir: () => (data ? data.documentsDir : null),
    currentReminders: () => currentReminders(getDb()),
    // Fensterhintergrund, nativeTheme und Menühäkchen nachziehen (B2-5).
    onThemeChanged: () => {
      const color = theme.windowBackground();
      for (const w of BrowserWindow.getAllWindows()) w.setBackgroundColor(color);
      installMenu();
    },
    onAutoBackupFolderChosen: backupNotifier.resetError,
    loadDeviceSettings,
    applyLoginItem,
    ensureTray: tray.ensure,
    removeTrayIfUnneeded: tray.removeIfUnneeded,
    getUpdateManager: () => updateManager,
  });
}

// Start im Hintergrund (Autostart mit --hidden): Fenster bleibt versteckt, das
// Tray-Symbol ist der Weg zurück.
function openMainWindow() {
  const settings = loadDeviceSettings();
  const hidden = deviceSettings.startedHidden(process.argv, settings);
  refreshLoginItem(settings);
  if (deviceSettings.needsTray(settings, hidden)) tray.ensure();

  const win = createWindow({ hidden });
  mainWin.setMainWindow(win);
  win.on("closed", () => {
    if (mainWin.getMainWindow() === win) mainWin.setMainWindow(null);
  });
  // Meldet der Oberfläche, wenn das Fenster sichtbar wird (Willkommens-Dialog nach Start im Hintergrund).
  win.on("show", () => mainWin.sendToWindow(win, CHANNELS.windowShown));
  notifyDatabaseRecovery(win, getDb());
  return win;
}

function startBackgroundTasks(win, backupNotifier) {
  updateManager = startUpdates(win, {
    isEnabled: () => loadDeviceSettings().autoUpdate,
    // Beim Neustart zum Installieren darf "Schließen minimiert in den Tray" nicht greifen.
    beforeInstall: markQuitting,
    onState: state => mainWin.sendToWindow(win, CHANNELS.updateState, state),
  });
  // Klick auf eine Benachrichtigung holt das Fenster nach vorn.
  const focus = () => mainWin.raiseWindow(win);
  const notifyReminders = createReminderNotifier({ Notification, getDb, currentReminders: () => currentReminders(getDb()) });
  startSchedules(win, {
    remind: () => notifyReminders(focus),
    backup: () => data && runAutoBackupIfDue(data, result => backupNotifier.report(result, focus)),
  });
}

guardNavigation();

app.whenReady().then(() => {
  // Zweite Instanz: nichts initialisieren, die App beendet sich bereits.
  if (!gotSingleInstanceLock) return;
  data = openAppDatabase({ isDev });
  if (!data) return;

  denyPermissions(session.defaultSession);
  blockDictionaryDownloads(session.defaultSession);
  const backupNotifier = createBackupNotifier({ Notification });
  registerIpc(backupNotifier);
  // Windows zeigt Benachrichtigungen nur mit gesetzter AppUserModelId an.
  if (process.platform === "win32") app.setAppUserModelId(isDev ? process.execPath : APP_ID);
  installMenu();
  startBackgroundTasks(openMainWindow(), backupNotifier);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWin.setMainWindow(createWindow());
    else mainWin.showMainWindow();
  });
});

app.on("before-quit", markQuitting);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
