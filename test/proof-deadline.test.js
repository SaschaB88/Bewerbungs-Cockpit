"use strict";

// Abgabetermin für den Nachweis mit Erinnerung (N6)

const test = require("node:test");
const assert = require("node:assert");

const { openDatabase, createApplication, listApplications, recordProofSubmission, getSettings, updateSettings } = require("../src/domain");
const { buildProofReport } = require("../src/proofExport");
const { collectProofDeadlines } = require("../src/proofDeadline");
const { currentReminders } = require("../src/currentReminders");
const { groupReminders, notificationContent } = require("../src/reminders");
const { createReminderNotifier } = require("../electron/notifications");

const apps = (...days) => days.map((applied_at, i) => ({ id: i + 1, company: `Firma ${i + 1}`, status: "applied", applied_at }));
const submission = (from, to, ids) => ({ id: 1, exported_at: "2026-12-01T10:00:00.000Z", period_from: from, period_to: to, application_ids: ids });
const brief = items => items.map(i => [i.title, i.day, i.bucket, i.note]);

test("Einstellung: aus als Standard, 1 bis 31, leer oder 0 schaltet ab", () => {
  const db = openDatabase({ memory: true });
  assert.strictEqual(getSettings(db).proof_due_day, null);
  updateSettings(db, { proof_due_day: "5" });
  assert.strictEqual(getSettings(db).proof_due_day, 5);
  for (const bad of [32, -1, 1.5, "abc"]) {
    assert.throws(() => updateSettings(db, { proof_due_day: bad }), /Abgabetermin für den Nachweis muss eine ganze Zahl zwischen 1 und 31 sein/);
  }
  assert.strictEqual(getSettings(db).proof_due_day, 5);
  updateSettings(db, { proof_due_day: "0" });
  assert.strictEqual(getSettings(db).proof_due_day, null);
  assert.throws(() => updateSettings(db, { monthly_goal: 1000 }), /Das Monatsziel muss eine ganze Zahl zwischen 1 und 999 sein/);
});

test("ohne Abgabetermin keine Einträge", () => {
  assert.deepStrictEqual(collectProofDeadlines(apps("2026-11-03"), [], null, new Date(2026, 11, 5)), []);
});

test("Vorschau, heute und überfällig für den Vormonat", () => {
  const at = day => brief(collectProofDeadlines(apps("2026-11-03"), [], 12, new Date(2026, 11, day)));
  const entry = bucket => [["Nachweis für November", "2026-12-12", bucket, "noch nicht erstellt"]];
  assert.deepStrictEqual(at(4), []);
  assert.deepStrictEqual(at(5), entry("week"));
  assert.deepStrictEqual(at(12), entry("today"));
  assert.deepStrictEqual(at(14), entry("overdue"));
  const [late] = collectProofDeadlines(apps("2026-11-03"), [], 12, new Date(2026, 11, 14));
  assert.strictEqual(late.when, "fällig seit 2 Tagen");
  assert.deepStrictEqual(late.period, { from: "2026-11-01", to: "2026-11-30" });
});

test("Termin am Monatsanfang erscheint schon vor dem Monatswechsel, auch über den Jahreswechsel", () => {
  const items = collectProofDeadlines(apps("2026-12-03"), [], 1, new Date(2026, 11, 29));
  assert.deepStrictEqual(brief(items), [["Nachweis für Dezember", "2027-01-01", "week", "noch nicht erstellt"]]);
  const january = collectProofDeadlines(apps("2026-12-03"), [], 1, new Date(2027, 0, 2));
  assert.deepStrictEqual(brief(january), [["Nachweis für Dezember 2026", "2027-01-01", "overdue", "noch nicht erstellt"]]);
});

test("Tag 31: in kürzeren Monaten zählt der letzte Tag, Überfälliges überdauert den Monatswechsel", () => {
  assert.strictEqual(collectProofDeadlines(apps("2026-10-03"), [], 31, new Date(2026, 10, 30))[0].day, "2026-11-30");
  assert.strictEqual(collectProofDeadlines(apps("2027-01-03"), [], 31, new Date(2027, 1, 28))[0].day, "2027-02-28");
  assert.deepStrictEqual(brief(collectProofDeadlines(apps("2026-11-03"), [], 31, new Date(2027, 0, 1))), [
    ["Nachweis für November 2026", "2026-12-31", "overdue", "noch nicht erstellt"],
  ]);
});

test("nur der letzte verstrichene Termin ist überfällig", () => {
  const items = collectProofDeadlines(apps("2026-09-03", "2026-10-03", "2026-11-03"), [], 5, new Date(2026, 11, 8));
  assert.deepStrictEqual(brief(items), [["Nachweis für November", "2026-12-05", "overdue", "noch nicht erstellt"]]);
});

test("erstellter Nachweis erledigt den Termin, veralteter und leerer Monat erinnern nur bis zum Termin", () => {
  const november = submission("2026-11-01", "2026-11-30", [1]);
  const on = (list, subs, day) => brief(collectProofDeadlines(list, subs, 5, new Date(2026, 11, day))).map(i => i[3]);
  assert.deepStrictEqual(on(apps("2026-11-03"), [november], 5), []);
  assert.deepStrictEqual(on(apps("2026-11-03", "2026-11-28"), [november], 5), ["nicht mehr aktuell"]);
  assert.deepStrictEqual(on(apps("2026-11-03", "2026-11-28"), [november], 6), []);
  assert.deepStrictEqual(on([], [], 5), ["noch keine Bewerbungen eingetragen"]);
  assert.deepStrictEqual(on([], [], 6), []);
});

test("Datenbank: Termin steht bei den übrigen Erinnerungen und verschwindet mit dem Export", () => {
  const db = openDatabase({ memory: true });
  const now = new Date(2026, 11, 5, 9, 0);
  createApplication(db, { company: "Alpha", status: "applied", applied_at: "2026-11-20", follow_up_at: "2026-12-03" });
  assert.deepStrictEqual(
    currentReminders(db, now).map(i => i.kind),
    ["follow_up"],
  );
  updateSettings(db, { proof_due_day: 5 });
  const items = currentReminders(db, now);
  assert.deepStrictEqual(
    items.map(i => i.kind),
    ["follow_up", "proof"],
  );
  assert.deepStrictEqual(groupReminders(items).counts, { overdue: 1, today: 1, request: 0, week: 0, hint: 0 });
  const report = buildProofReport(listApplications(db), { from: "2026-11-01", to: "2026-11-30" }, null);
  recordProofSubmission(db, { period: report.period, format: "pdf", applications: report.applications });
  assert.deepStrictEqual(
    currentReminders(db, now).map(i => i.kind),
    ["follow_up"],
  );
  assert.deepStrictEqual(currentReminders(null), []);
});

test("Desktop-Benachrichtigung nennt den Nachweis, am Termin und nur einmal", () => {
  const shown = [];
  class Notification {
    static isSupported = () => true;
    constructor(options) {
      shown.push(options);
    }
    on() {}
    show() {}
  }
  let day = 4;
  const remind = () => collectProofDeadlines(apps("2026-11-03"), [], 5, new Date(2026, 11, day));
  const notify = createReminderNotifier({ Notification, getDb: () => null, currentReminders: remind });
  notify();
  assert.strictEqual(shown.length, 0);
  day = 5;
  notify();
  notify();
  assert.strictEqual(shown.length, 1);
  assert.strictEqual(shown[0].body, "Nachweis abgeben: Nachweis für November (noch nicht erstellt)");
  assert.match(notificationContent([...remind(), ...remind()]).body, /^2 heute fällig\. Zuerst: Nachweis abgeben/);
});
