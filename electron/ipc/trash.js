"use strict";

// IPC: Papierkorb (F8): Liste, Wiederherstellen, endgültig löschen, leeren.

const { listTrash, restoreApplication, TRASH_RETENTION_DAYS } = require("../../src/domain");
const { deleteFromTrash, clearTrash } = require("../../src/documentService");
const { logFileError } = require("./handle");

const FILE_ERROR = "Dokumentordner konnte nicht gelöscht werden:";

function registerTrashHandlers(handle, { getDb, getDocumentsDir }) {
  handle.db("list-trash", () => ({ retentionDays: TRASH_RETENTION_DAYS, items: listTrash(getDb()) }));
  handle.db("restore-application", id => restoreApplication(getDb(), id));
  handle.documents("delete-trash-entry", id => logFileError(FILE_ERROR, deleteFromTrash(getDb(), getDocumentsDir(), id)));
  handle.documents("empty-trash", () => logFileError(FILE_ERROR, clearTrash(getDb(), getDocumentsDir())));
}

module.exports = { registerTrashHandlers };
