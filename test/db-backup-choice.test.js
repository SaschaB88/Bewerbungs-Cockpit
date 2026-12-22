"use strict";

// Wahl des Backups, Rotation bei gesperrten Dateien, neuere Versionen.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase, createApplication, SCHEMA_VERSION } = require("../src/domain");

function makeFile(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bc-choice-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, "apptracker.json");
}

const companies = db => db.state.applications.map(row => row.company);
const content = (company, schemaVersion = SCHEMA_VERSION) =>
  JSON.stringify({
    meta: { schemaVersion },
    applications: [{ id: 1, company, created_at: "2026-10-01T10:00:00.000Z" }],
  });

function write(file, text, day) {
  fs.writeFileSync(file, text);
  const time = new Date(Date.UTC(2026, 9, day));
  fs.utimesSync(file, time, time);
}

test("D4: das neueste gültige Backup gewinnt, nicht .bak1", t => {
  const file = makeFile(t);
  fs.writeFileSync(file, "kaputt");
  write(`${file}.bak1`, content("Alt"), 1);
  write(`${file}.bak2`, content("Noch älter"), 1);
  write(`${file}.daily-2026-10-20`, content("Neu"), 20);
  write(`${file}.weekly-2026-W43`, "auch kaputt", 25);
  const db = openDatabase({ path: file });
  assert.strictEqual(db.recovery.restoredFrom, `${file}.daily-2026-10-20`);
  assert.deepStrictEqual(companies(db), ["Neu"]);
});

test("D4: bei gleicher Änderungszeit zählt .bak1", t => {
  const file = makeFile(t);
  fs.writeFileSync(file, "kaputt");
  write(`${file}.daily-2026-10-01`, content("Tag"), 1);
  write(`${file}.bak1`, content("Rotation"), 1);
  assert.strictEqual(openDatabase({ path: file }).recovery.restoredFrom, `${file}.bak1`);
});

// Simuliert eine Datei, die ein anderes Programm sperrt.
function lock(t, lockedPath) {
  const fail = () => Object.assign(new Error("EBUSY: resource busy or locked"), { code: "EBUSY" });
  for (const name of ["renameSync", "copyFileSync", "rmSync"]) {
    const original = fs[name];
    t.mock.method(fs, name, (...args) => {
      const touched = name === "copyFileSync" ? [args[1]] : name === "renameSync" ? args.slice(0, 2) : [args[0]];
      if (touched.includes(lockedPath)) throw fail();
      return original.apply(fs, args);
    });
  }
}

for (const index of [1, 3, 5]) {
  test(`D6: gesperrte .bak${index} verhindert das Speichern nicht und kostet kein Backup`, t => {
    const file = makeFile(t);
    fs.writeFileSync(file, content("Stand"));
    for (let i = 1; i <= 5; i++) fs.writeFileSync(`${file}.bak${i}`, content(`Backup ${i}`));
    lock(t, `${file}.bak${index}`);
    const errors = [];
    // Mehrere Sitzungen: auch dann darf sich die Reihe nicht ausdünnen.
    for (let session = 0; session < 3; session++) {
      const db = openDatabase({ path: file });
      db.onBackupError = message => errors.push(message);
      createApplication(db, { company: `Neu ${session}` });
      createApplication(db, { company: `Neu ${session}b` });
    }
    assert.strictEqual(companies(openDatabase({ path: file })).length, 7);
    assert.strictEqual(errors.length, 3, "eine Meldung je Sitzung");
    assert.match(errors[0], /EBUSY/);
    for (let i = 1; i <= 5; i++) assert.match(fs.readFileSync(`${file}.bak${i}`, "utf8"), new RegExp(`Backup ${i}`));
    assert.ok(!fs.readdirSync(path.dirname(file)).some(name => name.endsWith(".rotating")));
  });
}

test("D6: Fehler bei Tagesbackups werden gemeldet, gespeichert wird trotzdem", t => {
  const file = makeFile(t);
  fs.writeFileSync(file, content("Stand"));
  const original = fs.copyFileSync;
  t.mock.method(fs, "copyFileSync", (from, to, ...rest) => {
    if (String(to).includes(".daily-")) throw new Error("ENOSPC");
    return original.call(fs, from, to, ...rest);
  });
  const db = openDatabase({ path: file });
  createApplication(db, { company: "Neu" });
  createApplication(db, { company: "Neu2" });
  assert.match(db.backupError, /ENOSPC/);
  assert.strictEqual(companies(openDatabase({ path: file })).length, 3);
});

test("D7: Backup aus neuerer Version wird nur lesend geladen", t => {
  const file = makeFile(t);
  fs.writeFileSync(file, "kaputt");
  const newer = content("Zukunft", SCHEMA_VERSION + 1);
  write(`${file}.bak1`, newer, 1);
  const db = openDatabase({ path: file });
  assert.strictEqual(db.readOnly, true);
  assert.strictEqual(db.recovery.newerSchema, true);
  assert.strictEqual(db.recovery.restoredFrom, `${file}.bak1`);
  assert.match(db.recovery.error, /neueren Version/);
  assert.throws(() => createApplication(db, { company: "Neu" }), /neueren Version/);
  assert.strictEqual(fs.readFileSync(file, "utf8"), "kaputt");
});

test("höchstens fünf .corrupt-Kopien, gleiche Inhalte nur einmal", t => {
  const file = makeFile(t);
  const copies = () =>
    fs
      .readdirSync(path.dirname(file))
      .filter(name => name.includes(".corrupt-"))
      .sort();
  const read = name => fs.readFileSync(path.join(path.dirname(file), name), "utf8");
  for (let i = 1; i <= 8; i++) {
    fs.writeFileSync(file, `kaputt ${i}`);
    openDatabase({ path: file });
  }
  assert.deepStrictEqual(
    copies().map(read),
    [4, 5, 6, 7, 8].map(i => `kaputt ${i}`),
  );
  const db = openDatabase({ path: file });
  assert.strictEqual(copies().length, 5);
  assert.strictEqual(fs.readFileSync(db.recovery.corruptCopyPath, "utf8"), "kaputt 8");
});
