"use strict";

// Hauptfenster.

const { BrowserWindow, screen } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { dashboardData, renderDashboard, PRODUCT_NAME } = require("../src/dashboard");
const { channelsArgument } = require("./channels");
const { windowGeometry, trackWindowState } = require("../src/windowState");

// Die gebaute Oberfläche (npm run build:renderer).
const DIST_INDEX = path.resolve(__dirname, "../dist/index.html");
const WINDOW_ICON = path.join(__dirname, "icons", "icon.png");

let mainWindow = null;

const getMainWindow = () => mainWindow;

function setMainWindow(win) {
  mainWindow = win;
}

// Holt ein Fenster nach vorn.
function raiseWindow(win) {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

const showMainWindow = () => raiseWindow(mainWindow);

// Nachricht an die Oberfläche, sofern das Fenster noch da ist.
function sendToWindow(win, channel, ...args) {
  if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send(channel, ...args);
}

// Gebaute Oberfläche laden, sonst die Ersatzseite.
function loadContent(win, fallbackStats) {
  try {
    fs.accessSync(DIST_INDEX);
    win.loadFile(DIST_INDEX);
  } catch {
    let stats = null;
    try {
      stats = fallbackStats();
    } catch {}
    const html = renderDashboard(dashboardData(stats));
    win.loadURL("data:text/html;charset=UTF-8," + encodeURIComponent(html));
  }
}

// Arbeitsflächen (ohne Taskleiste) aller Bildschirme, der Hauptbildschirm zuerst.
function workAreas() {
  const primary = screen.getPrimaryDisplay();
  return [primary, ...screen.getAllDisplays().filter(d => d.id !== primary.id)].map(d => d.workArea);
}

// hideOnClose() entscheidet, ob das Schließen nur versteckt; onHide läuft davor.
function createWindow({ hidden = false, backgroundColor, hideOnClose, onHide, onSessionEnd, fallbackStats, windowState }) {
  const saved = windowState.load();
  const win = new BrowserWindow({
    ...windowGeometry(saved, workAreas()),
    show: !hidden,
    backgroundColor,
    icon: WINDOW_ICON,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, "../preload/index.js"),
      additionalArguments: [channelsArgument()],
    },
    title: PRODUCT_NAME,
  });

  // Tastaturfokus zentral: Bekommt das Fenster den Fokus zurück (nach einem
  // Datei- oder Speichern-Dialog, einer Benachrichtigung oder Alt+Tab), geht
  // er auch an die Seite. Unter Windows bleibt er sonst manchmal beim
  // Fenster hängen, und Eingabefelder nehmen keine Tasten mehr an (Electron-
  // Bug, früher ausgelöst durch window.confirm). Ersetzt die alten
  // Workarounds pro Button im Renderer.
  win.on("focus", () => {
    if (!win.webContents.isDevToolsFocused()) win.webContents.focus();
  });

  // "Schließen minimiert in den Tray" (F10): Das Fenster wird nur versteckt,
  // die App läuft weiter. Echtes Beenden geht über das Tray-Menü oder Strg+Q.
  win.on("close", event => {
    if (!hideOnClose()) return;
    event.preventDefault();
    onHide();
    win.hide();
  });
  win.on("query-session-end", onSessionEnd);

  trackWindowState(win, { saved, hidden, save: windowState.save });

  loadContent(win, fallbackStats);
  return win;
}

// Dialoge hängen am Hauptfenster, solange es da ist.
const dialogParent = () => (mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined);

module.exports = { DIST_INDEX, createWindow, getMainWindow, setMainWindow, raiseWindow, showMainWindow, sendToWindow, dialogParent };
