"use strict";

// Eingabeprüfung: Einstellungen in der Datenbankdatei.

const {
  NUMBER_SETTING_NAMES,
  BOOLEAN_SETTING_NAMES,
  parseBoundedInt,
  invalidNumberMessage,
  thresholdOrderError,
  explicitThemePreference,
} = require("../../appSettings");
const { TEXT_SETTINGS_FIELDS, NUMBER_SETTINGS_FIELDS, MAX_SETTING_LENGTH, OPTIONAL_NUMBERS, parseOptionalNumber } = require("../../storage/settings");
const { hasOwn, parseOptionalText } = require("../../shared/input");

// Liefert die Einstellungen nach der Änderung. Unbekannte Felder werden nicht
// übernommen.
function parseSettingsPatch(current, patch) {
  if (!patch || typeof patch !== "object") throw new Error("Invalid settings");
  const next = { ...current };
  for (const name of TEXT_SETTINGS_FIELDS) {
    if (!hasOwn(patch, name)) continue;
    next[name] = parseOptionalText(patch[name], name, MAX_SETTING_LENGTH);
  }
  for (const name of NUMBER_SETTINGS_FIELDS) {
    if (!hasOwn(patch, name)) continue;
    const value = parseOptionalNumber(name, patch[name]);
    if (value === undefined) {
      const { max, label } = OPTIONAL_NUMBERS[name];
      throw new Error(`${label} muss eine ganze Zahl zwischen 1 und ${max} sein.`);
    }
    next[name] = value;
  }
  for (const name of NUMBER_SETTING_NAMES) {
    if (!hasOwn(patch, name)) continue;
    const value = parseBoundedInt(name, patch[name]);
    if (value === undefined) throw new Error(invalidNumberMessage(name));
    next[name] = value;
  }
  const orderError = thresholdOrderError(next);
  if (orderError && ("follow_up_days" in patch || "no_response_days" in patch)) throw new Error(orderError);
  for (const name of BOOLEAN_SETTING_NAMES) {
    if (!hasOwn(patch, name)) continue;
    if (typeof patch[name] !== "boolean") throw new Error(`Invalid value for '${name}'`);
    next[name] = patch[name];
  }
  if (hasOwn(patch, "theme")) {
    const value = patch.theme === null ? null : explicitThemePreference(patch.theme);
    if (patch.theme !== null && value === null) throw new Error("Invalid value for 'theme'");
    next.theme = value;
  }
  return next;
}

module.exports = { parseSettingsPatch };
