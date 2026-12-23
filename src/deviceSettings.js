"use strict";

// Gerätebezogene Einstellungen: Autostart und Tray (Review 2, F10).
//
// Beides gilt nur für diesen Rechner und steht deshalb wie die automatische
// Sicherung (F4) NICHT in apptracker.json, sondern in <userData>/device-settings.json.
// So landet es weder in einer Sicherung noch nach einer Wiederherstellung auf
// einem anderen Rechner.
//
//   autostart:   App mit der Anmeldung starten, minimiert im Tray (Standard: aus)
//   closeToTray: Fenster schließen minimiert in den Tray statt zu beenden (Standard: aus)
//   autoUpdate:  beim Start nach Updates suchen und sie laden (F14, Standard: an)
//   window:      Fenstergröße, -position und maximiert (B2-3, siehe windowState.js)
//
// Rein (kein Electron), damit testbar.

const fs = require("node:fs");
const path = require("node:path");
const { writeFileAtomic } = require("./storage/atomicFile");
const { normalizeWindowState } = require("./windowState");

const CONFIG_FILE = "device-settings.json";
// Startargument, mit dem der Autostart die App im Hintergrund startet.
const HIDDEN_ARG = "--hidden";
// setupDone: Der Willkommens-Dialog beim ersten Start wurde gesehen (Speichern
// oder "Später entscheiden"). Erkannt wird der erste Start an diesem Feld, nicht
// an der fehlenden Datei, damit auch Bestandsnutzer den Dialog einmal sehen.
const KEYS = Object.freeze(["autostart", "closeToTray", "setupDone", "autoUpdate"]);

function defaultConfig() {
  return { autostart: false, closeToTray: false, setupDone: false, autoUpdate: true };
}

function normalizeConfig(raw) {
  const base = defaultConfig();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  for (const key of KEYS) {
    if (typeof raw[key] === "boolean") base[key] = raw[key];
  }
  // Kein Schalter: wird nur vom Main-Prozess gesetzt, nie über applySettingsPatch.
  const window = normalizeWindowState(raw.window);
  if (window) base.window = window;
  return base;
}

function configPath(userDataDir) {
  return path.join(userDataDir, CONFIG_FILE);
}

function loadConfig(userDataDir) {
  try {
    return normalizeConfig(JSON.parse(fs.readFileSync(configPath(userDataDir), "utf8")));
  } catch {
    return defaultConfig();
  }
}

function saveConfig(userDataDir, config) {
  fs.mkdirSync(userDataDir, { recursive: true });
  writeFileAtomic(configPath(userDataDir), JSON.stringify(normalizeConfig(config), null, 2));
}

// Übernimmt Änderungen aus der Oberfläche. Unbekannte Felder werden abgelehnt,
// Werte müssen echte Booleans sein.
function applySettingsPatch(config, patch) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new Error("Invalid settings");
  const next = { ...config };
  for (const [key, value] of Object.entries(patch)) {
    if (!KEYS.includes(key)) throw new Error(`Unknown setting: ${key}`);
    if (typeof value !== "boolean") throw new Error(`Invalid value for ${key}`);
    next[key] = value;
  }
  return normalizeConfig(next);
}

// Autostart gibt es nur unter Windows und macOS (unter Linux nicht über Electron).
function autostartSupported(platform = process.platform) {
  return platform === "win32" || platform === "darwin";
}

// Was die Oberfläche braucht.
function describeDeviceSettings(config, platform = process.platform) {
  const { window: _window, ...c } = normalizeConfig(config);
  return { ...c, autostartSupported: autostartSupported(platform) };
}

// Optionen für app.setLoginItemSettings. Der Eintrag startet dieselbe
// Programmdatei mit --hidden; ausgeschaltet wird er wieder entfernt.
function loginItemSettings(enabled, execPath) {
  return { openAtLogin: Boolean(enabled), path: execPath, args: enabled ? [HIDDEN_ARG] : [] };
}

// Wurde die App vom Autostart im Hintergrund gestartet?
function startedHidden(argv, config) {
  return Array.isArray(argv) && argv.includes(HIDDEN_ARG) && normalizeConfig(config).autostart;
}

// Soll das Schließen des Fensters nur verstecken (Tray)? Beim echten Beenden
// (Tray-Menü, Strg+Q, Windows-Abmeldung) nie.
function shouldHideOnClose(config, quitting) {
  return normalizeConfig(config).closeToTray && !quitting;
}

// Braucht die App ein Tray-Symbol? Auch beim Start im Hintergrund, sonst wäre
// das versteckte Fenster nicht mehr erreichbar.
function needsTray(config, hiddenStart) {
  return normalizeConfig(config).closeToTray || Boolean(hiddenStart);
}

module.exports = {
  CONFIG_FILE,
  HIDDEN_ARG,
  defaultConfig,
  normalizeConfig,
  loadConfig,
  saveConfig,
  applySettingsPatch,
  autostartSupported,
  describeDeviceSettings,
  loginItemSettings,
  startedHidden,
  shouldHideOnClose,
  needsTray,
};
