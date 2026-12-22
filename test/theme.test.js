"use strict";

// Review P4 (optional): helles Theme, Wahl pro Gerät im localStorage.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { rendererSource } = require("./rendererSource");

const load = () => import("../src/theme.mjs");

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: k => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
  };
}

test("resolveTheme: System folgt dem Betriebssystem", async () => {
  const { resolveTheme } = await load();
  assert.strictEqual(resolveTheme("system", true), "dark");
  assert.strictEqual(resolveTheme("system", false), "light");
  assert.strictEqual(resolveTheme("light", true), "light");
  assert.strictEqual(resolveTheme("dark", false), "dark");
  assert.strictEqual(resolveTheme("pink", false), "dark", "Unbekanntes gilt als Standard (Dunkel)");
});

test("Wahl wird gespeichert und wieder gelesen", async () => {
  const { loadThemePreference, saveThemePreference, THEME_STORAGE_KEY } = await load();
  const storage = memoryStorage();
  assert.strictEqual(loadThemePreference(storage), "dark");
  assert.strictEqual(saveThemePreference(storage, "light"), "light");
  assert.strictEqual(storage.data[THEME_STORAGE_KEY], "light");
  assert.strictEqual(loadThemePreference(storage), "light");
  assert.strictEqual(saveThemePreference(storage, "<script>"), "dark");
});

test("gesperrter Speicher führt nicht zum Absturz", async () => {
  const { loadThemePreference, saveThemePreference } = await load();
  const broken = {
    getItem() {
      throw new Error("gesperrt");
    },
    setItem() {
      throw new Error("gesperrt");
    },
  };
  assert.strictEqual(loadThemePreference(broken), "dark");
  assert.strictEqual(saveThemePreference(broken, "dark"), "dark");
  assert.strictEqual(loadThemePreference(null), "dark");
});

test("CSS: helles Theme überschreibt die Farbvariablen", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "renderer", "style.css"), "utf8");
  const block = /:root\[data-theme="light"\] \{([^}]*)\}/.exec(css);
  assert.ok(block, "Block für das helle Theme fehlt");
  for (const v of ["--bg", "--text", "--muted", "--border", "--surface", "--accent", "--danger"]) {
    assert.ok(new RegExp(`${v}:`).test(block[1]), `${v} fehlt im hellen Theme`);
  }
  assert.match(block[1], /color-scheme: light/);
});

test("Renderer setzt das Theme vor dem ersten Rendern und bietet den Umschalter an", () => {
  const main = fs.readFileSync(path.join(__dirname, "..", "renderer", "main.jsx"), "utf8");
  assert.ok(main.indexOf("dataset.theme") < main.indexOf("root.render"));
  const app = rendererSource();
  assert.match(app, /<ThemeSwitcher \/>/);
});

test("explicitThemePreference und Fensterhintergrund (B2-5)", async () => {
  const { explicitThemePreference, windowBackgroundColor, WINDOW_BACKGROUND } = await load();
  assert.strictEqual(explicitThemePreference("light"), "light");
  assert.strictEqual(explicitThemePreference(null), null);
  assert.strictEqual(explicitThemePreference("neon"), null);
  assert.strictEqual(windowBackgroundColor("light", true), WINDOW_BACKGROUND.light);
  assert.strictEqual(windowBackgroundColor("dark", false), WINDOW_BACKGROUND.dark);
  assert.strictEqual(windowBackgroundColor("system", false), WINDOW_BACKGROUND.light);
  assert.strictEqual(windowBackgroundColor("system", true), WINDOW_BACKGROUND.dark);
  assert.strictEqual(windowBackgroundColor(null, true), WINDOW_BACKGROUND.dark);
});

test("Fensterhintergrund passt zu den Farben in style.css", async () => {
  const { WINDOW_BACKGROUND } = await load();
  const css = fs.readFileSync(path.join(__dirname, "..", "renderer", "style.css"), "utf8");
  assert.match(css, new RegExp(`:root \\{[^}]*--bg: ${WINDOW_BACKGROUND.dark}`, "i"));
  assert.match(css, new RegExp(`:root\\[data-theme="light"\\] \\{[^}]*--bg: ${WINDOW_BACKGROUND.light}`, "i"));
});

test("main.js setzt backgroundColor und nativeTheme aus den Einstellungen (B2-5)", () => {
  const read = file => fs.readFileSync(path.join(__dirname, "..", "electron", file), "utf8");
  assert.ok(!read("window.js").includes('backgroundColor: "#0f1115"'));
  assert.match(read("main.js"), /backgroundColor: theme\.windowBackground\(\)/);
  assert.match(read("theme.js"), /nativeTheme\.themeSource = /);
});

test("Standard ist Dunkel, auch wenn das System hell ist (B2-5)", async () => {
  const { DEFAULT_THEME, resolveTheme, windowBackgroundColor, WINDOW_BACKGROUND } = await load();
  assert.strictEqual(DEFAULT_THEME, "dark");
  assert.strictEqual(resolveTheme(undefined, false), "dark");
  assert.strictEqual(windowBackgroundColor(undefined, false), WINDOW_BACKGROUND.dark);
});
