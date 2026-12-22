"use strict";

// Benachrichtigungen des Main-Prozesses (R2-2): höchstens einmal pro Sitzung.

const test = require("node:test");
const assert = require("node:assert");

const { createReminderNotifier, createBackupNotifier } = require("../electron/notifications");

function fakeNotification() {
  const shown = [];
  class Notification {
    static isSupported = () => true;
    constructor(options) {
      this.options = options;
    }
    on(_event, handler) {
      this.click = handler;
    }
    show() {
      shown.push(this);
    }
  }
  return { Notification, shown };
}

test("Erinnerungen: jede wird nur einmal gemeldet, Klick ruft die Aktion", () => {
  const { Notification, shown } = fakeNotification();
  const item = { key: "a", bucket: "overdue", title: "Nachfassen", company: "Muster" };
  const notify = createReminderNotifier({ Notification, getDb: () => null, currentReminders: () => [item] });
  let clicked = 0;
  notify(() => clicked++);
  notify(() => clicked++);
  assert.strictEqual(shown.length, 1);
  shown[0].click();
  assert.strictEqual(clicked, 1);
});

test("Sicherung: Fehler und Warnung je einmal, Erfolg oder neuer Ordner setzt zurück", () => {
  const { Notification, shown } = fakeNotification();
  const notifier = createBackupNotifier({ Notification });
  const failed = { ok: false, error: "kaputt" };
  notifier.report(failed);
  notifier.report(failed);
  assert.strictEqual(shown.length, 1);
  notifier.resetError();
  notifier.report(failed);
  notifier.report({ ok: true });
  notifier.report(failed);
  assert.strictEqual(shown.length, 3);
  notifier.report({ ok: true, warning: "halb" });
  notifier.report({ ok: true, warning: "halb" });
  assert.strictEqual(shown.length, 4);
  assert.match(shown[3].options.title, /unvollständig/);
});
