"use strict";

// Geprüfte Sicherungen und CSV-Vorschauen bleiben im Main-Prozess und werden
// nur per Token bestätigt; der Renderer schickt nie Pfade oder Daten zurück.

const crypto = require("node:crypto");

function createPendingSelection() {
  const pending = { restore: null, csv: null };
  return {
    // Liefert das Token zur gemerkten Auswahl.
    put(kind, value) {
      const token = crypto.randomBytes(16).toString("hex");
      pending[kind] = { token, value };
      return token;
    },
    // Jede Auswahl gilt einmal.
    take(kind, token) {
      const entry = pending[kind];
      if (!entry || typeof token !== "string" || entry.token !== token) {
        throw new Error("Die Auswahl ist abgelaufen. Bitte die Datei erneut wählen.");
      }
      pending[kind] = null;
      return entry.value;
    },
    clear(kind) {
      pending[kind] = null;
    },
  };
}

module.exports = { createPendingSelection };
