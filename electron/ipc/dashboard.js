"use strict";

// IPC: Dashboard: Kennzahlen, Monatsziel und Erinnerungen.

const { listApplications, listActivities, getSettings } = require("../../src/domain");
const { computeDashboardStats, dashboardStatsView } = require("../../src/dashboardStats");
const { computeSourceStats } = require("../../src/sourceStats");
const { computeMonthlyGoal, monthlyGoalText } = require("../../src/monthlyGoal");
const { groupReminders, nextSteps } = require("../../src/reminders");
const { applyReminderAction } = require("../../src/reminderActions");
const { CHANNELS } = require("../channels");

function registerDashboardHandlers(handle, { getDb, currentReminders }) {
  // Kennzahlen fürs Dashboard (Review Punkt 10).
  handle.any(CHANNELS.getDashboardStats, () => {
    const applications = getDb() ? listApplications(getDb()) : [];
    // "sources": Auswertung nach Fundstelle und Art (Review F11)
    return { ...dashboardStatsView(computeDashboardStats(applications)), sources: computeSourceStats(applications) };
  });

  // Monatsziel fürs Dashboard: Fortschritt im laufenden Kalendermonat.
  handle.db(CHANNELS.getMonthlyGoal, () => {
    const progress = computeMonthlyGoal(listApplications(getDb()), getSettings(getDb()).monthly_goal);
    return { ...progress, text: monthlyGoalText(progress) };
  });

  // Block "Als Nächstes" im Dashboard; "next" füllt die Spalte "Nächster
  // Schritt" der Bewerbungsliste (B2-2).
  handle.db(CHANNELS.getReminders, () => {
    const settings = getSettings(getDb());
    const next = nextSteps(listApplications(getDb()), listActivities(getDb()), new Date(), {
      followUpDays: settings.follow_up_days,
      upcomingDays: settings.upcoming_days,
    });
    return { ...groupReminders(currentReminders()), upcomingDays: settings.upcoming_days, next };
  });

  // Erinnerung abhaken oder verschieben (Review 2, F1).
  handle.db(CHANNELS.actOnReminder, payload => {
    const { applicationId, action } = payload || {};
    return applyReminderAction(getDb(), applicationId, action);
  });
}

module.exports = { registerDashboardHandlers };
