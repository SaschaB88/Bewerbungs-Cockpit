"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { DEFAULT_SETTINGS, normalizeAppSettings, parseBoundedInt } = require("../src/appSettings");
const { openDatabase, createApplication, getSettings, updateSettings, SCHEMA_VERSION } = require("../src/domain");
const { collectReminders, groupReminders, buildIcs } = require("../src/reminders");
const { annotateNoResponseSuggestions } = require("../src/statusWorkflow");

const NOW = new Date(2026, 10, 18, 9, 0);
const DAY_MS = 24 * 60 * 60 * 1000;

function makeTempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "apptracker-settings-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function openTemp(t) {
  return openDatabase({ path: path.join(makeTempDir(t), "apptracker.json") });
}

test("Standardwerte entsprechen dem bisherigen Verhalten", () => {
  assert.deepStrictEqual(
    { ...DEFAULT_SETTINGS },
    {
      follow_up_days: 14,
      no_response_days: 42,
      upcoming_days: 7,
      event_minutes: 60,
      reminders_enabled: true,
      cost_reminders_enabled: true,
      theme: null,
    },
  );
  assert.strictEqual(SCHEMA_VERSION, 15);
});

test("normalizeAppSettings ersetzt Fehlendes und Ungültiges durch Standardwerte", () => {
  assert.deepStrictEqual(normalizeAppSettings(undefined), { ...DEFAULT_SETTINGS });
  assert.deepStrictEqual(
    normalizeAppSettings({ follow_up_days: "21", no_response_days: 0, upcoming_days: 1.5, event_minutes: "abc", reminders_enabled: "ja" }),
    { ...DEFAULT_SETTINGS, follow_up_days: 21 },
  );
  assert.strictEqual(parseBoundedInt("upcoming_days", 61), undefined);
  assert.strictEqual(parseBoundedInt("event_minutes", " 90 "), 90);
});

test("getSettings liefert Standardwerte, updateSettings speichert und erkennt Unverändertes", t => {
  const db = openTemp(t);
  const defaults = getSettings(db);
  assert.strictEqual(defaults.follow_up_days, 14);
  assert.strictEqual(defaults.reminders_enabled, true);
  assert.deepStrictEqual(updateSettings(db, { follow_up_days: "10", reminders_enabled: false, event_minutes: 45 }), { changes: 1 });
  const s = getSettings(db);
  assert.deepStrictEqual([s.follow_up_days, s.reminders_enabled, s.event_minutes, s.no_response_days], [10, false, 45, 42]);
  assert.deepStrictEqual(updateSettings(db, { follow_up_days: 10, reminders_enabled: false }), { changes: 0 });
});

test("updateSettings prüft Wertebereiche mit deutscher Meldung und ändert bei Fehler nichts", t => {
  const db = openTemp(t);
  assert.throws(() => updateSettings(db, { follow_up_days: 0 }), /Nachfassen nach \(Tage\).*zwischen 1 und 365/);
  assert.throws(() => updateSettings(db, { no_response_days: "abc" }), /Keine Rückmeldung/);
  assert.throws(() => updateSettings(db, { upcoming_days: 61 }), /zwischen 1 und 60/);
  assert.throws(() => updateSettings(db, { event_minutes: 4 }), /zwischen 5 und 1440/);
  assert.throws(() => updateSettings(db, { reminders_enabled: "ja" }), /Invalid value/);
  assert.strictEqual(getSettings(db).follow_up_days, 14);
});

test("Einstellungen überstehen Neustart und alte Dateien ohne die neuen Felder", t => {
  const file = path.join(makeTempDir(t), "apptracker.json");
  const db = openDatabase({ path: file });
  updateSettings(db, { upcoming_days: 14, applicant_name: "Max" });
  const reopened = openDatabase({ path: file });
  assert.strictEqual(getSettings(reopened).upcoming_days, 14);
  assert.strictEqual(getSettings(reopened).applicant_name, "Max");
  // Datei im Format 10: settings ohne Schwellenwerte
  const saved = JSON.parse(fs.readFileSync(file, "utf8"));
  saved.meta.schemaVersion = 10;
  saved.settings = { applicant_name: "Erika", monthly_goal: 4 };
  fs.writeFileSync(file, JSON.stringify(saved));
  const old = openDatabase({ path: file });
  assert.strictEqual(old.recovery, null);
  const s = getSettings(old);
  assert.deepStrictEqual([s.applicant_name, s.monthly_goal, s.follow_up_days, s.no_response_days, s.reminders_enabled], ["Erika", 4, 14, 42, true]);
  assert.strictEqual(old.state.meta.schemaVersion, 15);
});

test("Erinnerungen: eigene Schwellen für „Nachfassen?“ und „Als Nächstes“", t => {
  const db = openTemp(t);
  const app = createApplication(db, { company: "Acme", role: "Dev", status: "applied", applied_at: "2026-11-10" });
  const apps = [
    {
      ...app,
      id: 1,
      status: "applied",
      applied_at: "2026-11-10",
      created_at: new Date(NOW.valueOf() - 8 * DAY_MS).toISOString(),
      deadline: null,
      follow_up_at: null,
    },
  ];
  assert.strictEqual(collectReminders(apps, [], NOW).filter(i => i.bucket === "hint").length, 0);
  const hints = collectReminders(apps, [], NOW, { followUpDays: 7 }).filter(i => i.bucket === "hint");
  assert.strictEqual(hints.length, 1);
  assert.match(hints[0].when, /seit mindestens 7 Tagen/);

  const planned = [{ id: 2, company: "Beta", role: "QA", status: "planned", deadline: "2026-11-30", created_at: "2026-11-01T00:00:00.000Z" }];
  assert.strictEqual(groupReminders(collectReminders(planned, [], NOW)).total, 0);
  assert.strictEqual(groupReminders(collectReminders(planned, [], NOW, { upcomingDays: 14 })).counts.week, 1);
});

test("„Keine Rückmeldung?“ folgt der eingestellten Schwelle", () => {
  const app = { id: 1, status: "applied", applied_at: "2026-10-20", created_at: "2026-10-20T10:00:00.000Z", status_history: [] };
  const flag = days => annotateNoResponseSuggestions([app], [], NOW, days)[0].no_response_suggested;
  assert.strictEqual(flag(42), false);
  assert.strictEqual(flag(20), true);
  assert.strictEqual(annotateNoResponseSuggestions([app], [], NOW)[0].no_response_suggested, false);
});

test("Kalenderdatei: Dauer aus den Einstellungen, Standard 60 Minuten", () => {
  const activity = { id: 1, type: "interview", date: new Date(2026, 10, 20, 10, 0).toISOString() };
  const lines = ics => ics.split("\r\n");
  const span = ics => {
    const get = k =>
      lines(ics)
        .find(l => l.startsWith(k))
        .split(":")[1];
    const s = get("DTSTART"),
      e = get("DTEND");
    const toMs = v => Date.UTC(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8), +v.slice(9, 11), +v.slice(11, 13));
    return (toMs(e) - toMs(s)) / 60000;
  };
  assert.strictEqual(span(buildIcs(activity, { company: "Acme" }, NOW)), 60);
  assert.strictEqual(span(buildIcs(activity, { company: "Acme" }, NOW, 90)), 90);
});

test("„Nachfassen?“ muss kleiner sein als „Keine Rückmeldung?“", t => {
  const { thresholdOrderError } = require("../src/appSettings");
  assert.strictEqual(thresholdOrderError({ follow_up_days: 14, no_response_days: 42 }), null);
  assert.match(thresholdOrderError({ follow_up_days: 42, no_response_days: 42 }), /kleiner/);
  const db = openTemp(t);
  assert.throws(() => updateSettings(db, { follow_up_days: 50 }), /kleiner/);
  assert.throws(() => updateSettings(db, { no_response_days: 10 }), /kleiner/);
  assert.throws(() => updateSettings(db, { follow_up_days: 30, no_response_days: 30 }), /kleiner/);
  assert.deepStrictEqual([getSettings(db).follow_up_days, getSettings(db).no_response_days], [14, 42]);
  updateSettings(db, { follow_up_days: 30, no_response_days: 31 });
  assert.strictEqual(getSettings(db).no_response_days, 31);
});

test("Design (B2-5): Standard null, prüfen, speichern, Neustart und Sicherung", t => {
  const file = path.join(makeTempDir(t), "apptracker.json");
  const db = openDatabase({ path: file });
  assert.strictEqual(getSettings(db).theme, null);
  assert.throws(() => updateSettings(db, { theme: "neon" }), /theme/);
  assert.throws(() => updateSettings(db, { theme: 5 }), /theme/);
  assert.deepStrictEqual(updateSettings(db, { theme: "light" }), { changes: 1 });
  assert.deepStrictEqual(updateSettings(db, { theme: "light" }), { changes: 0 });
  assert.strictEqual(getSettings(openDatabase({ path: file })).theme, "light");
  assert.deepStrictEqual(updateSettings(db, { theme: null }), { changes: 1 });
  assert.strictEqual(getSettings(db).theme, null);
  assert.strictEqual(normalizeAppSettings({ theme: "dark" }).theme, "dark");
  assert.strictEqual(normalizeAppSettings({ theme: "<b>" }).theme, null);
});

test("Design (B2-5): Einstellung kommt in die Sicherung", t => {
  const { createBackup, parseBackup } = require("../src/backup");
  const dir = makeTempDir(t);
  const db = openDatabase({ path: path.join(dir, "apptracker.json") });
  updateSettings(db, { theme: "dark" });
  const docs = path.join(dir, "documents");
  fs.mkdirSync(docs, { recursive: true });
  const backup = createBackup(db, docs);
  assert.strictEqual(backup.data.settings.theme, "dark");
  assert.ok(parseBackup);
});
