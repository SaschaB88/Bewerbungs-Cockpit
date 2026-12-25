"use strict";

// Alle anstehenden Erinnerungen aus der Datenbank: Fristen und Termine der
// Bewerbungen, der Abgabetermin des Nachweises (N6) und offene Anträge auf
// Reisekosten (N2). Grundlage für "Als Nächstes" und die Desktop-Benachrichtigung.

const { listApplications, listActivities, listProofSubmissions, getSettings } = require("./domain");
const { collectReminders, compareReminders } = require("./reminders");
const { collectCostRequests } = require("./costRequest");
const { collectProofDeadlines } = require("./proofDeadline");

function currentReminders(db, now = new Date()) {
  if (!db) return [];
  const settings = getSettings(db);
  const applications = listApplications(db);
  const activities = listActivities(db);
  const upcomingDays = settings.upcoming_days;
  return [
    ...collectReminders(applications, activities, now, { followUpDays: settings.follow_up_days, upcomingDays }),
    ...collectProofDeadlines(applications, listProofSubmissions(db), settings.proof_due_day, now, { upcomingDays }),
    ...(settings.cost_reminders_enabled ? collectCostRequests(applications, activities, now) : []),
  ].sort(compareReminders);
}

module.exports = { currentReminders };
