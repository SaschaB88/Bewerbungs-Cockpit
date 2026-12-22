"use strict";

// Automatische Updates (Review 2, F14): Zustandsmaschine um electron-updater,
// getestet mit einem Fake-Updater ohne Netz und ohne Electron.

const test = require("node:test");
const assert = require("node:assert");
const EventEmitter = require("node:events");
const { createUpdateManager, unsupportedReason, errorText, UNSUPPORTED } = require("../src/updater");

class FakeUpdater extends EventEmitter {
  constructor() {
    super();
    this.checks = 0;
    this.installs = [];
    this.onCheck = async () => {
      this.emit("update-not-available", {});
    };
  }
  async checkForUpdates() {
    this.checks += 1;
    this.emit("checking-for-update");
    return this.onCheck();
  }
  quitAndInstall(silent, forceRun) {
    this.installs.push([silent, forceRun]);
  }
}

function make(extra = {}) {
  const updater = new FakeUpdater();
  const calls = { getUpdater: 0, beforeInstall: 0, log: [] };
  const manager = createUpdateManager({
    getUpdater: () => {
      calls.getUpdater += 1;
      return updater;
    },
    currentVersion: "0.6.0",
    isPackaged: true,
    platform: "win32",
    installed: true,
    isEnabled: () => true,
    beforeInstall: () => {
      calls.beforeInstall += 1;
    },
    log: m => calls.log.push(m),
    ...extra,
  });
  return { updater, manager, calls };
}

test("unsupportedReason: Entwicklungslauf, fremdes System, ZIP-Version", () => {
  assert.strictEqual(unsupportedReason({ isPackaged: false, platform: "win32", installed: true }), UNSUPPORTED.DEV);
  assert.strictEqual(unsupportedReason({ isPackaged: true, platform: "linux", installed: true }), UNSUPPORTED.PLATFORM);
  assert.strictEqual(unsupportedReason({ isPackaged: true, platform: "win32", installed: false }), UNSUPPORTED.NOT_INSTALLED);
  assert.strictEqual(unsupportedReason({ isPackaged: true, platform: "win32", installed: true }), null);
});

test("nicht unterstützt: nie den Updater laden, nie prüfen", async () => {
  for (const extra of [{ isPackaged: false }, { installed: false }, { platform: "linux" }]) {
    const { manager, calls } = make(extra);
    assert.strictEqual(manager.getState().status, "unsupported");
    await manager.check({ manual: true });
    manager.start();
    manager.stop();
    assert.strictEqual(calls.getUpdater, 0);
    assert.strictEqual(manager.install(), false);
  }
});

test("Prüfung ohne neue Version ergibt uptodate; Updater wird konfiguriert", async () => {
  const { manager, updater } = make();
  await manager.check();
  assert.strictEqual(manager.getState().status, "uptodate");
  assert.strictEqual(manager.getState().currentVersion, "0.6.0");
  assert.strictEqual(updater.autoDownload, true);
  assert.strictEqual(updater.autoInstallOnAppQuit, true);
  assert.strictEqual(updater.allowPrerelease, false);
  assert.strictEqual(updater.allowDowngrade, false);
});

test("ausgeschalteter Schalter: automatische Prüfung bleibt aus, manuelle läuft", async () => {
  const { manager, updater, calls } = make({ isEnabled: () => false });
  await manager.check();
  manager.start();
  manager.stop();
  assert.strictEqual(updater.checks, 0);
  assert.strictEqual(calls.getUpdater, 0);
  await manager.check({ manual: true });
  assert.strictEqual(updater.checks, 1);
});

test("Ablauf: Version gefunden, Fortschritt, geladen, Neustart installiert", async () => {
  const { manager, updater, calls } = make();
  const seen = [];
  manager.onChange(s => seen.push(`${s.status}:${s.percent}`));
  updater.onCheck = async () => {
    updater.emit("update-available", { version: "0.7.0" });
    updater.emit("download-progress", { percent: 41.6 });
    updater.emit("download-progress", { percent: 250 });
    updater.emit("update-downloaded", { version: "0.7.0" });
  };
  await manager.check();
  const state = manager.getState();
  assert.strictEqual(state.status, "ready");
  assert.strictEqual(state.version, "0.7.0");
  assert.deepStrictEqual(seen, ["checking:0", "checking:0", "downloading:0", "downloading:42", "downloading:100", "ready:100"]);

  assert.strictEqual(manager.install(), true);
  assert.strictEqual(calls.beforeInstall, 1);
  assert.deepStrictEqual(updater.installs, [[true, true]]);
});

test("install ohne fertiges Update tut nichts", async () => {
  const { manager, updater, calls } = make();
  assert.strictEqual(manager.install(), false);
  await manager.check();
  assert.strictEqual(manager.install(), false);
  assert.strictEqual(calls.beforeInstall, 0);
  assert.deepStrictEqual(updater.installs, []);
});

test("läuft schon oder ist bereit: keine zweite Prüfung", async () => {
  const { manager, updater } = make();
  let release;
  updater.onCheck = () =>
    new Promise(resolve => {
      release = resolve;
    });
  const first = manager.check();
  await manager.check({ manual: true });
  assert.strictEqual(updater.checks, 1);
  updater.emit("update-downloaded", { version: "0.7.0" });
  release();
  await first;
  await manager.check({ manual: true });
  assert.strictEqual(updater.checks, 1);
  assert.strictEqual(manager.getState().status, "ready");
});

test("Fehler (offline) bei automatischer Prüfung: still, Zustand idle", async () => {
  const { manager, updater, calls } = make();
  updater.onCheck = async () => {
    const err = new Error("net::ERR_INTERNET_DISCONNECTED\nHeaders: ...");
    updater.emit("error", err);
    throw err;
  };
  await manager.check();
  const state = manager.getState();
  assert.strictEqual(state.status, "idle");
  assert.strictEqual(state.error, null);
  assert.ok(calls.log.some(m => m.includes("ERR_INTERNET_DISCONNECTED")));
});

test("Fehler bei manueller Prüfung: sichtbar mit erster Zeile; danach wieder prüfbar", async () => {
  const { manager, updater } = make();
  updater.onCheck = async () => {
    throw new Error("getaddrinfo ENOTFOUND github.com\nmehr Text");
  };
  await manager.check({ manual: true });
  assert.strictEqual(manager.getState().status, "error");
  assert.strictEqual(manager.getState().error, "getaddrinfo ENOTFOUND github.com");
  updater.onCheck = async () => {
    updater.emit("update-not-available", {});
  };
  await manager.check({ manual: true });
  assert.strictEqual(manager.getState().status, "uptodate");
  assert.strictEqual(manager.getState().error, null);
});

test("start prüft sofort und danach im Intervall, stop beendet es", async () => {
  const { manager, updater } = make();
  manager.start(15);
  await new Promise(r => setTimeout(r, 70));
  manager.stop();
  const n = updater.checks;
  assert.ok(n >= 2, `erwartet mindestens 2 Prüfungen, waren ${n}`);
  await new Promise(r => setTimeout(r, 40));
  assert.strictEqual(updater.checks, n);
});

test("errorText: erste Zeile, gekürzt, auch für Nicht-Fehler", () => {
  assert.strictEqual(errorText(new Error("a\nb")), "a");
  assert.strictEqual(errorText("kaputt"), "kaputt");
  assert.strictEqual(errorText(null), "");
  assert.strictEqual(errorText(new Error("x".repeat(500))).length, 300);
});
