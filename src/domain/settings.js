"use strict";

// Einstellungen lesen und ändern.

const { SETTINGS_FIELDS, normalizeSettings } = require("../storage/settings");
const { persist, ensureJsonDb } = require("../storage/database");
const { parseSettingsPatch } = require("./input/settings");

function getSettings(db) {
  ensureJsonDb(db);
  return { ...normalizeSettings(db.state.settings) };
}

// Übernimmt nur bekannte Felder; leere Werte löschen eine Angabe.
function updateSettings(db, patch = {}) {
  ensureJsonDb(db);
  const current = normalizeSettings(db.state.settings);
  const next = parseSettingsPatch(current, patch);
  const changed = SETTINGS_FIELDS.some(name => next[name] !== current[name]);
  db.state.settings = next;
  if (!changed) return { changes: 0 };
  persist(db);
  return { changes: 1 };
}

module.exports = { getSettings, updateSettings };
