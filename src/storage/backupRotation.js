"use strict";

// Sicherungskopien neben der Datenbankdatei (.bak1-5, täglich, wöchentlich).

const fs = require("node:fs");
const path = require("node:path");
const { renameWithRetry } = require("./atomicFile");
const { parseStateFile } = require("./schema");

const BACKUP_COUNT = 5;

// Zeitbasierte Backups (zusätzlich zur Rotation pro Sitzung): je eine Kopie pro
// Kalendertag für die letzten 7 Tage und eine pro Kalenderwoche für 4 Wochen.
const DAILY_BACKUP_COUNT = 7;

const WEEKLY_BACKUP_COUNT = 4;

/**
 * @param {string} filePath
 * @param {number} index
 */
function backupPath(filePath, index) {
  return `${filePath}.bak${index}`;
}

// Alle zeitbasierten Backups (täglich und wöchentlich), jüngste zuerst.
/**
 * @param {string} filePath
 * @returns {string[]}
 */
function listTimedBackups(filePath) {
  const dir = path.dirname(filePath);
  const base = path.basename(filePath);
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  // Erst die Tagesbackups (jüngste zuerst), dann die Wochenbackups.
  /** @type {string[]} */
  const out = [];
  for (const kind of ["daily", "weekly"]) {
    const prefix = `${base}.${kind}-`;
    names
      .filter(n => n.startsWith(prefix))
      .sort()
      .reverse()
      .forEach(n => out.push(path.join(dir, n)));
  }
  return out;
}

// Rotiert die Backups: .bak1 ist das jüngste, .bak{BACKUP_COUNT} das älteste.
// Nur eine gültige Hauptdatei wird übernommen, damit kaputte Stände nie ein
// gutes Backup verdrängen. Scheitert ein Schritt (z. B. gesperrte Datei),
// werden die vorherigen zurückgenommen, damit die Reihe nicht ausdünnt.
/** @param {string} filePath */
function rotateBackups(filePath) {
  if (!fs.existsSync(filePath)) return;
  try {
    parseStateFile(filePath);
  } catch {
    return;
  }
  const oldest = backupPath(filePath, BACKUP_COUNT);
  const parked = `${oldest}.rotating`;
  /** @type {[string, string][]} */
  const done = [];
  /**
   * @param {string} from
   * @param {string} to
   */
  const move = (from, to) => {
    if (!fs.existsSync(from)) return;
    renameWithRetry(from, to);
    done.push([from, to]);
  };
  try {
    move(oldest, parked);
    for (let i = BACKUP_COUNT - 1; i >= 1; i--) move(backupPath(filePath, i), backupPath(filePath, i + 1));
    fs.copyFileSync(filePath, backupPath(filePath, 1));
  } catch (err) {
    for (const [from, to] of done.reverse()) {
      try {
        renameWithRetry(to, from);
      } catch {
        /* bleibt unter dem neuen Namen */
      }
    }
    throw err;
  }
  try {
    fs.rmSync(parked, { force: true });
  } catch {
    /* ignore */
  }
}

/** @param {number} n */
function pad2(n) {
  return String(n).padStart(2, "0");
}

/** @param {Date} date */
function dayKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

// ISO-8601-Kalenderwoche (Montag als Wochenbeginn), z. B. "2026-W49".
/** @param {Date} date */
function isoWeekKey(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${pad2(week)}`;
}

/**
 * @param {string} filePath
 * @param {string} key
 */
function dailyBackupPath(filePath, key) {
  return `${filePath}.daily-${key}`;
}

/**
 * @param {string} filePath
 * @param {string} key
 */
function weeklyBackupPath(filePath, key) {
  return `${filePath}.weekly-${key}`;
}

/**
 * @param {string} filePath
 * @param {"daily" | "weekly"} kind
 * @param {number} keep
 */
function pruneTimedBackups(filePath, kind, keep) {
  const dir = path.dirname(filePath);
  const prefix = `${path.basename(filePath)}.${kind}-`;
  let names;
  try {
    names = fs
      .readdirSync(dir)
      .filter(n => n.startsWith(prefix))
      .sort();
  } catch {
    return;
  }
  // Die Namen enthalten das Datum und sortieren daher chronologisch.
  for (const name of names.slice(0, Math.max(0, names.length - keep))) {
    fs.rmSync(path.join(dir, name), { force: true });
  }
}

// Legt (höchstens einmal pro Tag bzw. Woche) Kopien des letzten gültigen
// Stands an. Läuft die App wochenlang, entstehen so trotzdem ältere Backups,
// und mehrere Neustarts am selben Tag verdrängen sie nicht.
/**
 * @param {string} filePath
 * @param {Date} now
 */
function ensureTimedBackups(filePath, now) {
  if (!fs.existsSync(filePath)) return;
  const daily = dailyBackupPath(filePath, dayKey(now));
  const weekly = weeklyBackupPath(filePath, isoWeekKey(now));
  if (fs.existsSync(daily) && fs.existsSync(weekly)) return;
  try {
    parseStateFile(filePath);
  } catch {
    return;
  }
  if (!fs.existsSync(daily)) fs.copyFileSync(filePath, daily);
  if (!fs.existsSync(weekly)) fs.copyFileSync(filePath, weekly);
  pruneTimedBackups(filePath, "daily", DAILY_BACKUP_COUNT);
  pruneTimedBackups(filePath, "weekly", WEEKLY_BACKUP_COUNT);
}

module.exports = { BACKUP_COUNT, DAILY_BACKUP_COUNT, WEEKLY_BACKUP_COUNT, backupPath, listTimedBackups, rotateBackups, dayKey, ensureTimedBackups };
