"use strict";

// Geöffnete Datenbank: Speichern, Transaktionen, Ersetzen des Bestands.

const fs = require("node:fs");
const path = require("node:path");
const { writeFileAtomic } = require("./atomicFile");
const { stateFromObject } = require("./schema");
const { rotateBackups, dayKey, ensureTimedBackups } = require("./backupRotation");
const { loadState } = require("./recovery");

function resolveDbPath(preferredPath) {
  if (preferredPath) {
    const dir = path.dirname(preferredPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return preferredPath;
  }
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  return path.join(dataDir, "apptracker.json");
}

// Ein Backup-Fehler darf das Speichern nicht verhindern, soll aber auffallen:
// einmal je Sitzung an db.onBackupError.
function reportBackupError(db, err) {
  const first = !db.backupError;
  db.backupError = err && err.message ? err.message : String(err);
  if (first && typeof db.onBackupError === "function") db.onBackupError(db.backupError);
}

function readOnlyError(db) {
  if (db.recovery && db.recovery.newerSchema) {
    return new Error(
      "Die Datenbankdatei stammt aus einer neueren Version der App. " +
        "Speichern ist deaktiviert, damit keine Daten verloren gehen. Bitte die App aktualisieren.",
    );
  }
  return new Error("Die Datenbankdatei ist beschädigt und konnte nicht gesichert werden. " + "Speichern ist deaktiviert, damit keine Daten verloren gehen.");
}

function persist(db) {
  if (!db || db.memory) return;
  // Innerhalb von runInTransaction wird erst am Ende einmal gespeichert.
  if (db.batchDepth > 0) {
    db.pendingWrite = true;
    return;
  }
  if (db.readOnly) throw readOnlyError(db);
  // Einmal pro Sitzung (vor dem ersten Schreiben) ein Backup des letzten
  // gültigen Stands anlegen.
  if (!db.backupRotated) {
    // Nur ein Versuch je Sitzung, auch wenn er scheitert.
    db.backupRotated = true;
    try {
      rotateBackups(db.path);
    } catch (err) {
      reportBackupError(db, err);
    }
  }
  // Zeitbasierte Backups: nur einmal pro Kalendertag prüfen (billig bei
  // vielen Schreibvorgängen). Fehler dabei dürfen das Speichern nicht stoppen.
  const now = typeof db.now === "function" ? db.now() : new Date();
  const today = dayKey(now);
  if (db.timedBackupDay !== today) {
    try {
      ensureTimedBackups(db.path, now);
      db.timedBackupDay = today;
    } catch (err) {
      // beim nächsten Speichern erneut versuchen
      reportBackupError(db, err);
    }
  }
  const payload = JSON.stringify(db.state, null, 2);
  writeFileAtomic(db.path, payload, { sync: true, retry: true });
}

// Macht aus einer schreibenden Funktion eine Einheit "alles oder nichts":
// Scheitert das Speichern (gesperrte Datei, Platte voll), bleibt der Stand im
// Speicher unverändert. Innerhalb einer äußeren Transaktion läuft die Funktion
// direkt, dort sorgt die äußere für Rollback und das einmalige Speichern.
function atomic(fn) {
  return function atomicMutation(db, ...args) {
    if (db && db.batchDepth > 0) return fn(db, ...args);
    return runInTransaction(db, d => fn(d, ...args));
  };
}

function assertWritable(db) {
  if (db.readOnly) throw readOnlyError(db);
}

// Führt fn als Einheit aus: Alle Änderungen werden am Ende mit einem einzigen
// Schreibvorgang gespeichert. Wirft fn oder das Speichern, wird der Zustand
// davor wiederhergestellt (alles oder nichts, z. B. beim CSV-Import).
function runInTransaction(db, fn) {
  ensureJsonDb(db);
  assertWritable(db);
  const snapshot = JSON.parse(JSON.stringify(db.state));
  if (!db.batchDepth) db.pendingWrite = false;
  db.batchDepth = (db.batchDepth || 0) + 1;
  let result;
  try {
    result = fn(db);
  } catch (err) {
    db.batchDepth -= 1;
    if (db.batchDepth === 0) db.pendingWrite = false;
    db.state = snapshot;
    throw err;
  }
  db.batchDepth -= 1;
  if (db.batchDepth === 0 && db.pendingWrite) {
    db.pendingWrite = false;
    try {
      persist(db);
    } catch (err) {
      db.state = snapshot;
      throw err;
    }
  }
  return result;
}

// Kopie des aktuellen Datenbestands (für Sicherungen).
function exportState(db) {
  ensureJsonDb(db);
  return JSON.parse(JSON.stringify(db.state));
}

// Ersetzt den kompletten Datenbestand (Wiederherstellen einer Sicherung) und
// speichert ihn. Schlägt das Speichern fehl, bleibt der alte Stand erhalten.
function replaceState(db, state) {
  ensureJsonDb(db);
  const next = stateFromObject(state);
  const previous = db.state;
  assertWritable(db);
  db.state = next;
  try {
    persist(db);
  } catch (err) {
    db.state = previous;
    throw err;
  }
  return next;
}

function openDatabase(options = {}) {
  const memory = Boolean(options.memory);
  const targetPath = memory ? null : resolveDbPath(options.path);
  const { state, recovery } = loadState(targetPath);
  return {
    driverType: "json",
    memory,
    path: targetPath,
    state,
    recovery,
    readOnly: Boolean(recovery && recovery.readOnly),
    backupRotated: false,
    backupError: null,
    onBackupError: null,
    timedBackupDay: null,
    now: null,
    batchDepth: 0,
  };
}

function ensureJsonDb(db) {
  if (!db || db.driverType !== "json" || !db.state) {
    throw new Error("JSON database driver not initialised");
  }
}

module.exports = { resolveDbPath, persist, atomic, runInTransaction, exportState, replaceState, openDatabase, ensureJsonDb };
