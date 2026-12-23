"use strict";

const test = require("node:test");
const assert = require("node:assert");

const {
  openDatabase,
  createApplication,
  bulkUpdateApplications,
  listApplications,
  listTags,
  deleteApplication,
  MAX_TAGS_PER_APPLICATION,
} = require("../src/domain");

function setup(n = 3, extra = {}) {
  const db = openDatabase({ memory: true });
  const ids = [];
  for (let i = 0; i < n; i += 1) {
    ids.push(createApplication(db, { company: `Firma ${i + 1}`, status: "applied", applied_at: "2026-11-01", ...extra }).id);
  }
  return { db, ids };
}

const row = (db, id) => listApplications(db).find(a => a.id === id);

test("Sammel-Status schreibt Historie, Datum und mit Datum je Bewerbung", () => {
  const { db, ids } = setup();
  const res = bulkUpdateApplications(db, ids, { status: "no_response", status_changed_at: "2026-12-01" });
  assert.deepStrictEqual(res, { changes: 3, skipped: 0, total: 3 });
  for (const id of ids) {
    const app = db.state.applications.find(a => a.id === id);
    assert.strictEqual(app.status, "no_response");
    assert.strictEqual(app.status_history.length, 2);
    const last = app.status_history.find(h => h.to === "no_response");
    assert.strictEqual(last.from, "applied");
    assert.strictEqual(last.to, "no_response");
    assert.ok(last.at.startsWith("2026-12-01") || last.at.startsWith("2026-11-30"));
  }
});

test("Status verlassen von 'Geplant' setzt fehlendes Bewerbungsdatum wie die Einzeländerung", () => {
  const db = openDatabase({ memory: true });
  const { id } = createApplication(db, { company: "Plan AG", status: "planned" });
  db.state.applications[0].applied_at = null;
  bulkUpdateApplications(db, [id], { status: "applied", status_changed_at: "2026-12-02" });
  assert.strictEqual(db.state.applications[0].applied_at, "2026-12-02");
});

test("Sammel-Status mit archive archiviert im selben Schritt", () => {
  const { db, ids } = setup();
  const res = bulkUpdateApplications(db, ids, { status: "rejected", status_changed_at: "2026-12-01", archive: true });
  assert.strictEqual(res.changes, 3);
  assert.ok(ids.every(id => row(db, id).status === "rejected" && row(db, id).archived === true));
});

test("Ungültiges archive ändert nichts", () => {
  const { db, ids } = setup();
  assert.throws(() => bulkUpdateApplications(db, ids, { status: "rejected", archive: "ja" }), /Invalid archive value/);
  assert.ok(ids.every(id => row(db, id).status === "applied" && row(db, id).archived === false));
});

test("Archivieren und Dearchivieren; unveränderte Bewerbungen zählen nicht", () => {
  const { db, ids } = setup();
  assert.strictEqual(bulkUpdateApplications(db, [ids[0]], { archived: true }).changes, 1);
  const res = bulkUpdateApplications(db, ids, { archived: true });
  assert.strictEqual(res.changes, 2);
  assert.ok(ids.every(id => row(db, id).archived === true));
  bulkUpdateApplications(db, ids, { archived: false });
  assert.ok(ids.every(id => row(db, id).archived === false));
});

test("Tag hinzufügen behält vorhandene Tags, ignoriert Groß-/Kleinschreibung und Doppelte", () => {
  const { db, ids } = setup(3);
  const { id } = createApplication(db, { company: "Mit Tag", tags: ["Remote", "Alt"] });
  const res = bulkUpdateApplications(db, [...ids, id], { add_tag: "remote" });
  assert.strictEqual(res.changes, 3, "die Bewerbung mit Tag bleibt unverändert");
  assert.deepStrictEqual(row(db, id).tags, ["Alt", "Remote"]);
  assert.deepStrictEqual(row(db, ids[0]).tags, ["Remote"]);
  assert.deepStrictEqual(
    listTags(db).map(t => [t.name, t.count]),
    [
      ["Alt", 1],
      ["Remote", 4],
    ],
  );
});

test("Alles oder nichts: Tag-Grenze bei einer Bewerbung rollt alle Änderungen zurück", () => {
  const { db, ids } = setup(2);
  const full = createApplication(db, {
    company: "Voll GmbH",
    tags: Array.from({ length: MAX_TAGS_PER_APPLICATION }, (_, i) => `t${i}`),
  }).id;
  const before = JSON.stringify(db.state);
  assert.throws(() => bulkUpdateApplications(db, [...ids, full], { add_tag: "neu" }), /Voll GmbH: Höchstens/);
  assert.strictEqual(JSON.stringify(db.state), before);
});

test("Ungültiger Status ändert nichts und wirft", () => {
  const { db, ids } = setup(2);
  const before = JSON.stringify(db.state);
  assert.throws(() => bulkUpdateApplications(db, ids, { status: "gibt-es-nicht" }));
  assert.strictEqual(JSON.stringify(db.state), before);
});

test("Eingaben werden geprüft: leere Auswahl, mehrere Aktionen, ungültige IDs", () => {
  const { db, ids } = setup(1);
  assert.throws(() => bulkUpdateApplications(db, [], { archived: true }), /No applications selected/);
  assert.throws(() => bulkUpdateApplications(db, ids, {}), /Exactly one/);
  assert.throws(() => bulkUpdateApplications(db, ids, { archived: true, add_tag: "x" }), /Exactly one/);
  assert.throws(() => bulkUpdateApplications(db, ["abc"], { archived: true }), /Invalid id/);
  assert.throws(() => bulkUpdateApplications(db, ids, { add_tag: "a, b" }), /Exactly one tag/);
  assert.throws(() => bulkUpdateApplications(db, ids, { archived: "ja" }), /Invalid archived/);
});

test("Gelöschte oder unbekannte IDs werden übersprungen und gemeldet", () => {
  const { db, ids } = setup(2);
  deleteApplication(db, ids[1]);
  const res = bulkUpdateApplications(db, [ids[0], ids[1], 9999], { archived: true });
  assert.deepStrictEqual(res, { changes: 1, skipped: 2, total: 3 });
});

test("Doppelte IDs werden nur einmal bearbeitet", () => {
  const { db, ids } = setup(1);
  const res = bulkUpdateApplications(db, [ids[0], ids[0]], { status: "interview" });
  assert.strictEqual(res.total, 1);
  assert.strictEqual(db.state.applications[0].status_history.length, 2);
});
