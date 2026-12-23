"use strict";

// Laden der Datenbankdatei, bei Bedarf aus einer Sicherungskopie.

/** @typedef {import("./types").State} State */
/** @typedef {import("./types").Recovery} Recovery */
/** @typedef {import("./types").LoadReport} LoadReport */

const fs = require("node:fs");
const path = require("node:path");
const { documentsRoot, idsOnDisk } = require("../documentStore");
const { SCHEMA_VERSION, deepCloneState, parseStateFile } = require("./schema");
const { BACKUP_COUNT, backupPath, listTimedBackups } = require("./backupRotation");

const CORRUPT_COPY_COUNT = 5;

/** @param {Date} [date] */
function timestampForFileName(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, "-");
}

// Kopien beschädigter Dateien neben base, älteste zuerst.
/** @param {string} filePath */
function listCorruptCopies(filePath) {
  const dir = path.dirname(filePath);
  const prefix = `${path.basename(filePath)}.corrupt-`;
  return fs
    .readdirSync(dir)
    .filter(n => n.startsWith(prefix))
    .sort()
    .map(n => path.join(dir, n));
}

// Sichert eine beschädigte Datei unter einem eindeutigen Namen neben dem
// Original. Derselbe Inhalt wird nicht noch einmal kopiert (Neustarts ohne
// Speichern), und nur die letzten CORRUPT_COPY_COUNT Kopien bleiben.
/** @param {string} filePath */
function preserveCorruptFile(filePath) {
  const newest = listCorruptCopies(filePath).pop();
  if (newest && fs.readFileSync(newest).equals(fs.readFileSync(filePath))) return newest;
  const stamp = timestampForFileName();
  let target = `${filePath}.corrupt-${stamp}`;
  for (let suffix = 1; fs.existsSync(target); suffix++) target = `${filePath}.corrupt-${stamp}-${suffix}`;
  fs.copyFileSync(filePath, target);
  try {
    const old = listCorruptCopies(filePath).filter(copy => copy !== target);
    for (const copy of old.slice(0, Math.max(0, old.length - (CORRUPT_COPY_COUNT - 1)))) fs.rmSync(copy, { force: true });
  } catch {
    // Alte Kopien bleiben liegen.
  }
  return target;
}

// Neuestes lesbares Backup unter .bak1 bis .bak5 und den zeitbasierten, nach
// Änderungszeit. Bei Gleichstand zählt diese Reihenfolge (sort ist stabil).
// candidates zählt die vorhandenen Dateien, auch unlesbare.
/** @param {string} filePath */
function findNewestBackup(filePath) {
  /** @type {string[]} */
  const paths = [];
  for (let i = 1; i <= BACKUP_COUNT; i++) paths.push(backupPath(filePath, i));
  paths.push(...listTimedBackups(filePath));
  /** @type {{ path: string, time: number }[]} */
  const candidates = [];
  for (const candidate of paths) {
    try {
      candidates.push({ path: candidate, time: fs.statSync(candidate).mtimeMs });
    } catch {
      // nicht vorhanden
    }
  }
  candidates.sort((a, b) => b.time - a.time);
  for (const candidate of candidates) {
    try {
      const report = { droppedRows: 0 };
      const state = parseStateFile(candidate.path, report);
      return { state, restoredFrom: candidate.path, droppedRows: report.droppedRows, candidates: candidates.length };
    } catch {
      // nächstes Backup versuchen
    }
  }
  return { state: deepCloneState(), restoredFrom: null, droppedRows: 0, candidates: candidates.length };
}

// Ein automatisch geladener Stand kann älter sein. Damit die Papierkorb-Leerung
// nicht sofort Dokumente löscht, die inzwischen wieder gebraucht wurden,
// beginnt die Frist für alle Einträge neu.
/** @param {State} state */
function restartTrashPeriod(state) {
  const now = new Date().toISOString();
  state.trash = state.trash.map(entry => ({ ...entry, deleted_at: now }));
  return state;
}

// Aus demselben Grund dürfen die ID-Zähler nicht hinter vorhandene
// Dokumentordner und -dateien zurückfallen.
/**
 * @param {State} state
 * @param {string} filePath
 */
function skipIdsOnDisk(state, filePath) {
  const used = idsOnDisk(documentsRoot(path.dirname(filePath)));
  state.meta.nextApplicationId = Math.max(state.meta.nextApplicationId, used.application + 1);
  state.meta.nextDocumentId = Math.max(state.meta.nextDocumentId, used.document + 1);
  return state;
}

// Lädt den Zustand. Rückgabe: { state, recovery }.
// recovery ist null im Normalfall, sonst ein Objekt mit Details für die UI:
//   { error, missing, droppedRows, corruptCopyPath, restoredFrom, readOnly }
/**
 * @param {string | null} filePath
 * @returns {{ state: State, recovery: Recovery | null }}
 */
function loadState(filePath) {
  if (!filePath) return { state: deepCloneState(), recovery: null };
  /** @type {Recovery} */
  const recovery = {
    error: null,
    missing: false,
    droppedRows: 0,
    corruptCopyPath: null,
    restoredFrom: null,
    readOnly: false,
  };
  const preserve = () => {
    try {
      recovery.corruptCopyPath = preserveCorruptFile(filePath);
    } catch {
      // Ohne Sicherungskopie darf die Originaldatei nicht überschrieben werden.
      recovery.readOnly = true;
    }
  };
  const fromBackup = () => {
    const { state, restoredFrom, droppedRows } = findNewestBackup(filePath);
    recovery.restoredFrom = restoredFrom;
    recovery.droppedRows = droppedRows;
    // Auch ein Backup aus einer neueren Version darf nur gelesen werden, sonst
    // gehen dessen unbekannte Felder beim Speichern verloren.
    if (state.meta.schemaVersion > SCHEMA_VERSION) {
      recovery.error = `${recovery.error}. Das geladene Backup stammt aus einer neueren Version der App (Format ${state.meta.schemaVersion}, unterstützt: ${SCHEMA_VERSION})`;
      recovery.newerSchema = true;
      recovery.readOnly = true;
    }
    return { state: skipIdsOnDisk(restartTrashPeriod(state), filePath), recovery };
  };

  if (!fs.existsSync(filePath)) {
    // Ohne Backups ist es der erste Start.
    if (!findNewestBackup(filePath).candidates) return { state: deepCloneState(), recovery: null };
    recovery.missing = true;
    recovery.error = "Die Datei fehlt";
    return fromBackup();
  }
  try {
    const report = { droppedRows: 0 };
    const state = parseStateFile(filePath, report);
    if (state.meta.schemaVersion > SCHEMA_VERSION) {
      return {
        state,
        recovery: {
          ...recovery,
          error: `Die Datei stammt aus einer neueren Version der App (Format ${state.meta.schemaVersion}, unterstützt: ${SCHEMA_VERSION})`,
          readOnly: true,
          newerSchema: true,
        },
      };
    }
    if (!report.droppedRows) return { state, recovery: null };
    recovery.droppedRows = report.droppedRows;
    preserve();
    return { state, recovery };
  } catch (err) {
    const { message } = /** @type {Error} */ (err || {});
    recovery.error = message || String(err);
    preserve();
    return fromBackup();
  }
}

module.exports = { loadState };
