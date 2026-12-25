"use strict";

// Eingabeprüfung: Aktivitäten. Liefert die geprüften Werte, ändert nichts.

const { ACTIVITY_TYPE_KEYS, OTHER_ACTIVITY_TYPE, MAX_ACTIVITY_TEXT_LENGTH, toActivityTypeKey } = require("../../activityTypes");
const { PREP_TYPE, parsePrep } = require("../../interviewPrep.mjs");
const { COST_REQUEST_OPTIONS, isOption } = require("../../expenses.mjs");
const { ACTIVITY_TEXT_FIELDS } = require("../../storage/rows");
const { hasOwn, hasAny, trimmedText, toPositiveNumber } = require("../../shared/input");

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
  return hasOwn(input, "typeDetail") ? input.typeDetail : input.type_detail;
}

// Zeitpunkt als ISO-Text, null bei leerer Angabe.
function parseActivityDate(value) {
  const raw = trimmedText(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.valueOf())) throw new Error("Invalid date");
  return parsed.toISOString();
}

// Gesprächsvorbereitung (F12): nur bei Vorstellungsgesprächen.
function parseActivityPrep(value, type) {
  const prep = parsePrep(value);
  if (prep && type !== PREP_TYPE) throw new Error("Interview preparation is only available for interviews");
  return prep;
}

// Vermerk zum Reisekosten-Antrag (N2), null = offen.
function parseCostRequest(value) {
  if (value === null || value === undefined || value === "") return null;
  if (!isOption(COST_REQUEST_OPTIONS, value)) throw new Error("Invalid value for 'cost_request'");
  return value;
}

function requireApplication(state, id) {
  if (!state.applications.some(app => app.id === id)) throw new Error("Application not found");
  return id;
}

// Felder einer neuen Aktivität.
function parseNewActivity(state, input) {
  const applicationId = toPositiveNumber(input.applicationId ?? input.application_id);
  if (!applicationId) throw new Error("'applicationId' is required");
  requireApplication(state, applicationId);
  if (!trimmedText(input.type)) throw new Error("'type' is required");
  const type = parseActivityType(input.type);
  const typeDetail = parseActivityText(activityDetailInput(input), "type_detail");
  const texts = {};
  for (const name of ACTIVITY_TEXT_FIELDS) texts[name] = parseActivityText(input[name], name);
  const date = parseActivityDate(input.date);
  const notes = trimmedText(input.notes);
  const prep = hasOwn(input, "prep") ? parseActivityPrep(input.prep, type) : null;
  return {
    application_id: applicationId,
    type,
    type_detail: type === OTHER_ACTIVITY_TYPE ? typeDetail : null,
    date,
    notes: notes || null,
    ...texts,
    prep,
    cost_request: parseCostRequest(input.cost_request),
  };
}

// Neue Werte der Felder, die die Änderung nennt. type_detail ist immer dabei,
// weil es vom Typ abhängt.
function parseActivityPatch(state, activity, patch) {
  const next = {};
  if (hasAny(patch, "applicationId", "application_id")) {
    const applicationId = toPositiveNumber(patch.applicationId ?? patch.application_id);
    if (!applicationId) throw new Error("Invalid applicationId");
    next.application_id = requireApplication(state, applicationId);
  }
  if (hasOwn(patch, "type")) {
    if (!trimmedText(patch.type)) throw new Error("'type' cannot be empty");
    next.type = parseActivityType(patch.type);
  }
  const type = next.type ?? activity.type;
  // Eigene Bezeichnung gibt es nur bei "Sonstiges"; ein Wechsel auf einen
  // anderen Typ leert sie.
  let detail = activity.type_detail;
  if (hasAny(patch, "typeDetail", "type_detail")) detail = parseActivityText(activityDetailInput(patch), "type_detail");
  next.type_detail = type === OTHER_ACTIVITY_TYPE ? detail : null;
  for (const name of ACTIVITY_TEXT_FIELDS) {
    if (hasOwn(patch, name)) next[name] = parseActivityText(patch[name], name);
  }
  if (hasOwn(patch, "date")) next.date = parseActivityDate(patch.date);
  if (hasOwn(patch, "notes")) next.notes = trimmedText(patch.notes) || null;
  // Ein späterer Typwechsel lässt bereits Eingetragenes bestehen (nichts geht
  // verloren), geprüft wird nur eine neue Eingabe.
  if (hasOwn(patch, "prep")) next.prep = parseActivityPrep(patch.prep, type);
  if (hasOwn(patch, "cost_request")) next.cost_request = parseCostRequest(patch.cost_request);
  return next;
}

module.exports = { parseNewActivity, parseActivityPatch };
