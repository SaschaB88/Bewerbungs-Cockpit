const test = require("node:test");
const assert = require("node:assert");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { MIN_SIZE, normalizeWindowState, windowGeometry, trackWindowState } = require("../src/windowState");
const deviceSettings = require("../src/deviceSettings");

const main = { x: 0, y: 0, width: 1920, height: 1032 };
const left = { x: -1920, y: 0, width: 1920, height: 1032 };
// 1366×768 bei 125 %, abzüglich Taskleiste.
const laptop = { x: 0, y: 0, width: 1093, height: 566 };

test("ohne gespeicherten Zustand: Standardgröße, zentriert", () => {
  assert.deepStrictEqual(windowGeometry(undefined, [main]), { width: 1280, height: 860, minWidth: 900, minHeight: 540, center: true });
});

test("kleiner Laptop: Fenster passt auf den Bildschirm", () => {
  const g = windowGeometry(null, [laptop]);
  assert.ok(MIN_SIZE.width <= laptop.width && MIN_SIZE.height <= laptop.height);
  assert.deepStrictEqual([g.width, g.height], [1093, 566]);
});

test("Position auf dem zweiten Bildschirm bleibt erhalten", () => {
  const g = windowGeometry({ x: -1800, y: 100, width: 1000, height: 700 }, [main, left]);
  assert.deepStrictEqual([g.x, g.y, g.width, g.height], [-1800, 100, 1000, 700]);
});

test("Monitor abgesteckt: zentriert auf dem Hauptbildschirm", () => {
  const g = windowGeometry({ x: -1800, y: 100, width: 1000, height: 700 }, [main]);
  assert.strictEqual(g.center, true);
  assert.strictEqual(g.x, undefined);
  assert.strictEqual(g.width, 1000);
});

test("zu groß oder halb draußen: auf die Arbeitsfläche begrenzt", () => {
  const g = windowGeometry({ x: 800, y: 300, width: 1280, height: 860 }, [laptop]);
  assert.deepStrictEqual([g.x, g.y, g.width, g.height], [0, 0, 1093, 566]);
});

test("Bildschirm kleiner als die Mindestgröße: Minimum wird gesenkt", () => {
  const g = windowGeometry(null, [{ x: 0, y: 0, width: 800, height: 500 }]);
  assert.deepStrictEqual([g.width, g.height, g.minWidth, g.minHeight], [800, 500, 800, 500]);
});

test("unbrauchbare Werte werden verworfen", () => {
  for (const raw of [null, "x", {}, { width: 0, height: 5 }, { width: "900", height: 600 }]) assert.strictEqual(normalizeWindowState(raw), null);
  assert.deepStrictEqual(normalizeWindowState({ x: 1, width: 900.4, height: 600, maximized: "ja" }), { width: 900, height: 600, maximized: false });
});

function fakeWindow() {
  const win = new EventEmitter();
  win.maximizeCalls = 0;
  win.maximize = () => win.maximizeCalls++;
  win.isDestroyed = () => false;
  win.getNormalBounds = () => ({ x: 10, y: 20, width: 1000, height: 700 });
  return win;
}

test("Änderungen werden gebündelt und beim Schließen sofort gespeichert", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const win = fakeWindow();
  const saved = [];
  trackWindowState(win, { hidden: false, save: s => saved.push(s) });
  win.emit("resize");
  win.emit("move");
  assert.strictEqual(saved.length, 0);
  t.mock.timers.tick(500);
  assert.deepStrictEqual(saved, [{ x: 10, y: 20, width: 1000, height: 700, maximized: false }]);
  win.emit("maximize");
  win.emit("close");
  assert.strictEqual(saved.at(-1).maximized, true);
  t.mock.timers.tick(500);
  assert.strictEqual(saved.length, 2);
});

test("maximiert: sofort, bei verstecktem Start erst beim Anzeigen", () => {
  const state = { width: 1000, height: 700, maximized: true };
  const shown = fakeWindow();
  trackWindowState(shown, { saved: state, hidden: false, save: () => {} });
  assert.strictEqual(shown.maximizeCalls, 1);

  const hidden = fakeWindow();
  const saved = [];
  trackWindowState(hidden, { saved: state, hidden: true, save: s => saved.push(s) });
  assert.strictEqual(hidden.maximizeCalls, 0);
  // Beenden aus dem Tray ohne Anzeigen: maximiert bleibt gemerkt.
  hidden.emit("close");
  assert.strictEqual(saved[0].maximized, true);
  hidden.emit("show");
  hidden.emit("show");
  assert.strictEqual(hidden.maximizeCalls, 1);
});

test("Fensterzustand übersteht Schalteränderungen und geht nicht an die Oberfläche", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "window-state-"));
  try {
    const window = { x: 1, y: 2, width: 1000, height: 700, maximized: false };
    deviceSettings.saveConfig(dir, { window });
    const next = deviceSettings.applySettingsPatch(deviceSettings.loadConfig(dir), { closeToTray: true });
    assert.deepStrictEqual(next.window, window);
    assert.strictEqual("window" in deviceSettings.describeDeviceSettings(next), false);
    assert.throws(() => deviceSettings.applySettingsPatch(next, { window: {} }), /Unknown setting/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
