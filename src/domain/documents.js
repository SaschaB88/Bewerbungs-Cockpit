"use strict";

// Dokument-Einträge (die Dateien verwaltet src/documentStore.js).

const { DOCUMENT_KINDS, DOCUMENT_KIND_VALUES } = require("../storage/rows");
const { nextId } = require("../storage/integrity");
const { persist, ensureJsonDb } = require("../storage/database");
const { toPositiveNumber } = require("./common");

const MAX_DOCUMENT_NAME_LENGTH = 255;

// Ansicht für den Renderer: ohne gespeicherten Dateinamen.
function documentView(row) {
  return {
    id: row.id,
    application_id: row.application_id,
    kind: row.kind,
    original_name: row.original_name,
    size: row.size,
    created_at: row.created_at,
  };
}

function documentsForApplication(state, appId) {
  return state.documents
    .filter(row => row.application_id === appId)
    .sort((a, b) => {
      const ka = DOCUMENT_KIND_VALUES.indexOf(a.kind);
      const kb = DOCUMENT_KIND_VALUES.indexOf(b.kind);
      if (ka !== kb) return ka - kb;
      if (a.created_at === b.created_at) return b.id - a.id;
      return a.created_at < b.created_at ? 1 : -1;
    })
    .map(documentView);
}

function parseDocumentKind(value) {
  if (value === undefined || value === null || value === "") return "other";
  if (typeof value !== "string" || !DOCUMENT_KIND_VALUES.includes(value)) {
    throw new Error(`Invalid document kind. Allowed: ${DOCUMENT_KIND_VALUES.join(", ")}`);
  }
  return value;
}

function listDocuments(db, applicationId) {
  ensureJsonDb(db);
  const appId = toPositiveNumber(applicationId);
  if (!appId) throw new Error("Invalid id");
  return documentsForApplication(db.state, appId);
}

// Vollständiger Eintrag (mit stored_name) für den Main-Prozess.
function getDocument(db, id) {
  ensureJsonDb(db);
  const docId = toPositiveNumber(id);
  if (!docId) throw new Error("Invalid id");
  const row = db.state.documents.find(doc => doc.id === docId);
  return row ? { ...row } : null;
}

// Legt ein Dokument an. storeFile(id) kopiert die Datei und liefert
// { storedName, size }. Scheitert danach das Speichern der Datenbank, wird
// der Eintrag zurückgenommen und der Fehler weitergereicht; die kopierte
// Datei räumt der Aufrufer weg.
function addDocument(db, input = {}, storeFile) {
  ensureJsonDb(db);
  if (typeof storeFile !== "function") throw new Error("storeFile fehlt");
  const appId = toPositiveNumber(input.applicationId ?? input.application_id);
  if (!appId || !db.state.applications.some(row => row.id === appId)) throw new Error("Application not found");
  const kind = parseDocumentKind(input.kind);
  const originalName = typeof input.originalName === "string" ? input.originalName.trim() : "";
  if (!originalName) throw new Error("'originalName' is required");
  if (originalName.length > MAX_DOCUMENT_NAME_LENGTH) throw new Error("'originalName' is too long");
  // Nur lesbare Datenbank: verständliche Meldung, bevor etwas kopiert wird.
  if (db.readOnly) persist(db);
  const id = nextId(db.state, "Document");
  const stored = storeFile(id);
  const row = {
    id,
    application_id: appId,
    kind,
    original_name: originalName,
    stored_name: stored.storedName,
    size: Number(stored.size) >= 0 ? Number(stored.size) : 0,
    created_at: new Date().toISOString(),
  };
  db.state.documents.push(row);
  try {
    persist(db);
  } catch (err) {
    db.state.documents = db.state.documents.filter(doc => doc.id !== id);
    throw err;
  }
  return documentView(row);
}

// Ändert die Art eines Dokuments (z. B. "Sonstiges" -> "Anschreiben").
function updateDocument(db, id, patch = {}) {
  ensureJsonDb(db);
  const docId = toPositiveNumber(id);
  if (!docId) throw new Error("Invalid id");
  const row = db.state.documents.find(doc => doc.id === docId);
  if (!row) return { changes: 0 };
  if (!patch || !Object.prototype.hasOwnProperty.call(patch, "kind")) return { changes: 0 };
  const kind = parseDocumentKind(patch.kind);
  if (kind === row.kind) return { changes: 0 };
  row.kind = kind;
  persist(db);
  return { changes: 1 };
}

// Entfernt den Eintrag und liefert ihn zurück, damit der Aufrufer die Datei
// löschen kann.
function deleteDocument(db, id) {
  ensureJsonDb(db);
  const docId = toPositiveNumber(id);
  if (!docId) throw new Error("Invalid id");
  const row = db.state.documents.find(doc => doc.id === docId);
  if (!row) return null;
  db.state.documents = db.state.documents.filter(doc => doc.id !== docId);
  persist(db);
  return { ...row };
}

function getDocumentKinds() {
  return DOCUMENT_KINDS.map(o => ({ ...o }));
}

module.exports = { documentsForApplication, listDocuments, getDocument, addDocument, updateDocument, deleteDocument, getDocumentKinds };
