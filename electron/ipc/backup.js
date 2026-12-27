"use strict";

// IPC: Datensicherung von Hand: speichern und wiederherstellen.

const path = require("node:path");
const { createBackup, backupFileName, writeBackupFile, readBackupFile, restoreBackup } = require("../../src/backup");
const { chooseFiles, chooseSavePath } = require("./dialogs");
const { CHANNELS } = require("../channels");

async function exportBackup(db, documentsDir, event) {
  const filePath = await chooseSavePath(event, backupFileName(), {
    title: "Sicherung speichern",
    filters: [{ name: "Sicherung (ZIP)", extensions: ["zip"] }],
  });
  if (!filePath) return { ok: false, reason: "canceled" };
  return { ok: true, ...writeBackupFile(filePath, createBackup(db, documentsDir)) };
}

async function chooseRestoreFile(pending, event) {
  pending.clear("restore");
  const filePaths = await chooseFiles(event, {
    title: "Sicherung wiederherstellen",
    properties: ["openFile"],
    // .daily-/.weekly-Dateien haben keine feste Endung: über "Alle Dateien".
    filters: [
      { name: "Sicherung oder Datenbankkopie", extensions: ["zip", "json", "bak1", "bak2", "bak3", "bak4", "bak5"] },
      { name: "Alle Dateien", extensions: ["*"] },
    ],
  });
  if (!filePaths) return { ok: false, reason: "canceled" };
  const parsed = readBackupFile(filePaths[0]);
  const token = pending.put("restore", parsed);
  return { ok: true, token, fileName: path.basename(filePaths[0]), summary: parsed.summary };
}

function registerBackupHandlers(handle, { getDb, getDocumentsDir }, pending) {
  handle.documents(CHANNELS.exportBackup, (_payload, event) => exportBackup(getDb(), getDocumentsDir(), event));
  handle.documents(CHANNELS.chooseRestoreFile, (_payload, event) => chooseRestoreFile(pending, event));
  handle.documents(CHANNELS.restoreBackup, token => ({ ok: true, ...restoreBackup(getDb(), getDocumentsDir(), pending.take("restore", token)) }));
}

module.exports = { registerBackupHandlers };
