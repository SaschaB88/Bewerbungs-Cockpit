"use strict";

// Gesprächsvorbereitung (Review 2, F12).

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  openDatabase,
  SCHEMA_VERSION,
  createApplication,
  deleteApplication,
  restoreApplication,
  createActivity,
  updateActivity,
  listActivities,
  runInTransaction,
  exportState,
  stateFromObject,
} = require("../src/domain");
const { createBackup, writeBackupFile, readBackupFile, restoreBackup } = require("../src/backup");
const { collectReminders } = require("../src/reminders");

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bc-prep-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "apptracker.json");
  const db = openDatabase({ path: file });
  const app = createApplication(db, { company: "Acme", role: "Dev", status: "applied" });
  return { dir, file, db, app };
}

const PREP = {
  questions: "  Wie läuft die Einarbeitung?  ",
  salary: "55.000 €",
  travel: "S-Bahn",
  checklist: [{ text: "Unterlagen", done: true }, { text: "  ", done: false }, { text: "Anfahrt prüfen" }],
};

test("Schema 13; neue Aktivität hat prep null", t => {
  const { db, app } = setup(t);
  assert.strictEqual(SCHEMA_VERSION, 15);
  const { id } = createActivity(db, { applicationId: app.id, type: "interview" });
  assert.strictEqual(listActivities(db).find(a => a.id === id).prep, null);
});

test("prep speichern: getrimmt, leere Checklistenzeilen entfallen, Neustart behält es", t => {
  const { db, file, app } = setup(t);
  const { id } = createActivity(db, { applicationId: app.id, type: "interview" });
  assert.deepStrictEqual(updateActivity(db, id, { prep: PREP }), { changes: 1 });
  const expected = {
    questions: "Wie läuft die Einarbeitung?",
    salary: "55.000 €",
    travel: "S-Bahn",
    checklist: [
      { text: "Unterlagen", done: true },
      { text: "Anfahrt prüfen", done: false },
    ],
  };
  assert.deepStrictEqual(listActivities(db)[0].prep, expected);
  // gleicher Inhalt noch einmal = keine Änderung
  assert.deepStrictEqual(updateActivity(db, id, { prep: expected }), { changes: 0 });
  const reopened = openDatabase({ path: file });
  assert.deepStrictEqual(listActivities(reopened)[0].prep, expected);
});

test("prep leeren und nur bei Vorstellungsgesprächen", t => {
  const { db, app } = setup(t);
  const { id } = createActivity(db, { applicationId: app.id, type: "interview", prep: { travel: "Bus" } });
  assert.strictEqual(listActivities(db)[0].prep.travel, "Bus");
  updateActivity(db, id, { prep: { questions: "", checklist: [] } });
  assert.strictEqual(listActivities(db)[0].prep, null);
  const other = createActivity(db, { applicationId: app.id, type: "follow_up" });
  assert.throws(() => updateActivity(db, other.id, { prep: { travel: "Bus" } }), /only available for interviews/);
  assert.throws(() => createActivity(db, { applicationId: app.id, type: "other", prep: { travel: "Bus" } }), /only available/);
});

test("ungültige prep-Eingaben werden abgelehnt und lassen den Stand unverändert", t => {
  const { db, app } = setup(t);
  const { id } = createActivity(db, { applicationId: app.id, type: "interview", prep: { salary: "50k" } });
  for (const bad of [
    "text",
    [],
    { questions: 5 },
    { questions: "x".repeat(2001) },
    { checklist: "a" },
    { checklist: [{ text: 1 }] },
    { checklist: [{ text: "x".repeat(201) }] },
    { checklist: Array.from({ length: 31 }, (_, i) => ({ text: `p${i}` })) },
  ]) {
    assert.throws(() => updateActivity(db, id, { prep: bad }), undefined, JSON.stringify(bad).slice(0, 40));
  }
  assert.strictEqual(listActivities(db)[0].prep.salary, "50k");
});

test("Typwechsel behält die Vorbereitung; Wechsel plus neue prep im selben Patch wird abgelehnt", t => {
  const { db, app } = setup(t);
  const { id } = createActivity(db, { applicationId: app.id, type: "interview", prep: { salary: "50k" } });
  updateActivity(db, id, { type: "other", typeDetail: "Probearbeit" });
  assert.strictEqual(listActivities(db)[0].prep.salary, "50k");
  assert.throws(() => updateActivity(db, id, { prep: { salary: "60k" } }));
  assert.strictEqual(listActivities(db)[0].prep.salary, "50k");
});

test("Rollback: scheitert das Speichern, bleibt prep unverändert", t => {
  const { db, app } = setup(t);
  const { id } = createActivity(db, { applicationId: app.id, type: "interview", prep: { salary: "50k" } });
  assert.throws(
    () =>
      runInTransaction(db, d => {
        updateActivity(d, id, { prep: { salary: "99k" } });
        throw new Error("später abgebrochen");
      }),
    /später abgebrochen/,
  );
  assert.strictEqual(listActivities(db)[0].prep.salary, "50k");
});

test("Papierkorb: prep wandert mit und kommt beim Wiederherstellen zurück", t => {
  const { db, file, app } = setup(t);
  const { id } = createActivity(db, { applicationId: app.id, type: "interview", prep: PREP });
  const before = listActivities(db)[0].prep;
  deleteApplication(db, app.id);
  assert.strictEqual(listActivities(db).length, 0);
  // Papierkorb übersteht einen Neustart samt prep
  const reopened = openDatabase({ path: file });
  restoreApplication(reopened, app.id);
  const restored = listActivities(reopened).find(a => a.id === id);
  assert.deepStrictEqual(restored.prep, before);
  // keine geteilte Referenz zwischen Papierkorb-Kopie und lebender Aktivität
  deleteApplication(reopened, app.id);
  const trashed = reopened.state.trash[0].activities[0];
  restoreApplication(reopened, app.id);
  trashed.prep.salary = "geändert";
  assert.strictEqual(listActivities(reopened)[0].prep.salary, "55.000 €");
});

test("Sicherung und Wiederherstellen enthalten prep", t => {
  const { dir, db, app } = setup(t);
  createActivity(db, { applicationId: app.id, type: "interview", prep: PREP });
  const before = listActivities(db)[0].prep;
  const root = path.join(dir, "docs");
  fs.mkdirSync(root, { recursive: true });
  const backup = createBackup(db, root, new Date("2026-11-18T10:00:00Z"));
  const file = `${root}.zip`;
  writeBackupFile(file, backup);
  const parsed = readBackupFile(file);
  const other = openDatabase({ path: path.join(dir, "other.json") });
  restoreBackup(other, root, parsed);
  assert.deepStrictEqual(listActivities(other)[0].prep, before);
  // exportState/stateFromObject (Auto-Backup-Pfad)
  const state = stateFromObject(JSON.parse(JSON.stringify(exportState(db))));
  assert.deepStrictEqual(state.activities[0].prep, before);
});

test("Datei aus Schema 12 ohne prep lädt mit prep null; kaputtes prep wird bereinigt", t => {
  const { dir, db, app } = setup(t);
  createActivity(db, { applicationId: app.id, type: "interview" });
  const raw = JSON.parse(JSON.stringify(exportState(db)));
  raw.meta.schemaVersion = 12;
  delete raw.activities[0].prep;
  const file = path.join(dir, "old.json");
  fs.writeFileSync(file, JSON.stringify(raw));
  assert.strictEqual(listActivities(openDatabase({ path: file }))[0].prep, null);
  raw.activities[0].prep = { questions: 5, salary: " ok ", checklist: [{ text: "a", done: 1 }, null, { text: "" }] };
  fs.writeFileSync(file, JSON.stringify(raw));
  assert.deepStrictEqual(listActivities(openDatabase({ path: file }))[0].prep, {
    questions: null,
    salary: "ok",
    travel: null,
    checklist: [{ text: "a", done: true }],
  });
});

test("Erinnerungen: Termin eines Vorstellungsgesprächs meldet Vorbereitung und Fortschritt", t => {
  const { db, app } = setup(t);
  const now = new Date(2026, 10, 18, 9, 0);
  const at = new Date(2026, 10, 19, 10, 0).toISOString();
  createActivity(db, { applicationId: app.id, type: "interview", date: at, prep: { checklist: [{ text: "a", done: true }, { text: "b" }] } });
  createActivity(db, { applicationId: app.id, type: "assessment", date: at });
  const items = collectReminders(db.state.applications, listActivities(db), now);
  const appts = items.filter(i => i.kind === "appointment");
  const interview = appts.find(i => i.activity_type === "interview");
  assert.strictEqual(interview.prep_available, true);
  assert.strictEqual(interview.has_prep, true);
  assert.deepStrictEqual(interview.prep_progress, { done: 1, total: 2 });
  assert.strictEqual(appts.find(i => i.activity_type === "assessment").prep_available, false);
});
