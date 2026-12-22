"use strict";

// IPC: automatische Sicherung in einen eigenen Ordner (F4). Der Renderer
// schickt nie einen Pfad: der Ordner wird im Dialog des Main-Prozesses gewählt.

const { app } = require("electron");
const path = require("node:path");
const autoBackup = require("../../src/autoBackup");
const { chooseFiles } = require("./dialogs");

const userData = () => app.getPath("userData");
const describeCurrent = () => autoBackup.describeAutoBackup(autoBackup.loadConfig(userData()));

function updateSettings(patch) {
  const next = autoBackup.applySettingsPatch(autoBackup.loadConfig(userData()), patch);
  if (next.enabled) autoBackup.checkFolder(next.folder);
  autoBackup.saveConfig(userData(), next);
  return autoBackup.describeAutoBackup(next);
}

async function chooseFolder(event, onFolderChosen) {
  const current = autoBackup.loadConfig(userData());
  const filePaths = await chooseFiles(event, {
    title: "Zielordner für automatische Sicherungen",
    defaultPath: current.folder || app.getPath("documents"),
    properties: ["openDirectory", "createDirectory"],
  });
  if (!filePaths) return { ok: false, reason: "canceled" };
  autoBackup.checkFolder(filePaths[0]);
  onFolderChosen();
  autoBackup.saveConfig(userData(), { ...current, folder: path.resolve(filePaths[0]), lastError: null, lastWarning: null });
  return { ok: true, ...describeCurrent() };
}

function runNow(db, documentsDir) {
  const config = autoBackup.loadConfig(userData());
  if (!config.folder) throw new Error("Bitte zuerst einen Zielordner wählen.");
  const res = autoBackup.performAutoBackup({ db, documentsDir, userDataDir: userData(), config });
  return { ok: res.ok, error: res.error || null, ...autoBackup.describeAutoBackup(res.config) };
}

function registerAutoBackupHandlers(handle, { getDb, getDocumentsDir, onAutoBackupFolderChosen }) {
  handle.any("get-auto-backup", () => describeCurrent());
  handle.any("update-auto-backup", patch => updateSettings(patch));
  handle.any("choose-auto-backup-folder", (_payload, event) => chooseFolder(event, onAutoBackupFolderChosen));
  handle.documents("run-auto-backup", () => runNow(getDb(), getDocumentsDir()));
}

module.exports = { registerAutoBackupHandlers };
