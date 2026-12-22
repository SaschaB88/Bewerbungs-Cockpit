"use strict";

// Datei-Dialoge des Main-Prozesses. Pfade wählt nur der Nutzer; der Renderer
// schickt nie welche.

const { app, BrowserWindow, dialog } = require("electron");
const path = require("node:path");

const documentsPath = fileName => (fileName ? path.join(app.getPath("documents"), fileName) : app.getPath("documents"));

// null bei Abbruch.
async function chooseFiles(event, options) {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { defaultPath: documentsPath(), ...options });
  return canceled || !filePaths || !filePaths.length ? null : filePaths;
}

// null bei Abbruch.
async function chooseSavePath(event, fileName, options) {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: documentsPath(fileName), ...options });
  return canceled || !filePath ? null : filePath;
}

module.exports = { chooseFiles, chooseSavePath };
