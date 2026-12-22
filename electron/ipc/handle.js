"use strict";

// Gemeinsamer Wrapper für alle IPC-Handler: nur die eigene Oberfläche darf
// aufrufen, und Handler mit Datenzugriff brauchen eine geöffnete Datenbank.
// Ohne Electron, damit er in node:test prüfbar ist.

const path = require("node:path");
const { fileURLToPath } = require("node:url");

const NOT_READY = "Datenbank nicht initialisiert";
const UNTRUSTED = "Unerlaubter Aufruf";

function comparablePath(file) {
  const resolved = path.resolve(file);
  // Windows unterscheidet keine Groß-/Kleinschreibung (z. B. Laufwerksbuchstabe).
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

// Vertraut wird nur dem Hauptframe, der die gebaute Oberfläche (indexFile)
// zeigt. Iframes, fremde Seiten und die Ersatzseite ohne Build rufen nichts auf.
function createSenderCheck(indexFile) {
  const expected = comparablePath(indexFile);
  return event => {
    const frame = event && event.senderFrame;
    if (!frame || frame.parent) return false;
    try {
      const url = new URL(frame.url);
      if (url.protocol !== "file:") return false;
      url.hash = "";
      url.search = "";
      return comparablePath(fileURLToPath(url)) === expected;
    } catch {
      return false;
    }
  };
}

// Liefert handle.db, handle.documents und handle.any. Der Handler bekommt
// (payload, event); Fehler gehen wie bisher an den Renderer.
function createHandle({ ipcMain, getDb, getDocumentsDir, isTrustedSender }) {
  const register = (channel, isReady, handler) => {
    ipcMain.handle(channel, async (event, payload) => {
      if (!isTrustedSender(event)) throw new Error(UNTRUSTED);
      if (!isReady()) throw new Error(NOT_READY);
      return handler(payload, event);
    });
  };
  return {
    db: (channel, handler) => register(channel, () => Boolean(getDb()), handler),
    documents: (channel, handler) => register(channel, () => Boolean(getDb() && getDocumentsDir()), handler),
    any: (channel, handler) => register(channel, () => true, handler),
  };
}

// Änderungen kommen als { id, ...patch }.
function splitId(payload) {
  if (!payload || typeof payload.id === "undefined") throw new Error("Missing id");
  const { id, ...patch } = payload;
  return { id, patch };
}

function logFileError(message, result) {
  if (result.fileError) console.error(message, result.fileError);
  return result;
}

module.exports = { createHandle, createSenderCheck, splitId, logFileError, NOT_READY, UNTRUSTED };
