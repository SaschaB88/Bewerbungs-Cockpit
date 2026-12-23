"use strict";

// Aktivitäten zu Bewerbungen.

const { activityTypeLabel } = require("../activityTypes");
const { clonePrep, samePrep } = require("../interviewPrep.mjs");
const { nextId } = require("../storage/integrity");
const { persist, ensureJsonDb } = require("../storage/database");
const { requireId } = require("../shared/input");
const { indexById } = require("./common");
const { parseNewActivity, parseActivityPatch } = require("./input/activities");

function activityView(row) {
  return { ...row, type_label: activityTypeLabel(row) };
}

// Kopie ohne gemeinsame Referenzen, damit Aufrufer den Zustand nicht
// versehentlich verändern.
function copyActivity(row) {
  return { ...row, prep: clonePrep(row.prep) };
}

function listActivities(db) {
  ensureJsonDb(db);
  const applications = indexById(db.state.applications);
  return db.state.activities
    .slice()
    .sort((a, b) => {
      if (a.date === b.date) return b.id - a.id;
      if (!a.date) return 1;
      if (!b.date) return -1;
      return new Date(b.date) - new Date(a.date);
    })
    .map(activity => {
      const application = applications.get(activity.application_id);
      return {
        ...activityView(activity),
        application_company: application ? application.company : null,
        application_role: application ? (application.role ?? null) : null,
      };
    });
}

function createActivity(db, input = {}) {
  ensureJsonDb(db);
  const fields = parseNewActivity(db.state, input);
  const id = nextId(db.state, "Activity");
  db.state.activities.push({ id, ...fields, created_at: new Date().toISOString() });
  persist(db);
  return { id, changes: 1 };
}

function updateActivity(db, id, patch = {}) {
  ensureJsonDb(db);
  const activityId = requireId(id);
  const activity = db.state.activities.find(row => row.id === activityId);
  if (!activity) return { changes: 0 };
  const next = parseActivityPatch(db.state, activity, patch);
  let changed = false;
  for (const [name, value] of Object.entries(next)) {
    const same = name === "prep" ? samePrep(value, activity.prep) : value === activity[name];
    if (same) continue;
    activity[name] = value;
    changed = true;
  }
  if (!changed) return { changes: 0 };
  persist(db);
  return { changes: 1 };
}

function deleteActivity(db, id) {
  ensureJsonDb(db);
  const activityId = requireId(id);
  const before = db.state.activities.length;
  db.state.activities = db.state.activities.filter(row => row.id !== activityId);
  if (before === db.state.activities.length) {
    return { changes: 0 };
  }
  persist(db);
  return { changes: 1 };
}

module.exports = { activityView, copyActivity, listActivities, createActivity, updateActivity, deleteActivity };
