"use strict";

// Deutsches Menü (B2-4) mit seinen Aktionen.

const { app, dialog, shell, Menu } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { PRODUCT_NAME } = require("../src/dashboard");
const { buildMenuTemplate } = require("../src/appMenu");
const { issueUrl } = require("../src/feedback.mjs");
const { licensesFilePath } = require("../src/licenseFiles");
const { getMainWindow, showMainWindow, sendToWindow, dialogParent } = require("./window");
const { CHANNELS } = require("./channels");

// Öffnet die Datei mit den Lizenzen der enthaltenen Open-Source-Pakete.
async function openLicenses() {
  const file = licensesFilePath({ isPackaged: app.isPackaged, execPath: process.execPath, appRoot: path.join(__dirname, "..") });
  const error = fs.existsSync(file) ? await shell.openPath(file) : "Datei nicht gefunden";
  if (!error) return;
  console.error("Lizenzdatei konnte nicht geöffnet werden:", error);
  dialog
    .showMessageBox(dialogParent(), {
      type: "warning",
      title: "Lizenzen",
      message: "Die Lizenzdatei wurde nicht gefunden.",
      detail: `Erwartet wird: ${file}\n\nIm Entwicklungslauf wird sie mit „npm run licenses“ erzeugt.`,
      buttons: ["OK"],
    })
    .catch(() => {});
}

function showAbout() {
  dialog
    .showMessageBox(dialogParent(), {
      type: "info",
      title: `Über ${PRODUCT_NAME}`,
      message: PRODUCT_NAME,
      detail: `Version ${app.getVersion()}\n\nBewerbungen lokal verwalten und Nachweise für das Amt erstellen. Alle Daten bleiben auf diesem Gerät.\n\n© 2026 Sascha Bermel\n© 2026 SaschaB88\n\nLizenz: GPL-3.0`,
      buttons: ["OK", "Lizenzen anzeigen"],
      defaultId: 0,
      cancelId: 0,
    })
    .then(({ response }) => {
      if (response === 1) return openLicenses();
    })
    .catch(() => {});
}

function sendMenuAction(action) {
  const win = getMainWindow();
  if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return;
  showMainWindow();
  sendToWindow(win, CHANNELS.menuAction, action);
}

async function openDataFolder() {
  const error = await shell.openPath(app.getPath("userData"));
  if (error) console.error("Datenordner konnte nicht geöffnet werden:", error);
}

// Öffnet das Fehlerformular auf GitHub im Browser; übergeben wird nur die Version.
function reportBug() {
  shell.openExternal(issueUrl("bug", app.getVersion())).catch(err => console.error("Fehlerformular konnte nicht geöffnet werden:", err));
}

// Strg+Q bleibt ein Menü-Kurzbefehl, damit Beenden auch bei "Schließen
// minimiert in den Tray" per Tastatur möglich ist. Wird bei Design-Wechsel neu
// aufgebaut, damit das Häkchen im Menü stimmt (B2-5).
function installAppMenu({ isDev, theme, quit }) {
  const handlers = { send: sendMenuAction, quit, openDataFolder, openLicenses, showAbout, reportBug };
  Menu.setApplicationMenu(Menu.buildFromTemplate(buildMenuTemplate({ isDev, theme, handlers })));
}

module.exports = { installAppMenu };
