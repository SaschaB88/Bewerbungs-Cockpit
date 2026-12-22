"use strict";

// Aktivitäten zu Bewerbungen.

const { ACTIVITY_TYPE_KEYS, OTHER_ACTIVITY_TYPE, MAX_ACTIVITY_TEXT_LENGTH, toActivityTypeKey, activityTypeLabel } = require("../activityTypes");
const { PREP_TYPE, parsePrep, clonePrep, samePrep } = require("../interviewPrep.mjs");
const { ACTIVITY_TEXT_FIELDS } = require("../storage/rows");
const { nextId } = require("../storage/integrity");
const { persist, ensureJsonDb } = require("../storage/database");
const { hasOwn, toPositiveNumber } = require("./common");

// Prüft einen Aktivitätstyp aus Formular/IPC. Akzeptiert Schlüssel und
// deutsche Bezeichnungen, liefert immer den Schlüssel.
function parseActivityType(value) {
  const key = toActivityTypeKey(value);
  if (!key) {
    const shown = typeof value === "string" ? value.trim() : value;
    throw new Error(`Invalid activity type '${shown}'. Allowed: ${ACTIVITY_TYPE_KEYS.join(", ")}`);
  }
  return key;
}

// Wert eines optionalen Aktivitäts-Textfelds aus Formular/IPC.
function parseActivityText(value, name) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new Error(`Invalid '${name}'`);
  const trimmed = value.trim();
  if (trimmed.length > MAX_ACTIVITY_TEXT_LENGTH) {
    throw new Error(`'${name}' is too long (max. ${MAX_ACTIVITY_TEXT_LENGTH} characters)`);
  }
  return trimmed || null;
}

// Eingabe für type_detail: typeDetail oder type_detail.
function activityDetailInput(input) {
  return Object.prototype.hasOwnProperty.call(input, "typeDetail") ? input.typeDetail : input.type_detail;
}

function hasActivityDetailInput(input) {
  return Object.prototype.hasOwnProperty.call(input, "typeDetail") || Object.prototype.hasOwnProperty.call(input, "type_detail");
}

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
  return db.state.activities
    .slice()
    .sort((a, b) => {
      if (a.date === b.date) return b.id - a.id;
      if (!a.date) return 1;
      if (!b.date) return -1;
      return new Date(b.date) - new Date(a.date);
    })
    .map(activity => {
      const application = db.state.applications.find(app => app.id === activity.application_id);
      return {
        ...activityView(activity),
        application_company: application ? application.company : null,
        application_role: application ? (application.role ?? null) : null,
      };
    });
}

function createActivity(db, input = {}) {
  ensureJsonDb(db);
  const applicationId = toPositiveNumber(input.applicationId ?? input.application_id);
  if (!applicationId) throw new Error("'applicationId' is required");
  const application = db.state.applications.find(app => app.id === applicationId);
  if (!application) throw new Error("Application not found");
  if (typeof input.type !== "string" || !input.type.trim()) throw new Error("'type' is required");
  const type = parseActivityType(input.type);
  const typeDetail = parseActivityText(activityDetailInput(input), "type_detail");
  const texts = {};
  for (const name of ACTIVITY_TEXT_FIELDS) texts[name] = parseActivityText(input[name], name);
  const dateRaw = typeof input.date === "string" ? input.date.trim() : "";
  if (dateRaw) {
    const parsed = new Date(dateRaw);
    if (Number.isNaN(parsed.valueOf())) throw new Error("Invalid date");
  }
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";
  const prep = hasOwn(input, "prep") ? parsePrep(input.prep) : null;
  if (prep && type !== PREP_TYPE) throw new Error("Interview preparation is only available for interviews");
  const id = nextId(db.state, "Activity");
  db.state.activities.push({
    id,
    application_id: applicationId,
    type,
    type_detail: type === OTHER_ACTIVITY_TYPE ? typeDetail : null,
    date: dateRaw ? new Date(dateRaw).toISOString() : null,
    notes: notes || null,
    ...texts,
    prep,
    created_at: new Date().toISOString(),
  });
  persist(db);
  return { id, changes: 1 };
}

function updateActivity(db, id, patch = {}) {
  ensureJsonDb(db);
  const activityId = Number(id);
  if (!Number.isFinite(activityId) || activityId <= 0) throw new Error("Invalid id");
  const activity = db.state.activities.find(row => row.id === activityId);
  if (!activity) return { changes: 0 };
  let changed = false;
  if (Object.prototype.hasOwnProperty.call(patch, "applicationId") || Object.prototype.hasOwnProperty.call(patch, "application_id")) {
    const raw = patch.applicationId ?? patch.application_id;
    const applicationId = toPositiveNumber(raw);
    if (!applicationId) throw new Error("Invalid applicationId");
    const application = db.state.applications.find(app => app.id === applicationId);
    if (!application) throw new Error("Application not found");
    if (applicationId !== activity.application_id) {
      activity.application_id = applicationId;
      changed = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "type")) {
    if (typeof patch.type !== "string" || !patch.type.trim()) throw new Error("'type' cannot be empty");
    const type = parseActivityType(patch.type);
    if (type !== activity.type) {
      activity.type = type;
      changed = true;
    }
  }
  // Eigene Bezeichnung gibt es nur bei "Sonstiges"; ein Wechsel auf einen
  // anderen Typ leert sie.
  let nextDetail = activity.type_detail;
  if (hasActivityDetailInput(patch)) nextDetail = parseActivityText(activityDetailInput(patch), "type_detail");
  if (activity.type !== OTHER_ACTIVITY_TYPE) nextDetail = null;
  if (nextDetail !== activity.type_detail) {
    activity.type_detail = nextDetail;
    changed = true;
  }
  for (const name of ACTIVITY_TEXT_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(patch, name)) continue;
    const next = parseActivityText(patch[name], name);
    if (next !== activity[name]) {
      activity[name] = next;
      changed = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "date")) {
    const dateRaw = typeof patch.date === "string" ? patch.date.trim() : "";
    if (dateRaw) {
      const parsed = new Date(dateRaw);
      if (Number.isNaN(parsed.valueOf())) throw new Error("Invalid date");
      const iso = parsed.toISOString();
      if (iso !== activity.date) {
        activity.date = iso;
        changed = true;
      }
    } else {
      if (activity.date !== null) {
        activity.date = null;
        changed = true;
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "notes")) {
    const notes = typeof patch.notes === "string" ? patch.notes.trim() : "";
    const next = notes || null;
    if (next !== activity.notes) {
      activity.notes = next;
      changed = true;
    }
  }
  // Gesprächsvorbereitung (F12): nur bei Vorstellungsgesprächen. Ein späterer
  // Typwechsel lässt bereits Eingetragenes bestehen (nichts geht verloren).
  if (Object.prototype.hasOwnProperty.call(patch, "prep")) {
    const next = parsePrep(patch.prep);
    if (next && activity.type !== PREP_TYPE) throw new Error("Interview preparation is only available for interviews");
    if (!samePrep(next, activity.prep)) {
      activity.prep = next;
      changed = true;
    }
  }
  if (!changed) return { changes: 0 };
  persist(db);
  return { changes: 1 };
}

function deleteActivity(db, id) {
  ensureJsonDb(db);
  const activityId = Number(id);
  if (!Number.isFinite(activityId) || activityId <= 0) throw new Error("Invalid id");
  const before = db.state.activities.length;
  db.state.activities = db.state.activities.filter(row => row.id !== activityId);
  if (before === db.state.activities.length) {
    return { changes: 0 };
  }
  persist(db);
  return { changes: 1 };
}

module.exports = { activityView, copyActivity, listActivities, createActivity, updateActivity, deleteActivity };
