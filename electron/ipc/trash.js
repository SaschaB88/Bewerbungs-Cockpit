"use strict";

// IPC: Papierkorb (F8): Liste, Wiederherstellen, endgültig löschen, leeren.

const { listTrash, restoreApplication, TRASH_RETENTION_DAYS } = require("../../src/domain");
const { deleteFromTrash, clearTrash } = require("../../src/documentService");
const { logFileError } = require("./handle");
const { CHANNELS } = require("../channels");

const FILE_ERROR = "Dokumentordner konnte nicht gelöscht werden:";

function registerTrashHandlers(handle, { getDb, getDocumentsDir }) {
  handle.db(CHANNELS.listTrash, () => ({ retentionDays: TRASH_RETENTION_DAYS, items: listTrash(getDb()) }));
  handle.db(CHANNELS.restoreApplication, id => restoreApplication(getDb(), id));
  handle.documents(CHANNELS.deleteTrashEntry, id => logFileError(FILE_ERROR, deleteFromTrash(getDb(), getDocumentsDir(), id)));
  handle.documents(CHANNELS.emptyTrash, () => logFileError(FILE_ERROR, clearTrash(getDb(), getDocumentsDir())));
}

module.exports = { registerTrashHandlers };
