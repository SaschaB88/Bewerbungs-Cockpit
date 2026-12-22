"use strict";

// Laden bei fehlender oder inhaltlich falscher Datenbankdatei.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase, createApplication, deleteApplication, listTrash, purgeExpiredTrash } = require("../src/domain");
const { parseBackup } = require("../src/backup");
const { recoveryMessage } = require("../src/recoveryMessage");

function makeFile(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bc-recovery-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, "apptracker.json");
}

const companies = db => db.state.applications.map(row => row.company);
const row = (id, company) => ({ id, company, created_at: "2026-10-01T10:00:00.000Z" });
const stateWith = (...applications) => JSON.stringify({ meta: {}, applications });

test("Erster Start ohne Datei und ohne Backups: leer und ohne Meldung", t => {
  const db = openDatabase({ path: makeFile(t) });
  assert.strictEqual(db.recovery, null);
});

for (const suffix of [".bak1", ".bak4", ".daily-2026-10-02", ".weekly-2026-W40"]) {
  test(`fehlende Datei wird aus ${suffix} geladen und gemeldet`, t => {
    const file = makeFile(t);
    fs.writeFileSync(`${file}${suffix}`, stateWith(row(1, "Gerettet")));
    const db = openDatabase({ path: file });
    assert.deepStrictEqual(companies(db), ["Gerettet"]);
    assert.strictEqual(db.recovery.missing, true);
    assert.strictEqual(db.recovery.restoredFrom, `${file}${suffix}`);
    assert.strictEqual(db.readOnly, false);
    assert.match(recoveryMessage(db.recovery), /apptracker\.json fehlt[\s\S]*Backup wiederhergestellt/);

    createApplication(db, { company: "Neu" });
    assert.deepStrictEqual(companies(openDatabase({ path: file })), ["Gerettet", "Neu"]);
    assert.ok(fs.existsSync(`${file}${suffix}`), "Backup bleibt liegen");
  });
}

const WRONG = {
  "{}": "{}",
  "ohne meta": JSON.stringify({ applications: [] }),
  "meta als Liste": JSON.stringify({ meta: [], applications: [] }),
  "ohne applications": JSON.stringify({ meta: {} }),
  "applications als Objekt": JSON.stringify({ meta: {}, applications: {} }),
  "contacts als Text": JSON.stringify({ meta: {}, applications: [], contacts: "x" }),
  "trash als Zahl": JSON.stringify({ meta: {}, applications: [], trash: 3 }),
  "settings als Liste": JSON.stringify({ meta: {}, applications: [], settings: [] }),
};

for (const [name, content] of Object.entries(WRONG)) {
  test(`falscher Inhalt (${name}) gilt als beschädigt und verdrängt kein Backup`, t => {
    const file = makeFile(t);
    fs.writeFileSync(file, content);
    fs.writeFileSync(`${file}.bak1`, stateWith(row(1, "Gerettet")));
    const db = openDatabase({ path: file });
    assert.ok(db.recovery.error);
    assert.strictEqual(db.recovery.restoredFrom, `${file}.bak1`);
    assert.strictEqual(fs.readFileSync(db.recovery.corruptCopyPath, "utf8"), content);
    assert.deepStrictEqual(companies(db), ["Gerettet"]);
    createApplication(db, { company: "Neu" });
    assert.match(fs.readFileSync(`${file}.bak1`, "utf8"), /Gerettet/, "falscher Stand nicht rotiert");
    assert.ok(!fs.existsSync(`${file}.bak2`));
  });
}

test("Backup mit falschem Inhalt wird übersprungen", t => {
  const file = makeFile(t);
  fs.writeFileSync(`${file}.bak1`, "{}");
  fs.writeFileSync(`${file}.bak2`, stateWith(row(1, "Gerettet")));
  assert.strictEqual(openDatabase({ path: file }).recovery.restoredFrom, `${file}.bak2`);
});

test("unlesbare Einträge werden gezählt, gemeldet und das Original gesichert", t => {
  const file = makeFile(t);
  const content = JSON.stringify({
    meta: {},
    applications: [row(1, "Acme"), null, "kaputt", []],
    documents: [{ id: 1 }],
    trash: [{ application: null }, { application: row(2, "Alt"), activities: [7] }],
  });
  fs.writeFileSync(file, content);
  const db = openDatabase({ path: file });
  assert.deepStrictEqual(companies(db), ["Acme"]);
  assert.strictEqual(db.recovery.droppedRows, 6);
  assert.strictEqual(db.recovery.restoredFrom, null);
  assert.strictEqual(db.readOnly, false);
  assert.strictEqual(fs.readFileSync(db.recovery.corruptCopyPath, "utf8"), content);
  assert.match(recoveryMessage(db.recovery), /6 Einträge/);
});

test("nach dem Laden aus einem alten Backup beginnt die Papierkorb-Frist neu", t => {
  const file = makeFile(t);
  const first = openDatabase({ path: file });
  first.now = () => new Date("2026-01-01T10:00:00Z");
  deleteApplication(first, createApplication(first, { company: "Alt" }).id);
  fs.renameSync(file, `${file}.bak1`);
  const db = openDatabase({ path: file });
  assert.strictEqual(purgeExpiredTrash(db).length, 0);
  assert.strictEqual(listTrash(db)[0].days_left, 30);
});

test("Sicherung mit falschem Inhalt wird abgewiesen, verworfene Einträge stehen in der Vorschau", () => {
  const wrap = data => JSON.stringify({ format: "bewerbungs-cockpit-backup", formatVersion: 1, data, files: [] });
  assert.throws(() => parseBackup(wrap({})), /meta/);
  assert.throws(() => parseBackup(wrap({ meta: {}, applications: {} })), /applications/);
  assert.strictEqual(parseBackup(wrap({ meta: {}, applications: [null] })).summary.droppedRows, 1);
});

test("fehlende Datei, Backup aus neuerer Version: nur lesend, mit Angabe des Backups", t => {
  const file = makeFile(t);
  fs.writeFileSync(`${file}.bak1`, JSON.stringify({ meta: { schemaVersion: 999 }, applications: [row(1, "Zukunft")] }));
  const db = openDatabase({ path: file });
  assert.strictEqual(db.readOnly, true);
  assert.strictEqual(db.recovery.missing, true);
  const message = recoveryMessage(db.recovery);
  assert.match(message, /neueren Version/);
  assert.ok(message.includes(`${file}.bak1`));
});

test("nach dem Laden aus einem alten Backup werden vorhandene Dokument-IDs übersprungen", t => {
  const file = makeFile(t);
  fs.writeFileSync(`${file}.bak1`, stateWith(row(1, "Alt")));
  const folder = path.join(path.dirname(file), "documents", "40");
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, "70-waise.pdf"), "x");
  const db = openDatabase({ path: file });
  assert.strictEqual(createApplication(db, { company: "Neu" }).id, 41);
  assert.strictEqual(db.state.meta.nextDocumentId, 71);
});
