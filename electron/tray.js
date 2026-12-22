"use strict";

// Tray-Symbol (F10).

const { Tray, Menu, nativeImage } = require("electron");
const path = require("node:path");
const { PRODUCT_NAME } = require("../src/dashboard");
const { buildTrayIconPng } = require("../src/trayIcon");
const deviceSettings = require("../src/deviceSettings");

// Symbole liegen in electron/icons (tray.png 16 px, tray@2x.png 32 px, icon.png
// 512 px). Fehlt die Datei, greift das eingebaute Ersatz-Symbol.
function loadTrayImage() {
  const image = nativeImage.createFromPath(path.join(__dirname, "icons", "tray.png"));
  return image.isEmpty() ? nativeImage.createFromBuffer(buildTrayIconPng()) : image;
}

function createTray({ show, quit, getWindow, loadDeviceSettings }) {
  let tray = null;
  const exists = () => tray && !tray.isDestroyed();

  function ensure() {
    if (exists()) return;
    try {
      tray = new Tray(loadTrayImage());
      tray.setToolTip(PRODUCT_NAME);
      tray.setContextMenu(Menu.buildFromTemplate([{ label: `${PRODUCT_NAME} öffnen`, click: show }, { type: "separator" }, { label: "Beenden", click: quit }]));
      tray.on("click", show);
    } catch (err) {
      tray = null;
      console.error("Tray-Symbol konnte nicht angelegt werden:", err && err.message ? err.message : err);
    }
  }

  function removeIfUnneeded() {
    // Ein verstecktes Fenster (Start im Hintergrund) bleibt nur über das Tray erreichbar.
    const win = getWindow();
    const windowHidden = !win || win.isDestroyed() || !win.isVisible();
    if (exists() && !windowHidden && !deviceSettings.needsTray(loadDeviceSettings(), false)) {
      tray.destroy();
      tray = null;
    }
  }

  return { ensure, removeIfUnneeded };
}

module.exports = { createTray };
