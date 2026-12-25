"use strict";

// Erinnerung "Reisekosten beantragen" (N2): Reisekosten zum Vorstellungsgespräch
// übernimmt das Amt aus dem Vermittlungsbudget (§ 44 SGB III) nur, wenn der
// Antrag vor dem Gespräch und vor dem Entstehen der Kosten gestellt ist. Die
// Erinnerung erscheint deshalb, sobald ein Termin eingetragen ist, und nicht erst
// innerhalb der Vorschau von "Als Nächstes".
//
// Sie endet mit dem Vermerk an der Aktivität (cost_request) oder mit dem Termin.
//
// Rein (kein Electron), damit testbar.

const { localDayString } = require("./applicationFields");
const { COST_REQUEST_TYPES } = require("./expenses.mjs");
const { safeHttpUrl } = require("./httpUrl.mjs");
const { KIND_LABELS, daysUntil, isOpen, relativeDayText } = require("./reminders");

// Ein Link als Ort heißt Videocall: keine Fahrt.
function needsRequest(activity) {
  return Boolean(activity.date) && COST_REQUEST_TYPES.includes(activity.type) && !activity.cost_request && !safeHttpUrl(activity.location);
}

function collectCostRequests(applications, activities, now = new Date()) {
  const apps = new Map(applications.map(app => [app.id, app]));
  const items = [];
  for (const activity of activities) {
    const app = apps.get(activity.application_id);
    if (!isOpen(app) || !needsRequest(activity)) continue;
    const at = new Date(activity.date);
    if (!(at > now)) continue;
    const day = localDayString(at);
    const days = daysUntil(day, now);
    items.push({
      key: `cost_request:${activity.id}:${at.toISOString()}`,
      kind: "cost_request",
      label: KIND_LABELS.cost_request,
      bucket: "request",
      day,
      days,
      when: relativeDayText(days),
      at: at.toISOString(),
      time: null,
      application_id: app.id,
      company: app.company || "",
      role: app.role || null,
      activity_id: activity.id,
      title: activity.type_label,
    });
  }
  return items;
}

module.exports = { collectCostRequests };
