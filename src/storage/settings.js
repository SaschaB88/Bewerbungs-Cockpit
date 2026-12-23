"use strict";

// Einstellungen in der Datenbankdatei: Felder, Standardwerte, Normalisierung.

/** @typedef {import("./types").Settings} Settings */
/** @typedef {import("./types").RawRow} RawRow */

const { DEFAULT_SETTINGS, NUMBER_SETTING_NAMES, BOOLEAN_SETTING_NAMES, normalizeAppSettings } = require("../appSettings");

// Persönliche Angaben für die Kopfzeile des Nachweises (Text).
const TEXT_SETTINGS_FIELDS = Object.freeze(["applicant_name", "customer_number", "bg_number"]);

// Ganzzahlige Einstellungen. monthly_goal: Monatsziel aus Kooperationsplan bzw.
// Eingliederungsvereinbarung, null = kein Ziel.
const NUMBER_SETTINGS_FIELDS = Object.freeze(["monthly_goal"]);

const SETTINGS_FIELDS = Object.freeze([...TEXT_SETTINGS_FIELDS, ...NUMBER_SETTINGS_FIELDS, ...NUMBER_SETTING_NAMES, ...BOOLEAN_SETTING_NAMES, "theme"]);

const MAX_SETTING_LENGTH = 200;

const MAX_MONTHLY_GOAL = 999;

/** @returns {Settings} */
function emptySettings() {
  /** @type {Record<string, any>} */
  const out = {};
  for (const name of SETTINGS_FIELDS) out[name] = null;
  return /** @type {Settings} */ ({ ...out, ...DEFAULT_SETTINGS });
}

// Liefert eine Ganzzahl 1..MAX_MONTHLY_GOAL, null für "leer" und undefined für
// einen ungültigen Wert. Akzeptiert Zahlen und Ziffern-Strings (Formularfeld).
/**
 * @param {unknown} value
 * @returns {number | null | undefined}
 */
function parseGoal(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (!/^\d+$/.test(trimmed)) return undefined;
    value = Number(trimmed);
  }
  if (typeof value !== "number" || !Number.isInteger(value)) return undefined;
  if (value === 0) return null;
  if (value < 0 || value > MAX_MONTHLY_GOAL) return undefined;
  return value;
}

/**
 * @param {any} raw
 * @returns {Settings}
 */
function normalizeSettings(raw) {
  const out = /** @type {Record<string, any>} */ (emptySettings());
  if (!raw || typeof raw !== "object") return /** @type {Settings} */ (out);
  for (const name of TEXT_SETTINGS_FIELDS) {
    const value = raw[name];
    if (typeof value === "string" && value.trim()) out[name] = value.trim().slice(0, MAX_SETTING_LENGTH);
  }
  for (const name of NUMBER_SETTINGS_FIELDS) {
    const value = parseGoal(raw[name]);
    out[name] = value === undefined ? null : value;
  }
  return /** @type {Settings} */ ({ ...out, ...normalizeAppSettings(raw) });
}

module.exports = {
  TEXT_SETTINGS_FIELDS,
  NUMBER_SETTINGS_FIELDS,
  SETTINGS_FIELDS,
  MAX_SETTING_LENGTH,
  MAX_MONTHLY_GOAL,
  emptySettings,
  parseGoal,
  normalizeSettings,
};
