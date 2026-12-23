"use strict";

// Gerätebezogene Einstellungen und Autostart (F10).

const { app } = require("electron");
const deviceSettings = require("../src/deviceSettings");

const loadDeviceSettings = () => deviceSettings.loadConfig(app.getPath("userData"));

// Fenstergeometrie merken (B2-3). Ein Schreibfehler darf weder das Schließen
// noch das Verschieben stören.
function saveWindowState(window) {
  try {
    deviceSettings.saveConfig(app.getPath("userData"), { ...loadDeviceSettings(), window });
  } catch (err) {
    console.error("Fensterposition:", err && err.message ? err.message : err);
  }
}

// Trägt die App im Autostart ein bzw. aus. Nur in der gepackten App und nur
// unter Windows/macOS: Im Entwicklungslauf würde sonst electron.exe eingetragen.
function applyLoginItem(enabled) {
  if (!app.isPackaged || !deviceSettings.autostartSupported()) return;
  app.setLoginItemSettings(deviceSettings.loginItemSettings(enabled, process.execPath));
}

// Pfad der Programmdatei nachziehen (z. B. nach Update in einen neuen Ordner).
function refreshLoginItem(settings) {
  if (!settings.autostart) return;
  try {
    applyLoginItem(true);
  } catch (err) {
    console.error("Autostart:", err && err.message ? err.message : err);
  }
}

module.exports = { loadDeviceSettings, saveWindowState, applyLoginItem, refreshLoginItem };
