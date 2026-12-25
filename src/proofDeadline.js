"use strict";

// Abgabetermin für den Nachweis (N6): An einem festen Tag im Monat (Einstellung
// proof_due_day, z. B. 5) ist der Nachweis für den Vormonat fällig. Daraus
// entstehen Einträge für "Als Nächstes" und die Desktop-Benachrichtigung.
//
// Die App weiß nur, ob ein Nachweis erstellt (exportiert) wurde, nicht ob er
// abgegeben ist. Mit dem Export gilt der Termin deshalb als erledigt.
//
// Rein (kein Electron), damit testbar.

const { localDayString } = require("./applicationFields");
const { monthPeriod } = require("./proofExport");
const { monthLabel, checkProofMonth } = require("./proofHistory");
const { UPCOMING_DAYS, KIND_LABELS, bucketFor, daysUntil, relativeDayText } = require("./reminders");

const STATE_NOTES = Object.freeze({
  missing: "noch nicht erstellt",
  outdated: "nicht mehr aktuell",
  empty: "noch keine Bewerbungen eingetragen",
});

// Abgabetermin im Monat nach dem Monat, der `offset` Monate von `now` entfernt
// ist. In kürzeren Monaten zählt der letzte Tag (31 -> 30.11.).
function dueDay(dayOfMonth, now, offset) {
  const lastDay = new Date(now.getFullYear(), now.getMonth() + offset + 2, 0).getDate();
  return localDayString(new Date(now.getFullYear(), now.getMonth() + offset + 1, Math.min(dayOfMonth, lastDay)));
}

// Offene Abgabetermine in derselben Form wie die Einträge aus reminders.js
// (application_id ist null, dafür period mit dem Monat des Nachweises).
// - Der laufende Monat zählt mit: Bei Termin am 1. käme die Vorschau sonst zu spät.
// - Von den verstrichenen Terminen zählt nur der letzte; ältere Monate nennt
//   der Dashboard-Hinweis "Nachweis".
// - Überfällig ist nur ein fehlender Nachweis. Ohne Bewerbungen gibt es nichts
//   zu exportieren, und bei einem veralteten Nachweis wurde schon einer
//   erstellt; beides ließe sich sonst nicht oder nur schwer abstellen.
function collectProofDeadlines(applications, submissions, dayOfMonth, now = new Date(), { upcomingDays = UPCOMING_DAYS } = {}) {
  if (!dayOfMonth) return [];
  const items = [];
  for (const offset of [0, -1, -2]) {
    const day = dueDay(dayOfMonth, now, offset);
    const days = daysUntil(day, now);
    const period = monthPeriod(now, offset);
    const { state } = checkProofMonth(applications, submissions, period);
    const bucket = bucketFor(days, upcomingDays);
    if (bucket && state !== "done" && (days >= 0 || state === "missing")) {
      items.push({
        key: `proof:${period.from}:${day}`,
        kind: "proof",
        label: KIND_LABELS.proof,
        bucket,
        day,
        days,
        when: days < 0 ? `fällig ${relativeDayText(days)}` : relativeDayText(days),
        at: null,
        time: null,
        application_id: null,
        company: "",
        role: null,
        activity_id: null,
        title: `Nachweis für ${monthLabel(period.from, now)}`,
        note: STATE_NOTES[state],
        period,
      });
    }
    if (days < 0) break;
  }
  return items;
}

module.exports = { collectProofDeadlines };
