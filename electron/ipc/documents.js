"use strict";

// IPC: Dokumente pro Bewerbung (Review Punkt 14). Der Renderer schickt nur IDs;
// Quelldateien wählt der Nutzer im Dialog des Main-Prozesses, Zielpfade
// entstehen in src/documentStore.js und werden dort geprüft.

const { shell } = require("electron");
const { getApplicationFull, getDocumentKinds, updateDocument } = require("../../src/domain");
const { ALLOWED_EXTENSIONS } = require("../../src/documentStore");
const { attachDocuments, documentFilePath, removeDocument } = require("../../src/documentService");
const { chooseFiles } = require("./dialogs");
const { splitId, logFileError } = require("./handle");

async function attach(db, documentsDir, payload, event) {
  const applicationId = Number(payload && payload.applicationId);
  if (!getApplicationFull(db, applicationId)) throw new Error("Bewerbung nicht gefunden");
  const filePaths = await chooseFiles(event, {
    title: "Dokumente anhängen",
    properties: ["openFile", "multiSelections"],
    filters: [{ name: "Dokumente und Bilder", extensions: ALLOWED_EXTENSIONS.slice() }],
  });
  if (!filePaths) return { ok: false, reason: "canceled" };
  const res = attachDocuments(db, documentsDir, { applicationId, kind: payload && payload.kind }, filePaths);
  return { ok: res.added.length > 0, added: res.added, errors: res.errors };
}

function registerDocumentHandlers(handle, { getDb, getDocumentsDir }) {
  handle.any("get-document-kinds", () => getDocumentKinds());
  handle.documents("attach-documents", (payload, event) => attach(getDb(), getDocumentsDir(), payload, event));

  handle.documents("open-document", async id => {
    const error = await shell.openPath(documentFilePath(getDb(), getDocumentsDir(), id));
    if (error) throw new Error(`Die Datei konnte nicht geöffnet werden: ${error}`);
    return { ok: true };
  });

  handle.documents("show-document-in-folder", id => {
    shell.showItemInFolder(documentFilePath(getDb(), getDocumentsDir(), id));
    return { ok: true };
  });

  handle.db("update-document", payload => {
    const { id } = splitId(payload);
    return updateDocument(getDb(), id, { kind: payload.kind });
  });

  handle.documents("delete-document", id => logFileError("Dokument konnte nicht gelöscht werden:", removeDocument(getDb(), getDocumentsDir(), id)));
}

module.exports = { registerDocumentHandlers };
