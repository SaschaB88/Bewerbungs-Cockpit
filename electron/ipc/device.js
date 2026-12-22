"use strict";

// IPC: gerätebezogene Einstellungen (Autostart, Tray, F10) und Updates (F14).

const { app, BrowserWindow } = require("electron");
const deviceSettings = require("../../src/deviceSettings");

function updateDeviceSettings(patch, { loadDeviceSettings, applyLoginItem, ensureTray, removeTrayIfUnneeded, getUpdateManager }) {
  const userData = app.getPath("userData");
  const next = deviceSettings.applySettingsPatch(loadDeviceSettings(), patch);
  // Erst den Autostart-Eintrag setzen; schlägt das fehl, bleibt die Datei unverändert.
  if (Object.prototype.hasOwnProperty.call(patch, "autostart")) applyLoginItem(next.autostart);
  deviceSettings.saveConfig(userData, next);
  if (next.closeToTray) ensureTray();
  removeTrayIfUnneeded();
  // Update-Schalter eben eingeschaltet: gleich prüfen, nicht erst beim nächsten Start.
  if (patch.autoUpdate === true && getUpdateManager()) getUpdateManager().check();
  return deviceSettings.describeDeviceSettings(next);
}

function registerDeviceHandlers(handle, context) {
  const { loadDeviceSettings, getUpdateManager } = context;
  handle.any("get-update-state", () => getUpdateManager().getState());
  handle.any("check-for-updates", () => getUpdateManager().check({ manual: true }));
  handle.any("install-update", () => ({ ok: getUpdateManager().install() }));

  handle.any("get-device-settings", () => deviceSettings.describeDeviceSettings(loadDeviceSettings()));
  handle.any("update-device-settings", patch => updateDeviceSettings(patch, context));
  handle.any("is-window-visible", (_payload, event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return Boolean(win && !win.isDestroyed() && win.isVisible());
  });
}

module.exports = { registerDeviceHandlers };
