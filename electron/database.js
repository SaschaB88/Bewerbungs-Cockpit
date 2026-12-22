"use strict";

// Datenbank beim Start öffnen und die zugehörigen Meldungen.

const { app, dialog } = require("electron");
const path = require("node:path");
const { PRODUCT_NAME } = require("../src/dashboard");
const { openDatabase, seedSampleData } = require("../src/domain");
const { documentsRoot } = require("../src/documentStore");
const { purgeTrash } = require("../src/documentService");
const { recoveryMessage } = require("../src/recoveryMessage");

const warn = options => dialog.showMessageBox({ type: "warning", title: PRODUCT_NAME, buttons: ["OK"], ...options }).catch(() => {});

// Papierkorb: Einträge nach 30 Tagen endgültig entfernen (F8). Ein Fehler
// (z. B. schreibgeschützte Datei) darf den Start nicht verhindern.
function purgeOldTrash(db, documentsDir) {
  try {
    const purged = purgeTrash(db, documentsDir);
    if (purged.fileError) console.error("Papierkorb: Dokumentordner konnte nicht gelöscht werden:", purged.fileError);
  } catch (err) {
    console.error("Papierkorb konnte nicht aufgeräumt werden:", err && err.message ? err.message : err);
  }
}

// Ohne Datenbank gäbe es nur eine leere Oberfläche, die wie „keine Daten“
// aussieht, und Eingaben gingen verloren. Darum Fehler zeigen und beenden.
function showOpenError(err) {
  console.error("DB init error:", err.message || err);
  dialog.showErrorBox(
    PRODUCT_NAME,
    "Die Bewerbungsdaten konnten nicht geöffnet werden.\n\n" +
      (err && err.message ? err.message : String(err)) +
      "\n\nDie Datei wurde nicht verändert. Bitte die App neu starten; hilft das nicht, liegt in " +
      app.getPath("userData") +
      " ein Backup (apptracker.json.bak1).",
  );
}

// Liefert { db, documentsDir } oder null; dann beendet sich die App. db und
// documentsDir sind so weit gefüllt, wie das Öffnen gekommen ist.
function openAppDatabase({ isDev }) {
  try {
    const db = openDatabase({ path: path.join(app.getPath("userData"), "apptracker.json") });
    // Gespeichert wird trotzdem; der Nutzer soll aber wissen, dass ein Backup fehlt.
    db.onBackupError = message =>
      warn({
        message: "Die automatische Sicherungskopie konnte nicht angelegt werden",
        detail: `Deine Änderungen werden trotzdem gespeichert.\n\n${message}`,
      });
    // Ablage für Dokumente pro Bewerbung (Review Punkt 14): <userData>/documents
    const documentsDir = documentsRoot(app.getPath("userData"));
    // Beispieldaten nur in der Entwicklung; die ausgelieferte App startet leer.
    if (isDev) seedSampleData(db);
    purgeOldTrash(db, documentsDir);
    return { db, documentsDir };
  } catch (err) {
    showOpenError(err);
    app.quit();
    return null;
  }
}

// Informiert den Nutzer, wenn die Datenbankdatei beim Start nicht lesbar war.
function notifyDatabaseRecovery(win, db) {
  const recovery = db && db.recovery;
  if (!recovery) return;
  const options = {
    type: "warning",
    title: PRODUCT_NAME,
    message: "Probleme beim Laden der Bewerbungsdaten",
    detail: recoveryMessage(recovery),
    buttons: ["OK"],
  };
  const show = () => dialog.showMessageBox(win, options).catch(() => {});
  if (win.webContents.isLoading()) win.webContents.once("did-finish-load", show);
  else show();
}

module.exports = { openAppDatabase, notifyDatabaseRecovery };
