"use strict";

// Automatische Sicherung in einen eigenen Ordner (Review 2, F4).
//
// Die .bak1-5-Kopien und die Tagesbackups liegen auf derselben Platte wie die
// Daten. Diese Sicherung schreibt die vollständige Sicherungsdatei (createBackup
// aus backup.js, inkl. Dokumente) zusätzlich in einen vom Nutzer gewählten
// Ordner, z. B. OneDrive, USB-Stick oder NAS.
//
// Die Einstellung steht bewusst NICHT in apptracker.json: Der Pfad gilt nur für
// diesen Rechner und soll weder in einer Sicherung noch nach einer
// Wiederherstellung auf einem anderen Rechner auftauchen. Sie liegt in
// <userData>/auto-backup.json, zusammen mit dem Ergebnis des letzten Laufs.
//
// Dateinamen: Bewerbungs-Cockpit-Auto_<YYYY-MM-DD>.json. Aufgeräumt werden
// ausschließlich Dateien, die genau diesem Muster entsprechen; alles andere im
// Zielordner (auch manuelle Sicherungen) bleibt unberührt.

const fs = require("node:fs");
const path = require("node:path");
const { createBackup, writeBackupFile } = require("./backup");
const { localDayString } = require("./applicationFields");

const CONFIG_FILE = "auto-backup.json";
const INTERVALS = Object.freeze(["daily", "weekly"]);
const INTERVAL_DAYS = Object.freeze({ daily: 1, weekly: 7 });
const DEFAULT_KEEP = 7;
const MIN_KEEP = 1;
const MAX_KEEP = 99;
const FILE_PREFIX = "Bewerbungs-Cockpit-Auto_";
const FILE_PATTERN = /^Bewerbungs-Cockpit-Auto_\d{4}-\d{2}-\d{2}\.json$/;

function defaultConfig() {
  return {
    enabled: false,
    folder: null,
    interval: "daily",
    keep: DEFAULT_KEEP,
    // Ergebnis des letzten Laufs (nur vom Programm gesetzt).
    lastSuccessAt: null, // ISO-Zeitstempel
    lastAttemptAt: null,
    lastError: null,
    lastFile: null,
  };
}

function parseKeep(value) {
  const n = typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value.trim()) : value;
  if (!Number.isInteger(n) || n < MIN_KEEP || n > MAX_KEEP) return undefined;
  return n;
}

function validTimestamp(value) {
  return typeof value === "string" && !Number.isNaN(new Date(value).valueOf()) ? value : null;
}

// Macht aus beliebigem Dateiinhalt eine gültige Konfiguration.
function normalizeConfig(raw) {
  const base = defaultConfig();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const keep = parseKeep(raw.keep);
  return {
    enabled: raw.enabled === true,
    folder: typeof raw.folder === "string" && raw.folder.trim() && path.isAbsolute(raw.folder) ? raw.folder : null,
    interval: INTERVALS.includes(raw.interval) ? raw.interval : base.interval,
    keep: keep === undefined ? DEFAULT_KEEP : keep,
    lastSuccessAt: validTimestamp(raw.lastSuccessAt),
    lastAttemptAt: validTimestamp(raw.lastAttemptAt),
    lastError: typeof raw.lastError === "string" && raw.lastError ? raw.lastError : null,
    lastFile: typeof raw.lastFile === "string" && raw.lastFile ? raw.lastFile : null,
  };
}

function configPath(userDataDir) {
  return path.join(userDataDir, CONFIG_FILE);
}

function loadConfig(userDataDir) {
  try {
    return normalizeConfig(JSON.parse(fs.readFileSync(configPath(userDataDir), "utf8")));
  } catch {
    return defaultConfig();
  }
}

function saveConfig(userDataDir, config) {
  const file = configPath(userDataDir);
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  try {
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(normalizeConfig(config), null, 2), "utf8");
    fs.renameSync(tmp, file);
  } catch (err) {
    try { fs.rmSync(tmp, { force: true }); } catch { /* ignore */ }
    throw err;
  }
}

// Übernimmt Änderungen aus der Oberfläche. Der Ordner ist absichtlich nicht
// dabei: er wird nur über den Ordner-Dialog des Main-Prozesses gesetzt.
function applySettingsPatch(config, patch) {
  if (!patch || typeof patch !== "object") throw new Error("Invalid settings");
  const next = { ...config };
  if (Object.prototype.hasOwnProperty.call(patch, "enabled")) {
    if (typeof patch.enabled !== "boolean") throw new Error("Invalid value for 'enabled'");
    next.enabled = patch.enabled;
  }
  if (Object.prototype.hasOwnProperty.call(patch, "interval")) {
    if (!INTERVALS.includes(patch.interval)) throw new Error("Invalid value for 'interval'");
    next.interval = patch.interval;
  }
  if (Object.prototype.hasOwnProperty.call(patch, "keep")) {
    const keep = parseKeep(patch.keep);
    if (keep === undefined) throw new Error(`Die Anzahl muss eine ganze Zahl zwischen ${MIN_KEEP} und ${MAX_KEEP} sein.`);
    next.keep = keep;
  }
  if (next.enabled && !next.folder) throw new Error("Bitte zuerst einen Zielordner wählen.");
  return next;
}

// Prüft, ob der Ordner existiert, ein Ordner ist und beschreibbar ist.
function checkFolder(folder) {
  if (typeof folder !== "string" || !folder || !path.isAbsolute(folder)) {
    throw new Error("Der Zielordner ist ungültig.");
  }
  let stat;
  try {
    stat = fs.statSync(folder);
  } catch {
    throw new Error("Der Zielordner ist nicht erreichbar (nicht vorhanden oder Laufwerk nicht angeschlossen).");
  }
  if (!stat.isDirectory()) throw new Error("Der gewählte Pfad ist kein Ordner.");
  const probe = path.join(folder, `.bc-schreibtest-${process.pid}-${Date.now()}`);
  try {
    fs.writeFileSync(probe, "");
    fs.rmSync(probe, { force: true });
  } catch {
    throw new Error("In den Zielordner kann nicht geschrieben werden.");
  }
}

function autoBackupFileName(now = new Date()) {
  return `${FILE_PREFIX}${localDayString(now)}.json`;
}

function isAutoBackupFile(name) {
  return FILE_PATTERN.test(name);
}

// Eigene Sicherungen im Ordner, neueste zuerst (der Tag steht im Namen).
function listAutoBackups(folder) {
  let entries;
  try {
    entries = fs.readdirSync(folder, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter(e => e.isFile() && isAutoBackupFile(e.name))
    .map(e => e.name)
    .sort()
    .reverse();
}

// Behält die jüngsten `keep` Stände und löscht ältere. Fasst nur Dateien mit
// dem eigenen Namensmuster an. Liefert die gelöschten Namen.
function pruneAutoBackups(folder, keep) {
  const n = parseKeep(keep);
  if (n === undefined) return [];
  const removed = [];
  for (const name of listAutoBackups(folder).slice(n)) {
    try {
      fs.rmSync(path.join(folder, name), { force: true });
      removed.push(name);
    } catch { /* bleibt liegen, kein Abbruch */ }
  }
  return removed;
}

// Anzahl der Kalendertage zwischen zwei Zeitpunkten (lokale Tage).
function dayDiff(from, to) {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86400000);
}

// Ist eine Sicherung fällig? Täglich: letzter Erfolg war nicht heute.
// Wöchentlich: mindestens 7 Kalendertage her. Ohne bisherigen Erfolg: fällig.
function isDue(config, now = new Date()) {
  if (!config || !config.enabled || !config.folder) return false;
  if (!config.lastSuccessAt) return true;
  const last = new Date(config.lastSuccessAt);
  if (Number.isNaN(last.valueOf())) return true;
  const days = dayDiff(last, now);
  // Uhr zurückgestellt: lieber neu sichern als ewig warten.
  if (days < 0) return true;
  return days >= INTERVAL_DAYS[config.interval];
}

// Führt eine Sicherung aus, ohne zu prüfen, ob sie fällig ist. Fehler werfen
// nicht, sondern landen in lastError (die Konfiguration wird gespeichert).
// Liefert { ok, config, file?, removed?, error? }.
function performAutoBackup({ db, documentsDir, userDataDir, config, now = new Date() }) {
  const attempt = { ...config, lastAttemptAt: now.toISOString() };
  try {
    checkFolder(config.folder);
    const target = path.join(config.folder, autoBackupFileName(now));
    writeBackupFile(target, createBackup(db, documentsDir, now));
    const removed = pruneAutoBackups(config.folder, config.keep);
    const done = { ...attempt, lastSuccessAt: now.toISOString(), lastError: null, lastFile: target };
    saveConfig(userDataDir, done);
    return { ok: true, config: done, file: target, removed };
  } catch (err) {
    const message = err && err.message ? err.message : String(err);
    const failed = { ...attempt, lastError: message };
    try { saveConfig(userDataDir, failed); } catch { /* Fehler bleibt im Rückgabewert */ }
    return { ok: false, config: failed, error: message };
  }
}

// Sichert nur, wenn fällig. Liefert null, wenn nichts zu tun war.
function runIfDue(opts) {
  if (!isDue(opts.config, opts.now || new Date())) return null;
  return performAutoBackup(opts);
}

// Sicht für die Oberfläche: Konfiguration plus Zahl der Stände im Ordner.
function describeAutoBackup(config) {
  return {
    enabled: config.enabled,
    folder: config.folder,
    interval: config.interval,
    keep: config.keep,
    lastSuccessAt: config.lastSuccessAt,
    lastAttemptAt: config.lastAttemptAt,
    lastError: config.lastError,
    lastFile: config.lastFile,
    existing: config.folder ? listAutoBackups(config.folder).length : 0,
  };
}

module.exports = {
  CONFIG_FILE,
  INTERVALS,
  DEFAULT_KEEP,
  MIN_KEEP,
  MAX_KEEP,
  defaultConfig,
  normalizeConfig,
  loadConfig,
  saveConfig,
  applySettingsPatch,
  checkFolder,
  autoBackupFileName,
  isAutoBackupFile,
  listAutoBackups,
  pruneAutoBackups,
  isDue,
  performAutoBackup,
  runIfDue,
  describeAutoBackup,
};
