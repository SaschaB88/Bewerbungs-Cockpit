"use strict";

// Zeitpläne: Erinnerungen (Review Punkt 9) und automatische Sicherung (F4),
// jeweils nach dem Laden des Fensters und danach stündlich.

const { app } = require("electron");
const { listApplications, listActivities, getSettings } = require("../src/domain");
const { collectReminders } = require("../src/reminders");
const autoBackup = require("../src/autoBackup");

// Stündlich deckt auch den Tageswechsel bei laufender App ab.
const CHECK_MS = 60 * 60 * 1000;

function currentReminders(db) {
  if (!db) return [];
  const settings = getSettings(db);
  return collectReminders(listApplications(db), listActivities(db), new Date(), {
    followUpDays: settings.follow_up_days,
    upcomingDays: settings.upcoming_days,
  });
}

// Sichert, wenn fällig, und meldet das Ergebnis.
function runAutoBackupIfDue({ db, documentsDir }, report) {
  if (!db || !documentsDir) return;
  try {
    const userData = app.getPath("userData");
    const res = autoBackup.runIfDue({ db, documentsDir, userDataDir: userData, config: autoBackup.loadConfig(userData) });
    if (res) report(res);
  } catch (err) {
    console.error("Automatische Sicherung:", err && err.message ? err.message : err);
  }
}

// Die Timer halten die App nicht am Leben (unref).
function every(task) {
  const timer = setInterval(task, CHECK_MS);
  if (typeof timer.unref === "function") timer.unref();
}

function startSchedules(win, { remind, backup }) {
  win.webContents.once("did-finish-load", remind);
  win.webContents.once("did-finish-load", backup);
  every(backup);
  every(remind);
}

module.exports = { currentReminders, runAutoBackupIfDue, startSchedules };
