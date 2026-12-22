"use strict";

// IPC: Aktivitäten und ihr Export als Kalenderdatei.

const fs = require("node:fs");
const { listActivities, createActivity, updateActivity, deleteActivity, getActivityTypeOptions, getApplicationFull, getSettings } = require("../../src/domain");
const { buildIcs, icsFileName } = require("../../src/reminders");
const { chooseSavePath } = require("./dialogs");
const { splitId } = require("./handle");
const { CHANNELS } = require("../channels");

// Termin (Aktivität mit Datum) als .ics-Datei speichern, z. B. für ein
// Vorstellungsgespräch im Kalender.
async function exportActivityIcs(db, activityId, event) {
  const id = Number(activityId);
  const activity = listActivities(db).find(a => a.id === id);
  if (!activity) throw new Error("Aktivität nicht gefunden");
  if (!activity.date) throw new Error("Die Aktivität hat kein Datum");
  const full = getApplicationFull(db, activity.application_id);
  const application = full ? full.application : null;
  const ics = buildIcs(activity, application, new Date(), getSettings(db).event_minutes);
  const filePath = await chooseSavePath(event, icsFileName(activity, application), {
    title: "Termin als Kalenderdatei speichern",
    filters: [{ name: "Kalenderdatei", extensions: ["ics"] }],
  });
  if (!filePath) return { ok: false, reason: "canceled" };
  fs.writeFileSync(filePath, ics, "utf8");
  return { ok: true, path: filePath };
}

function registerActivityHandlers(handle, { getDb }) {
  handle.any(CHANNELS.getActivityTypeOptions, () => getActivityTypeOptions());
  handle.db(CHANNELS.listActivities, () => listActivities(getDb()));
  handle.db(CHANNELS.createActivity, payload => createActivity(getDb(), payload || {}));
  handle.db(CHANNELS.updateActivity, payload => {
    const { id, patch } = splitId(payload);
    return updateActivity(getDb(), id, patch);
  });
  handle.db(CHANNELS.deleteActivity, id => deleteActivity(getDb(), id));
  handle.db(CHANNELS.exportActivityIcs, (activityId, event) => exportActivityIcs(getDb(), activityId, event));
}

module.exports = { registerActivityHandlers };
