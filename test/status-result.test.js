"use strict";

// Status ist allein maßgeblich (B3-1): Nachweis, Abschlussdatum und die
// Übernahme des früheren Feldes "Ergebnis" (Schema 14).

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  openDatabase,
  createApplication,
  updateApplication,
  updateStatusHistoryEntry,
  listApplications,
  replaceState,
  SCHEMA_VERSION,
} = require("../src/domain");
const { buildProofRows } = require("../src/proofExport");
const { buildImportPreview } = require("../src/csvImport");
const { localDayString } = require("../src/applicationFields");

const at = day => new Date(`${day}T10:00:00`).toISOString();
const get = (db, id) => listApplications(db).find(a => a.id === id);
const proofText = app => buildProofRows([app])[0].result;

test("Nachweis folgt dem Status, auch nach einer Absage", () => {
  const db = openDatabase({ memory: true });
  const { id } = createApplication(db, { company: "Acme", status: "applied", applied_at: "2026-11-02" });
  updateApplication(db, id, { status: "rejected", status_changed_at: "2026-11-10" });
  assert.strictEqual(proofText(get(db, id)), "Absage erhalten (10.11.2026)");

  // Das Formular schickt das bisherige Datum unverändert mit.
  updateApplication(db, id, { status: "offer", closed_at: "2026-11-10" });
  assert.strictEqual(get(db, id).closed_at, null);
  assert.strictEqual(proofText(get(db, id)), "Angebot");

  updateApplication(db, id, { status: "hired", closed_at: "" });
  assert.strictEqual(get(db, id).closed_at, localDayString());

  // Keine Rückmeldung ist kein Abschluss: eine Antwort kann noch kommen.
  updateApplication(db, id, { status: "no_response", closed_at: localDayString() });
  assert.strictEqual(get(db, id).closed_at, null);
  assert.strictEqual(proofText(get(db, id)), "Keine Rückmeldung");
});

test("ein neu eingetragenes Abschlussdatum hat Vorrang", () => {
  const db = openDatabase({ memory: true });
  const { id } = createApplication(db, { company: "Acme", status: "applied" });
  updateApplication(db, id, { status: "rejected", closed_at: "2026-10-01" });
  assert.strictEqual(get(db, id).closed_at, "2026-10-01");
});

const oldRow = (id, status, extra) => ({
  id,
  company: `Firma ${id}`,
  status,
  applied_at: "2026-11-02",
  created_at: at("2026-11-02"),
  status_history: [{ from: null, to: status, at: at("2026-11-02") }],
  ...extra,
});

function oldState(applications, trash = []) {
  return { meta: { schemaVersion: 13, nextApplicationId: 99 }, applications, trash };
}

const ROWS = [
  // gleichbedeutend
  oldRow(1, "rejected", { result: "rejected", closed_at: "2026-11-10" }),
  // nur das Ergebnis eingetragen, Status nie nachgezogen
  oldRow(2, "applied", { result: "rejected", closed_at: "2026-11-10", notes: "Notiz" }),
  // Status nach der Absage geändert (der gemeldete Fehler)
  oldRow(3, "offer", {
    result: "rejected",
    closed_at: "2026-11-10",
    status_history: [{ from: "rejected", to: "offer", at: at("2026-11-20") }],
  }),
  // zwei Abschlüsse, die sich widersprechen
  oldRow(4, "withdrawn", { result: "offer_accepted", closed_at: "2026-11-10", notes: "Notiz" }),
  // ohne Abschlussdatum und ohne Wechsel
  oldRow(5, "interview", { result: "no_response" }),
  // Keine Rückmeldung mit dem früher automatisch gesetzten Datum
  oldRow(7, "no_response", { result: "no_response", closed_at: "2026-11-10" }),
  oldRow(8, "applied", { result: "no_response", closed_at: "2026-11-10" }),
];

function checkMigrated(db) {
  const [same, adopted, stale, conflict, undated] = [1, 2, 3, 4, 5].map(id => get(db, id));
  assert.ok(listApplications(db).every(a => !("result" in a)));

  assert.strictEqual(same.notes, null);
  assert.strictEqual(proofText(same), "Absage erhalten (10.11.2026)");

  assert.strictEqual(adopted.status, "rejected");
  assert.strictEqual(adopted.notes, "Notiz");
  assert.strictEqual(proofText(adopted), "Absage erhalten (10.11.2026)");
  assert.deepStrictEqual(
    adopted.status_history.map(e => [e.from, e.to]),
    [
      [null, "applied"],
      ["applied", "rejected"],
    ],
  );

  assert.strictEqual(proofText(stale), "Angebot");
  assert.strictEqual(stale.closed_at, null);
  assert.strictEqual(stale.notes, "Früheres Feld „Ergebnis“: Absage erhalten (10.11.2026)");

  assert.strictEqual(conflict.status, "withdrawn");
  assert.strictEqual(conflict.notes, "Notiz\nFrüheres Feld „Ergebnis“: Zusage / Einstellung (10.11.2026)");

  assert.strictEqual(undated.status, "no_response");
  assert.strictEqual(undated.status_history.length, 1);

  for (const id of [7, 8]) {
    const silent = get(db, id);
    assert.deepStrictEqual([silent.status, silent.closed_at, silent.notes], ["no_response", null, null]);
  }
}

test("Migration auf Schema 14: Datei laden, speichern, erneut laden", t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bc-result-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "apptracker.json");
  const trashed = { deleted_at: at("2026-11-12"), application: oldRow(6, "applied", { result: "rejected", closed_at: "2026-11-10" }) };
  fs.writeFileSync(file, JSON.stringify(oldState(ROWS, [trashed])));

  const db = openDatabase({ path: file });
  assert.strictEqual(db.recovery, null);
  checkMigrated(db);
  assert.strictEqual(db.state.trash[0].application.status, "rejected");

  updateApplication(db, 1, { role: "Dev" });
  const reopened = openDatabase({ path: file });
  assert.strictEqual(reopened.state.meta.schemaVersion, SCHEMA_VERSION);
  checkMigrated(reopened);
  // Der Stand vor der Umstellung liegt im Backup.
  assert.strictEqual(JSON.parse(fs.readFileSync(`${file}.bak1`, "utf8")).applications[1].result, "rejected");
});

test("alte Sicherungen werden beim Wiederherstellen ebenso übernommen", () => {
  const db = openDatabase({ memory: true });
  replaceState(db, oldState(ROWS));
  checkMigrated(db);
});

test("ein korrigiertes Datum des Statuswechsels nimmt das Abschlussdatum mit", () => {
  const db = openDatabase({ memory: true });
  replaceState(db, {
    meta: { schemaVersion: SCHEMA_VERSION, nextApplicationId: 2 },
    applications: [
      oldRow(1, "rejected", {
        closed_at: "2026-11-10",
        status_history: [{ from: "applied", to: "rejected", at: at("2026-11-10") }],
      }),
    ],
  });
  updateStatusHistoryEntry(db, 1, 0, "2026-11-08");
  assert.strictEqual(get(db, 1).closed_at, "2026-11-08");
});

test("CSV-Import: Ergebnisspalte wird zum Status, ein Abschluss hat Vorrang", () => {
  const preview = buildImportPreview(
    [
      "Firma;Ergebnis;Status",
      "A;Zusage / Einstellung (10.11.2026);",
      "B;Absage;Beworben",
      "C;Eingangsbestätigung;Vorstellungsgespräch",
      "D;Keine Rückmeldung (10.11.2026);Beworben",
    ].join("\n"),
  );
  const [a, b, c, d] = preview.rows.map(r => r.input);
  assert.deepStrictEqual([a.status, a.closed_at], ["hired", "2026-11-10"]);
  assert.strictEqual(b.status, "rejected");
  assert.strictEqual(c.status, "interview");
  assert.deepStrictEqual([d.status, d.closed_at], ["no_response", undefined]);
});
