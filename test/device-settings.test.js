"use strict";

// Autostart und Tray (Review 2, F10).

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const ds = require("../src/deviceSettings");
const { buildTrayIconPng, SIZE } = require("../src/trayIcon");

function tmp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bc-device-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("Standard: beides aus (Verhalten wie bisher)", () => {
  assert.deepStrictEqual(ds.defaultConfig(), { autostart: false, closeToTray: false, setupDone: false, autoUpdate: true });
  assert.deepStrictEqual(ds.normalizeConfig(null), ds.defaultConfig());
  assert.deepStrictEqual(ds.normalizeConfig([]), ds.defaultConfig());
});

test("normalizeConfig: nur echte Booleans, fremde Felder fallen weg", () => {
  assert.deepStrictEqual(ds.normalizeConfig({ autostart: "yes", closeToTray: true, x: 1 }), {
    autostart: false,
    closeToTray: true,
    setupDone: false,
    autoUpdate: true,
  });
});

test("loadConfig/saveConfig: Rundreise, fehlende oder kaputte Datei ergibt Standard", t => {
  const dir = tmp(t);
  assert.deepStrictEqual(ds.loadConfig(dir), ds.defaultConfig());
  ds.saveConfig(dir, { autostart: true, closeToTray: true });
  assert.deepStrictEqual(ds.loadConfig(dir), { autostart: true, closeToTray: true, setupDone: false, autoUpdate: true });
  assert.ok(fs.existsSync(path.join(dir, "device-settings.json")));
  assert.deepStrictEqual(fs.readdirSync(dir), ["device-settings.json"]); // keine Temp-Reste
  fs.writeFileSync(path.join(dir, "device-settings.json"), "{kaputt", "utf8");
  assert.deepStrictEqual(ds.loadConfig(dir), ds.defaultConfig());
});

test("applySettingsPatch: ändert gezielt, lehnt Unbekanntes und Nicht-Booleans ab", () => {
  const base = ds.defaultConfig();
  assert.deepStrictEqual(ds.applySettingsPatch(base, { closeToTray: true }), { autostart: false, closeToTray: true, setupDone: false, autoUpdate: true });
  assert.deepStrictEqual(base, ds.defaultConfig()); // Eingabe bleibt unverändert
  assert.throws(() => ds.applySettingsPatch(base, { autostart: "true" }), /Invalid value/);
  assert.throws(() => ds.applySettingsPatch(base, { folder: "C:\\" }), /Unknown setting/);
  assert.throws(() => ds.applySettingsPatch(base, null), /Invalid settings/);
  assert.throws(() => ds.applySettingsPatch(base, []), /Invalid settings/);
});

test("Autostart nur unter Windows und macOS", () => {
  assert.strictEqual(ds.autostartSupported("win32"), true);
  assert.strictEqual(ds.autostartSupported("darwin"), true);
  assert.strictEqual(ds.autostartSupported("linux"), false);
  assert.strictEqual(ds.describeDeviceSettings({ autostart: true }, "linux").autostartSupported, false);
  assert.deepStrictEqual(ds.describeDeviceSettings({ closeToTray: true }, "win32"), {
    autostart: false,
    closeToTray: true,
    setupDone: false,
    autoUpdate: true,
    autostartSupported: true,
  });
});

test("loginItemSettings: Start mit --hidden, beim Ausschalten ohne Argumente", () => {
  assert.deepStrictEqual(ds.loginItemSettings(true, "C:\\App\\app.exe"), { openAtLogin: true, path: "C:\\App\\app.exe", args: ["--hidden"] });
  assert.deepStrictEqual(ds.loginItemSettings(false, "C:\\App\\app.exe"), { openAtLogin: false, path: "C:\\App\\app.exe", args: [] });
});

test("startedHidden: nur mit --hidden UND eingeschaltetem Autostart", () => {
  const on = { autostart: true, closeToTray: false };
  assert.strictEqual(ds.startedHidden(["app.exe", "--hidden"], on), true);
  assert.strictEqual(ds.startedHidden(["app.exe"], on), false);
  // Wer den Autostart abgeschaltet hat, bekommt bei einem alten Eintrag trotzdem ein Fenster.
  assert.strictEqual(ds.startedHidden(["app.exe", "--hidden"], ds.defaultConfig()), false);
  assert.strictEqual(ds.startedHidden(undefined, on), false);
});

test("shouldHideOnClose: nur bei eingeschaltetem Tray-Schalter und nicht beim echten Beenden", () => {
  assert.strictEqual(ds.shouldHideOnClose(ds.defaultConfig(), false), false);
  assert.strictEqual(ds.shouldHideOnClose({ closeToTray: true }, false), true);
  assert.strictEqual(ds.shouldHideOnClose({ closeToTray: true }, true), false);
});

test("needsTray: bei Tray-Schalter oder Start im Hintergrund", () => {
  assert.strictEqual(ds.needsTray(ds.defaultConfig(), false), false);
  assert.strictEqual(ds.needsTray({ closeToTray: true }, false), true);
  assert.strictEqual(ds.needsTray(ds.defaultConfig(), true), true);
});

test("Tray-Symbol ist ein gültiges PNG in der erwarteten Größe", () => {
  const png = buildTrayIconPng();
  assert.deepStrictEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.strictEqual(png.readUInt32BE(16), SIZE);
  assert.strictEqual(png.readUInt32BE(20), SIZE);
  // IDAT lässt sich entpacken und hat Größe (1 + 4*SIZE) * SIZE.
  const idatPos = png.indexOf("IDAT");
  const len = png.readUInt32BE(idatPos - 4);
  const raw = zlib.inflateSync(png.subarray(idatPos + 4, idatPos + 4 + len));
  assert.strictEqual(raw.length, (1 + 4 * SIZE) * SIZE);
});

test("setupDone: Standard aus, Erststart wird am Feld erkannt, nicht an der fehlenden Datei", t => {
  assert.strictEqual(ds.defaultConfig().setupDone, false);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "device-settings-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  // Bestandsnutzer: Datei aus F10 ohne das Feld, Dialog ist noch nicht gesehen.
  fs.writeFileSync(path.join(dir, ds.CONFIG_FILE), JSON.stringify({ autostart: true, closeToTray: false }), "utf8");
  assert.strictEqual(ds.loadConfig(dir).setupDone, false);
  assert.strictEqual(ds.loadConfig(dir).autostart, true);
  // Merken über Patch, andere Schalter bleiben unverändert.
  const next = ds.applySettingsPatch(ds.loadConfig(dir), { setupDone: true });
  assert.deepStrictEqual(next, { autostart: true, closeToTray: false, setupDone: true, autoUpdate: true });
  ds.saveConfig(dir, next);
  assert.strictEqual(ds.loadConfig(dir).setupDone, true);
  assert.strictEqual(ds.describeDeviceSettings(next).setupDone, true);
  assert.throws(() => ds.applySettingsPatch(next, { setupDone: "ja" }), /Invalid value/);
});

test("autoUpdate (F14): Standard an, per Patch abschaltbar, nur Booleans", t => {
  assert.strictEqual(ds.defaultConfig().autoUpdate, true);
  // Alte Dateien ohne das Feld bekommen den Standard (an).
  const dir = tmp(t);
  fs.writeFileSync(path.join(dir, "device-settings.json"), JSON.stringify({ autostart: true, setupDone: true }), "utf8");
  assert.strictEqual(ds.loadConfig(dir).autoUpdate, true);
  const off = ds.applySettingsPatch(ds.defaultConfig(), { autoUpdate: false });
  assert.strictEqual(off.autoUpdate, false);
  ds.saveConfig(dir, off);
  assert.strictEqual(ds.loadConfig(dir).autoUpdate, false);
  assert.throws(() => ds.applySettingsPatch(off, { autoUpdate: "nein" }), /Invalid value/);
});
