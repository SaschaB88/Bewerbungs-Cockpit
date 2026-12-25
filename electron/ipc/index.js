"use strict";

// Meldet alle IPC-Handler an, je Fachbereich eine Datei.

const { createHandle } = require("./handle");
const { createPendingSelection } = require("./pendingSelection");
const { registerApplicationHandlers } = require("./applications");
const { registerTrashHandlers } = require("./trash");
const { registerContactHandlers } = require("./contacts");
const { registerActivityHandlers } = require("./activities");
const { registerDocumentHandlers } = require("./documents");
const { registerSettingsHandlers } = require("./settings");
const { registerDashboardHandlers } = require("./dashboard");
const { registerProofHandlers } = require("./proofs");
const { registerExpenseHandlers } = require("./expenses");
const { registerBackupHandlers } = require("./backup");
const { registerAutoBackupHandlers } = require("./autoBackup");
const { registerCsvImportHandlers } = require("./csvImport");
const { registerDeviceHandlers } = require("./device");
const { registerClipboardHandlers } = require("./clipboard");

// context: ipcMain, isTrustedSender, getDb, getDocumentsDir und die Aktionen
// des Main-Prozesses, die einzelne Handler anstoßen.
function registerIpcHandlers(context) {
  const handle = createHandle(context);
  const pending = createPendingSelection();
  for (const register of [
    registerApplicationHandlers,
    registerTrashHandlers,
    registerContactHandlers,
    registerActivityHandlers,
    registerDocumentHandlers,
    registerSettingsHandlers,
    registerDashboardHandlers,
    registerProofHandlers,
    registerExpenseHandlers,
    registerAutoBackupHandlers,
    registerDeviceHandlers,
    registerClipboardHandlers,
  ]) {
    register(handle, context);
  }
  registerBackupHandlers(handle, context, pending);
  registerCsvImportHandlers(handle, context, pending);
}

module.exports = { registerIpcHandlers };
