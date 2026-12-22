"use strict";

// Automatische Updates (F14): im Hintergrund prüfen und laden, nie im
// Entwicklungslauf.

const { app } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { PRODUCT_NAME } = require("../src/dashboard");
const { createUpdateManager } = require("../src/updater");

// Wurde die App mit dem NSIS-Installer installiert? Dann liegt neben der exe
// "Uninstall <Produktname>.exe". Aus dem entpackten ZIP gestartet gibt es das
// nicht; ein Update würde dort eine zweite Kopie installieren statt die
// vorhandene zu ersetzen, deshalb bleibt die Aktualisierung dort aus.
function installedWithInstaller() {
  try {
    return fs.existsSync(path.join(path.dirname(process.execPath), `Uninstall ${PRODUCT_NAME}.exe`));
  } catch {
    return false;
  }
}

// onState meldet der Oberfläche den Stand; geprüft wird nach dem Laden.
function startUpdates(win, { isEnabled, beforeInstall, onState }) {
  // electron-updater wird erst bei Bedarf geladen, damit Dev und Tests ihn nicht brauchen.
  const manager = createUpdateManager({
    getUpdater: () => require("electron-updater").autoUpdater,
    currentVersion: app.getVersion(),
    isPackaged: app.isPackaged,
    installed: installedWithInstaller(),
    isEnabled,
    beforeInstall,
    log: msg => console.error(msg),
  });
  manager.onChange(onState);
  win.webContents.once("did-finish-load", () => manager.start());
  return manager;
}

module.exports = { startUpdates };
