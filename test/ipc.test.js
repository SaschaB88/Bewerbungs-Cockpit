"use strict";

// IPC (R2-1): gemeinsamer Wrapper und Anmeldung der Handler.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const { createHandle, createSenderCheck, splitId, NOT_READY, UNTRUSTED } = require("../electron/ipc/handle");
const { createPendingSelection } = require("../electron/ipc/pendingSelection");
const { registerIpcHandlers } = require("../electron/ipc");
const { REQUESTS, EVENTS, ARGUMENT_PREFIX } = require("../electron/channels");
const { denyPermissions } = require("../electron/permissions");

function fakeIpc() {
  const channels = new Map();
  return {
    channels,
    handle(channel, fn) {
      assert.ok(!channels.has(channel), `doppelt: ${channel}`);
      channels.set(channel, fn);
    },
    invoke: (channel, payload, event = {}) => channels.get(channel)(event, payload),
  };
}

const indexFile = path.join(__dirname, "..", "dist", "index.html");
const frame = (url, parent = null) => ({ senderFrame: { url, parent } });

test("nur der Hauptframe mit der eigenen Oberfläche darf aufrufen", () => {
  const trusted = createSenderCheck(indexFile);
  const own = pathToFileURL(indexFile).href;
  assert.ok(trusted(frame(own)));
  assert.ok(trusted(frame(`${own}?a=1#seite`)));
  assert.ok(!trusted(frame(own, {})), "Iframe");
  assert.ok(!trusted(frame(pathToFileURL(path.join(__dirname, "index.html")).href)), "andere Datei");
  assert.ok(!trusted(frame("https://example.com/dist/index.html")));
  assert.ok(!trusted(frame("data:text/html,x")));
  assert.ok(!trusted(frame("kein url")));
  assert.ok(!trusted({ senderFrame: null }));
  assert.ok(!trusted(undefined));
});

test("Wrapper prüft Absender und Datenbank, bevor der Handler läuft", async () => {
  const ipcMain = fakeIpc();
  let db = null;
  let documentsDir = null;
  let calls = 0;
  const handle = createHandle({ ipcMain, getDb: () => db, getDocumentsDir: () => documentsDir, isTrustedSender: event => event.ok === true });
  handle.db("a", payload => ++calls && payload);
  handle.documents("b", () => ++calls);
  handle.any("c", () => "immer");
  const ok = { ok: true };

  await assert.rejects(ipcMain.invoke("c", undefined, {}), { message: UNTRUSTED });
  assert.strictEqual(await ipcMain.invoke("c", undefined, ok), "immer");
  await assert.rejects(ipcMain.invoke("a", 1, ok), { message: NOT_READY });
  db = {};
  await assert.rejects(ipcMain.invoke("b", undefined, ok), { message: NOT_READY });
  assert.strictEqual(calls, 0);
  assert.strictEqual(await ipcMain.invoke("a", 7, ok), 7);
  documentsDir = "x";
  await ipcMain.invoke("b", undefined, ok);
  assert.strictEqual(calls, 2);
});

test("jeder Kanal hat genau einen Handler und wird vom Preload benutzt", () => {
  const ipcMain = fakeIpc();
  registerIpcHandlers({ ipcMain, getDb: () => null, getDocumentsDir: () => null, isTrustedSender: () => true });
  assert.deepStrictEqual([...ipcMain.channels.keys()].sort(), Object.values(REQUESTS).sort());

  const preload = fs.readFileSync(path.join(__dirname, "..", "preload", "index.js"), "utf8");
  const keys = pattern => [...new Set([...preload.matchAll(pattern)].map(m => m[1]))].sort();
  assert.deepStrictEqual(keys(/ipcRenderer\.invoke\(\s*channels\.(\w+)/g), Object.keys(REQUESTS).sort());
  assert.deepStrictEqual(keys(/ipcRenderer\.on\(\s*channels\.(\w+)/g), Object.keys(EVENTS).sort());
  assert.ok(!/ipcRenderer\.\w+\(\s*["'`]/.test(preload), "Kanalname nicht fest im Preload");
  assert.ok(preload.includes(`"${ARGUMENT_PREFIX}"`), "gleiches Startargument");
});

test("Berechtigungsanfragen werden abgelehnt", () => {
  let request;
  let check;
  denyPermissions({ setPermissionRequestHandler: fn => (request = fn), setPermissionCheckHandler: fn => (check = fn) });
  let answer;
  request(null, "geolocation", value => (answer = value));
  assert.strictEqual(answer, false);
  assert.strictEqual(check(null, "clipboard-read"), false);
});

test("splitId und gemerkte Auswahl", () => {
  assert.deepStrictEqual(splitId({ id: 3, name: "x" }), { id: 3, patch: { name: "x" } });
  assert.throws(() => splitId({}), /Missing id/);
  const pending = createPendingSelection();
  const token = pending.put("csv", "text");
  assert.throws(() => pending.take("restore", token), /abgelaufen/);
  assert.strictEqual(pending.take("csv", token), "text");
  assert.throws(() => pending.take("csv", token), /abgelaufen/);
});
