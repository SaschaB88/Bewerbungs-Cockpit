"use strict";

// Einstellungen lesen und ändern.

const {
  NUMBER_SETTING_NAMES,
  BOOLEAN_SETTING_NAMES,
  parseBoundedInt,
  invalidNumberMessage,
  thresholdOrderError,
  explicitThemePreference,
} = require("../appSettings");
const {
  TEXT_SETTINGS_FIELDS,
  NUMBER_SETTINGS_FIELDS,
  SETTINGS_FIELDS,
  MAX_SETTING_LENGTH,
  MAX_MONTHLY_GOAL,
  parseGoal,
  normalizeSettings,
} = require("../storage/settings");
const { persist, ensureJsonDb } = require("../storage/database");

function getSettings(db) {
  ensureJsonDb(db);
  return { ...normalizeSettings(db.state.settings) };
}

// Übernimmt nur bekannte Felder; leere Werte löschen eine Angabe.
function updateSettings(db, patch = {}) {
  ensureJsonDb(db);
  if (!patch || typeof patch !== "object") throw new Error("Invalid settings");
  const current = normalizeSettings(db.state.settings);
  const next = { ...current };
  for (const name of TEXT_SETTINGS_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(patch, name)) continue;
    const value = patch[name];
    if (value !== null && value !== undefined && typeof value !== "string") {
      throw new Error(`Invalid value for '${name}'`);
    }
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed.length > MAX_SETTING_LENGTH) throw new Error(`'${name}' is too long`);
    next[name] = trimmed || null;
  }
  for (const name of NUMBER_SETTINGS_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(patch, name)) continue;
    const value = parseGoal(patch[name]);
    if (value === undefined) {
      throw new Error(`Das Monatsziel muss eine ganze Zahl zwischen 1 und ${MAX_MONTHLY_GOAL} sein.`);
    }
    next[name] = value;
  }
  for (const name of NUMBER_SETTING_NAMES) {
    if (!Object.prototype.hasOwnProperty.call(patch, name)) continue;
    const value = parseBoundedInt(name, patch[name]);
    if (value === undefined) throw new Error(invalidNumberMessage(name));
    next[name] = value;
  }
  const orderError = thresholdOrderError(next);
  if (orderError && ("follow_up_days" in patch || "no_response_days" in patch)) throw new Error(orderError);
  for (const name of BOOLEAN_SETTING_NAMES) {
    if (!Object.prototype.hasOwnProperty.call(patch, name)) continue;
    if (typeof patch[name] !== "boolean") throw new Error(`Invalid value for '${name}'`);
    next[name] = patch[name];
  }
  if (Object.prototype.hasOwnProperty.call(patch, "theme")) {
    const value = patch.theme === null ? null : explicitThemePreference(patch.theme);
    if (patch.theme !== null && value === null) throw new Error("Invalid value for 'theme'");
    next.theme = value;
  }
  const changed = SETTINGS_FIELDS.some(name => next[name] !== current[name]);
  db.state.settings = next;
  if (!changed) return { changes: 0 };
  persist(db);
  return { changes: 1 };
}

module.exports = { getSettings, updateSettings };
