"use strict";

// Einstellungen mit Standardwerten (Review 2, F5 und B3-3).
//
// Schwellenwerte und Schalter, die früher fest im Code standen. Sie liegen in
// den Einstellungen der Datenbank (apptracker.json) und gehören damit zur
// Sicherung. Die Standardwerte entsprechen dem bisherigen Verhalten der App.
//
// Rein (kein Electron), damit testbar.

const { thresholdOrderError } = require("./thresholdOrder.mjs");
const { explicitThemePreference } = require("./theme.mjs");

const DEFAULT_SETTINGS = Object.freeze({
  follow_up_days: 14, // "Nachfassen?": Tage auf "Beworben" ohne Aktivität
  no_response_days: 42, // "Keine Rückmeldung?": Tage im Warte-Status ohne Aktivität
  upcoming_days: 7, // "Als Nächstes": Fälliges bis so viele Tage im Voraus
  event_minutes: 60, // Dauer eines .ics-Termins
  reminders_enabled: true, // Desktop-Benachrichtigungen für Erinnerungen
  cost_reminders_enabled: true, // Erinnerung "Reisekosten beantragen" (N2)
  theme: null, // "system" | "dark" | "light"; null = nie gewählt (B2-5)
});

// Ganzzahlige Einstellungen mit Wertebereich und Bezeichnung für Fehlermeldungen.
const NUMBER_SETTINGS = Object.freeze({
  follow_up_days: { min: 1, max: 365, label: "Nachfassen nach (Tage)" },
  no_response_days: { min: 1, max: 365, label: "Keine Rückmeldung nach (Tage)" },
  upcoming_days: { min: 1, max: 60, label: "Vorschau „Als Nächstes“ (Tage)" },
  event_minutes: { min: 5, max: 1440, label: "Dauer eines Kalendertermins (Minuten)" },
});

const NUMBER_SETTING_NAMES = Object.freeze(Object.keys(NUMBER_SETTINGS));
const BOOLEAN_SETTING_NAMES = Object.freeze(["reminders_enabled", "cost_reminders_enabled"]);

// Ganzzahl im erlaubten Bereich oder undefined. Akzeptiert Zahlen und
// Ziffern-Strings (Formularfeld).
function parseBoundedInt(name, value) {
  const { min, max } = NUMBER_SETTINGS[name];
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return undefined;
    value = Number(trimmed);
  }
  if (typeof value !== "number" || !Number.isInteger(value)) return undefined;
  return value >= min && value <= max ? value : undefined;
}

function invalidNumberMessage(name) {
  const { min, max, label } = NUMBER_SETTINGS[name];
  return `${label}: Bitte eine ganze Zahl zwischen ${min} und ${max} eingeben.`;
}

// Aus beliebigem Dateiinhalt gültige Werte; Fehlendes und Ungültiges wird zum
// Standardwert.
function normalizeAppSettings(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = {};
  for (const name of NUMBER_SETTING_NAMES) {
    const value = parseBoundedInt(name, src[name]);
    out[name] = value === undefined ? DEFAULT_SETTINGS[name] : value;
  }
  for (const name of BOOLEAN_SETTING_NAMES) {
    out[name] = typeof src[name] === "boolean" ? src[name] : DEFAULT_SETTINGS[name];
  }
  out.theme = explicitThemePreference(src.theme);
  return out;
}

module.exports = {
  DEFAULT_SETTINGS,
  NUMBER_SETTINGS,
  NUMBER_SETTING_NAMES,
  BOOLEAN_SETTING_NAMES,
  parseBoundedInt,
  invalidNumberMessage,
  thresholdOrderError,
  normalizeAppSettings,
  explicitThemePreference,
};
