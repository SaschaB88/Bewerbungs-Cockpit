"use strict";

// Datensicherung (Review: Backup, Import und Export).
//
// Eine Sicherung ist eine einzige ZIP-Datei: daten.json mit dem kompletten
// Datenbestand (auch dem Papierkorb) und der Liste der Dokumente mit
// SHA-256-Prüfsumme, dazu unter documents/ alle Dokumentdateien, auch die
// gelöschter Bewerbungen. Geschrieben und gelesen wird ein Dokument nach dem
// anderen. Die automatischen
// .bak-Kopien neben apptracker.json enthalten nur die Daten, nicht die
// Dokumente; diese Datei ist die vollständige Sicherung zum Mitnehmen.
//
// Wiederherstellen ersetzt Daten und Dokumentordner. Vorher werden der
// aktuelle Stand (apptracker.json.before-restore-<Zeitstempel>) und der
// bisherige Dokumentordner (documents.before-restore-<Zeitstempel>) aufgehoben.
//
// Eingelesen werden auch die früheren Sicherungen (eine JSON-Datei mit den
// Dokumenten als Base64) und einfache apptracker.json-Dateien (z. B. eine
// .bak-Kopie). Sie enthalten keine Dokumente, der Dokumentordner bleibt dann
// unverändert.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { constants: bufferLimits } = require("node:buffer");
const { exportState, stateFromObject, replaceState, SCHEMA_VERSION } = require("./domain");
const { resolveDocumentPath, existingDocumentPath, idsOnDisk, MAX_DOCUMENT_BYTES } = require("./documentStore");
const { localDayString } = require("./applicationFields");
const { writeFileAtomicStreamed } = require("./storage/atomicFile");
const { zipWriter, openZip, isZipFile } = require("./storage/zip");

const BACKUP_FORMAT = "bewerbungs-cockpit-backup";
// 1: eine JSON-Datei, 2: ZIP.
const BACKUP_FORMAT_VERSION = 2;
const MANIFEST_NAME = "daten.json";
// Länger kann ein Text nicht werden, größere JSON-Dateien sind nicht lesbar.
const MAX_JSON_BYTES = bufferLimits.MAX_STRING_LENGTH;
const BEFORE_RESTORE_SUFFIX = ".before-restore";
const BEFORE_RESTORE_COUNT = 3;

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

// Dokumente der Bewerbungen und der Bewerbungen im Papierkorb (F8): beide
// gehören mit ihren Dateien in die Sicherung.
function allDocuments(state) {
  return [...state.documents, ...state.trash.flatMap(entry => entry.documents)];
}

function countsOf(state) {
  return {
    applications: state.applications.length,
    companies: state.companies.length,
    contacts: state.contacts.length,
    activities: state.activities.length,
    documents: state.documents.length,
    expenses: state.expenses.length,
    trash: state.trash.length,
  };
}

function entryName(applicationId, storedName) {
  return `documents/${applicationId}/${storedName}`;
}

// Stellt die Sicherung zusammen (ohne die Dateiinhalte im Speicher zu halten). Fehlende oder unlesbare Dokumentdateien
// brechen nicht ab, sie stehen in missingDocuments.
function createBackup(db, documentsDir, now = new Date()) {
  const data = exportState(db);
  const files = [];
  const missingDocuments = [];
  for (const doc of allDocuments(data)) {
    try {
      const full = existingDocumentPath(documentsDir, doc.application_id, doc.stored_name);
      if (!full) {
        missingDocuments.push(doc.original_name);
        continue;
      }
      const buffer = fs.readFileSync(full);
      files.push({
        document_id: doc.id,
        application_id: doc.application_id,
        stored_name: doc.stored_name,
        size: buffer.length,
        sha256: sha256(buffer),
        source: full,
      });
    } catch {
      missingDocuments.push(doc.original_name);
    }
  }
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: now.toISOString(),
    schemaVersion: data.meta.schemaVersion,
    counts: countsOf(data),
    data,
    files,
    missingDocuments,
  };
}

function backupFileName(now = new Date()) {
  return `Bewerbungs-Cockpit-Sicherung_${localDayString(now)}.zip`;
}

function writeEntries(fd, backup) {
  const zip = zipWriter(fd, new Date(backup.createdAt));
  const files = [];
  for (const { source, ...entry } of backup.files) {
    const buffer = fs.readFileSync(source);
    if (sha256(buffer) !== entry.sha256) throw new Error("Ein Dokument wurde während der Sicherung geändert. Bitte erneut sichern.");
    zip.add(entryName(entry.application_id, entry.stored_name), buffer);
    files.push(entry);
  }
  zip.add(MANIFEST_NAME, Buffer.from(JSON.stringify({ ...backup, files }), "utf8"), { compress: true });
  zip.finish();
}

// Liest jeden Eintrag zurück; die Prüfsummen des ZIP müssen stimmen.
function verifyWritten(filePath, expected) {
  try {
    const zip = openZip(filePath);
    if (zip.names.length !== expected) throw new Error("Einträge fehlen");
    for (const name of zip.names) zip.read(name, MAX_JSON_BYTES);
  } catch {
    throw new Error("Die Sicherung wurde nicht vollständig geschrieben.");
  }
}

// Schreibt die Sicherung atomar (temporäre Datei, dann umbenennen). Vor dem
// Umbenennen wird sie auf den Datenträger geschrieben und zurückgelesen, damit
// eine halbe Datei (USB-Stick, Netzlaufwerk) keinen guten Stand ersetzt.
function writeBackupFile(filePath, backup) {
  writeFileAtomicStreamed(
    filePath,
    fd => writeEntries(fd, backup),
    tmpPath => verifyWritten(tmpPath, backup.files.length + 1),
  );
  return { path: filePath, counts: backup.counts, files: backup.files.length, missingDocuments: backup.missingDocuments };
}

// Liest eine Sicherung (oder eine einfache apptracker.json) und prüft alles,
// bevor etwas verändert wird. Liefert { state, files, summary }; jede Datei in
// files liefert ihren Inhalt erst bei read().
function parseJson(text) {
  if (typeof text !== "string" || !text.trim()) throw new Error("Die Datei ist leer.");
  try {
    return JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    throw new Error("Die Datei ist keine gültige JSON-Datei.");
  }
}

// loadContent liefert die Bytes eines Dokuments oder null, wenn sie fehlen.
function checkBackup(parsed, loadContent) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Die Datei ist keine Sicherung des Bewerbungs-Cockpits.");
  }

  let rawData;
  let rawFiles = [];
  let createdAt = null;
  let kind;
  if (parsed.format === BACKUP_FORMAT) {
    const version = Number(parsed.formatVersion);
    if (!Number.isInteger(version) || version < 1) throw new Error("Unbekannte Version der Sicherungsdatei.");
    if (version > BACKUP_FORMAT_VERSION) {
      throw new Error("Die Sicherung stammt aus einer neueren Version der App. Bitte die App aktualisieren.");
    }
    rawData = parsed.data;
    rawFiles = Array.isArray(parsed.files) ? parsed.files : [];
    createdAt = typeof parsed.createdAt === "string" ? parsed.createdAt : null;
    kind = "backup";
  } else if (parsed.meta && typeof parsed.meta === "object" && Array.isArray(parsed.applications)) {
    rawData = parsed;
    kind = "database";
  } else {
    throw new Error("Die Datei ist keine Sicherung des Bewerbungs-Cockpits.");
  }

  const report = { droppedRows: 0 };
  const state = stateFromObject(rawData, report);
  const docsById = new Map(allDocuments(state).map(doc => [doc.id, doc]));
  const files = [];
  const seen = new Set();
  for (const entry of rawFiles) {
    if (!entry || typeof entry !== "object") throw new Error("Die Sicherung enthält ungültige Dokumentdaten.");
    const doc = docsById.get(Number(entry.document_id));
    if (!doc || doc.application_id !== Number(entry.application_id) || doc.stored_name !== entry.stored_name) {
      throw new Error("Die Sicherung enthält ein Dokument ohne passenden Eintrag.");
    }
    if (seen.has(doc.id)) throw new Error("Die Sicherung enthält ein Dokument doppelt.");
    seen.add(doc.id);
    // Wirft bei manipulierten Namen wie "../../x.exe" oder verbotenen Endungen.
    resolveDocumentPath(path.resolve("/"), doc.application_id, doc.stored_name);
    const read = () => {
      const buffer = loadContent(entry, doc);
      if (!buffer) throw new Error(`Dokument „${doc.original_name}“: Inhalt fehlt.`);
      if (buffer.length > MAX_DOCUMENT_BYTES) throw new Error(`Dokument „${doc.original_name}“ ist zu groß.`);
      if (typeof entry.sha256 !== "string" || sha256(buffer) !== entry.sha256.toLowerCase()) {
        throw new Error(`Dokument „${doc.original_name}“ ist beschädigt (Prüfsumme stimmt nicht).`);
      }
      return buffer;
    };
    read();
    files.push({ application_id: doc.application_id, stored_name: doc.stored_name, read });
  }

  return {
    state,
    files,
    summary: {
      kind,
      createdAt,
      schemaVersion: SCHEMA_VERSION,
      counts: countsOf(state),
      files: files.length,
      documentsWithoutFile: allDocuments(state).length - files.length,
      droppedRows: report.droppedRows,
    },
  };
}

// Frühere Sicherungen und Datenbankdateien: alles steht in einem JSON-Text.
function parseBackup(text) {
  return checkBackup(parseJson(text), entry => (typeof entry.content === "string" ? Buffer.from(entry.content, "base64") : null));
}

function readZipBackup(filePath) {
  const zip = openZip(filePath);
  const manifest = zip.read(MANIFEST_NAME, MAX_JSON_BYTES);
  const parsed = manifest && parseJson(manifest.toString("utf8"));
  if (parsed?.format !== BACKUP_FORMAT) throw new Error("Die Datei ist keine Sicherung des Bewerbungs-Cockpits.");
  // Der Name kommt aus den schon geprüften Angaben, nie aus dem ZIP selbst.
  return checkBackup(parsed, (_entry, doc) => zip.read(entryName(doc.application_id, doc.stored_name), MAX_DOCUMENT_BYTES));
}

function readBackupFile(filePath) {
  const stat = fs.statSync(filePath);
  if (!stat.isFile()) throw new Error("Keine Datei ausgewählt.");
  if (isZipFile(filePath)) return readZipBackup(filePath);
  if (stat.size > MAX_JSON_BYTES) throw new Error("Die Datei ist zu groß für eine Sicherung.");
  return parseBackup(fs.readFileSync(filePath, "utf8"));
}

function uniqueSibling(base) {
  let candidate = base;
  let n = 1;
  while (fs.existsSync(candidate)) candidate = `${base}-${n++}`;
  return candidate;
}

// Vorher-Stände heißen <Name>.before-restore-<Zeitstempel>. Die ohne
// Zeitstempel aus früheren App-Versionen werden nie verändert oder gelöscht.
const STAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/;

function beforeRestorePath(base, stamp) {
  return `${base}${BEFORE_RESTORE_SUFFIX}-${stamp}`;
}

// Zeitstempel, unter dem noch kein Vorher-Stand liegt.
function freeStamp(bases, now) {
  for (let time = now.getTime(); ; time++) {
    const stamp = new Date(time).toISOString().replace(/[:.]/g, "-");
    if (!bases.some(base => fs.existsSync(beforeRestorePath(base, stamp)))) return stamp;
  }
}

// Zeitstempel der vorhandenen Vorher-Stände zu base, älteste zuerst.
function beforeRestoreStamps(base) {
  const prefix = `${path.basename(base)}${BEFORE_RESTORE_SUFFIX}-`;
  return fs
    .readdirSync(path.dirname(base))
    .filter(name => name.startsWith(prefix))
    .map(name => name.slice(prefix.length))
    .filter(stamp => STAMP_PATTERN.test(stamp))
    .sort();
}

// Behält je die letzten BEFORE_RESTORE_COUNT Vorher-Stände. Datenbankkopien,
// zu denen noch ein Dokumentordner aufgehoben ist, bleiben zusätzlich liegen.
function pruneBeforeRestore(dbPath, documentsDir) {
  const prune = (base, keep) => {
    for (const stamp of beforeRestoreStamps(base)) {
      if (!keep.has(stamp)) fs.rmSync(beforeRestorePath(base, stamp), { recursive: true, force: true });
    }
  };
  const newest = base => beforeRestoreStamps(base).slice(-BEFORE_RESTORE_COUNT);
  const docStamps = newest(documentsDir);
  prune(documentsDir, new Set(docStamps));
  if (dbPath) prune(dbPath, new Set([...newest(dbPath), ...docStamps]));
}

// Beim Wiederherstellen einer reinen Datenbankdatei bleiben die Dokumente
// liegen. Deshalb dürfen die ID-Zähler nicht zurückfallen, sonst landen neue
// Einträge in Ordnern und Dateien neuerer Bewerbungen.
function keepIdCounters(state, current, root) {
  const meta = { ...state.meta };
  for (const key of Object.keys(current.meta).filter(name => /^next\w+Id$/.test(name))) {
    meta[key] = Math.max(Number(meta[key]) || 1, Number(current.meta[key]) || 1);
  }
  const used = idsOnDisk(root);
  meta.nextApplicationId = Math.max(meta.nextApplicationId, used.application + 1);
  meta.nextDocumentId = Math.max(meta.nextDocumentId, used.document + 1);
  return { ...state, meta };
}

// Eine alte Datenbankdatei kann Bewerbungen wieder in den Papierkorb legen, die
// inzwischen zurückgeholt wurden. Mit dem alten Löschdatum würde die
// automatische Leerung bald ihre Dokumente löschen, also läuft die Frist neu.
function keepTrashDates(state, current, now) {
  const active = new Set(current.applications.map(row => row.id));
  const deletedNow = new Map(current.trash.map(entry => [entry.application.id, entry.deleted_at]));
  const trash = state.trash.map(entry => {
    const id = entry.application.id;
    const later = active.has(id) ? now.toISOString() : deletedNow.get(id);
    return later > entry.deleted_at ? { ...entry, deleted_at: later } : entry;
  });
  return { ...state, trash };
}

// Spielt eine mit parseBackup geprüfte Sicherung ein.
// Eine reine Datenbankdatei (z. B. eine .bak-Kopie) enthält keine Dokumente:
// dann werden nur die Daten ersetzt, der Dokumentordner bleibt, wie er ist.
// Bei einer vollständigen Sicherung ist die Reihenfolge so, dass bei einem
// Fehler nichts halb ersetzt ist:
//  1. Dokumente in einen neuen Ordner neben dem Dokumentordner schreiben
//  2. aktuelle Datenbankdatei als Vorher-Stand kopieren
//  3. bisherigen Dokumentordner zum Vorher-Stand umbenennen, neuen Ordner an
//     seine Stelle
//  4. Daten ersetzen und speichern; schlägt das fehl, Ordner zurücktauschen
function restoreBackup(db, documentsDir, parsedBackup) {
  if (!parsedBackup || !parsedBackup.state) throw new Error("Keine geprüfte Sicherung");
  const databaseOnly = parsedBackup.summary?.kind === "database";
  const root = path.resolve(documentsDir);
  const parent = path.dirname(root);
  fs.mkdirSync(parent, { recursive: true });
  const now = typeof db.now === "function" ? db.now() : new Date();
  const stamp = freeStamp([root, ...(db.path ? [db.path] : [])], now);
  let staging = null;
  let previousDocs = null;
  let previousDbCopy = null;
  let swapped = false;
  try {
    if (!databaseOnly) {
      staging = uniqueSibling(`${root}.restore-${stamp}`);
      fs.mkdirSync(staging);
      for (const file of parsedBackup.files) {
        const target = resolveDocumentPath(staging, file.application_id, file.stored_name);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, file.read(), { flag: "wx" });
      }
    }

    if (db.path && fs.existsSync(db.path)) {
      previousDbCopy = beforeRestorePath(db.path, stamp);
      fs.copyFileSync(db.path, previousDbCopy);
    }

    if (!databaseOnly) {
      if (fs.existsSync(root)) {
        const parked = beforeRestorePath(root, stamp);
        fs.renameSync(root, parked);
        previousDocs = parked;
      }
      fs.renameSync(staging, root);
      swapped = true;
    }

    const state = databaseOnly ? keepTrashDates(keepIdCounters(parsedBackup.state, db.state, root), db.state, now) : parsedBackup.state;
    replaceState(db, state);
  } catch (err) {
    try {
      if (swapped) fs.rmSync(root, { recursive: true, force: true });
      else if (staging) fs.rmSync(staging, { recursive: true, force: true });
      if (previousDocs && !fs.existsSync(root)) fs.renameSync(previousDocs, root);
    } catch {
      /* der bisherige Ordner bleibt als Vorher-Stand erhalten */
    }
    // Die Datenbank ist unverändert, die Kopie davon also überflüssig.
    if (previousDbCopy) {
      try {
        fs.rmSync(previousDbCopy, { force: true });
      } catch {
        /* ignore */
      }
    }
    throw err;
  }

  // Ab hier ist die Wiederherstellung erfolgreich.
  try {
    pruneBeforeRestore(db.path, root);
  } catch {
    /* alte Stände bleiben liegen */
  }
  return {
    counts: countsOf(db.state),
    files: parsedBackup.files.length,
    previousDatabase: previousDbCopy,
    previousDocuments: previousDocs,
    documentsKept: databaseOnly,
  };
}

module.exports = {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  createBackup,
  backupFileName,
  writeBackupFile,
  parseBackup,
  readBackupFile,
  restoreBackup,
};
