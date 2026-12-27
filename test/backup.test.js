"use strict";

// Datensicherung: Export als JSON inkl. Dokumente und Wiederherstellen.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  openDatabase,
  createApplication,
  createContact,
  createActivity,
  deleteApplication,
  restoreApplication,
  listApplications,
  getSettings,
  updateSettings,
  runInTransaction,
  SCHEMA_VERSION,
} = require("../src/domain");
const { documentsRoot } = require("../src/documentStore");
const { attachDocuments, documentFilePath, purgeTrash } = require("../src/documentService");
const { BACKUP_FORMAT, createBackup, backupFileName, writeBackupFile, parseBackup, readBackupFile, restoreBackup } = require("../src/backup");
const { openZip } = require("../src/storage/zip");

// Sicherung im früheren Format: eine JSON-Datei mit den Dokumenten als Base64.
function legacyJson(backup) {
  const files = backup.files.map(({ source, ...entry }) => ({ ...entry, content: fs.readFileSync(source).toString("base64") }));
  return JSON.stringify({ ...backup, formatVersion: 1, files });
}

function setup(t, name = "userData") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bc-backup-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const userData = path.join(dir, name);
  fs.mkdirSync(userData, { recursive: true });
  const dbPath = path.join(userData, "apptracker.json");
  const db = openDatabase({ path: dbPath });
  const root = documentsRoot(userData);
  const source = (file, content) => {
    const full = path.join(dir, file);
    fs.writeFileSync(full, content);
    return full;
  };
  return { dir, userData, dbPath, db, root, source };
}

function fillSample(env) {
  const { db, root, source } = env;
  const app = createApplication(db, { company: "Acme GmbH", role: "Entwickler", status: "applied", applied_at: "2026-10-01" });
  createContact(db, { name: "Frau Muster", application_ids: [app.id] });
  createActivity(db, { application_id: app.id, type: "interview", date: "2026-10-10" });
  updateSettings(db, { applicant_name: "Max Mustermann", monthly_goal: 8 });
  const res = attachDocuments(db, root, { applicationId: app.id, kind: "cv" }, [source("Lebenslauf.pdf", "PDF-INHALT")]);
  assert.strictEqual(res.errors.length, 0);
  return { app, doc: res.added[0] };
}

test("createBackup enthält alle Daten und die Dokumente mit Prüfsumme", t => {
  const env = setup(t);
  fillSample(env);
  const backup = createBackup(env.db, env.root, new Date("2026-11-18T10:00:00Z"));
  assert.strictEqual(backup.format, BACKUP_FORMAT);
  assert.strictEqual(backup.schemaVersion, SCHEMA_VERSION);
  assert.deepStrictEqual(backup.counts, { applications: 1, companies: 1, contacts: 1, activities: 1, documents: 1, expenses: 0, trash: 0 });
  assert.strictEqual(backup.files.length, 1);
  assert.strictEqual(fs.readFileSync(backup.files[0].source, "utf8"), "PDF-INHALT");
  assert.match(backup.files[0].sha256, /^[0-9a-f]{64}$/);
  assert.deepStrictEqual(backup.missingDocuments, []);
  assert.strictEqual(backup.data.settings.applicant_name, "Max Mustermann");
});

test("createBackup meldet fehlende Dokumentdateien, statt abzubrechen", t => {
  const env = setup(t);
  const { doc } = fillSample(env);
  fs.rmSync(documentFilePath(env.db, env.root, doc.id));
  const backup = createBackup(env.db, env.root);
  assert.strictEqual(backup.files.length, 0);
  assert.deepStrictEqual(backup.missingDocuments, ["Lebenslauf.pdf"]);
});

test("backupFileName nutzt das lokale Datum", () => {
  assert.strictEqual(backupFileName(new Date(2026, 10, 18, 23, 30)), "Bewerbungs-Cockpit-Sicherung_2026-11-18.zip");
});

test("Sicherung und Wiederherstellung ergeben denselben Stand mit Dokumenten", t => {
  const source = setup(t, "quelle");
  fillSample(source);
  const file = path.join(source.dir, "sicherung.zip");
  const written = writeBackupFile(file, createBackup(source.db, source.root));
  assert.strictEqual(written.files, 1);

  const target = setup(t, "ziel");
  createApplication(target.db, { company: "Alt AG" });
  fs.mkdirSync(path.join(target.root, "99"), { recursive: true });
  fs.writeFileSync(path.join(target.root, "99", "1-alt.pdf"), "ALT");

  const parsed = readBackupFile(file);
  assert.strictEqual(parsed.summary.kind, "backup");
  assert.strictEqual(parsed.summary.counts.applications, 1);
  const res = restoreBackup(target.db, target.root, parsed);
  assert.strictEqual(res.files, 1);

  const apps = listApplications(target.db);
  assert.deepStrictEqual(
    apps.map(a => a.company),
    ["Acme GmbH"],
  );
  assert.strictEqual(getSettings(target.db).monthly_goal, 8);
  const docPath = documentFilePath(target.db, target.root, target.db.state.documents[0].id);
  assert.strictEqual(fs.readFileSync(docPath, "utf8"), "PDF-INHALT");

  // Vorheriger Stand ist aufgehoben.
  assert.ok(res.previousDatabase && fs.existsSync(res.previousDatabase));
  assert.match(fs.readFileSync(res.previousDatabase, "utf8"), /Alt AG/);
  assert.strictEqual(fs.readFileSync(path.join(res.previousDocuments, "99", "1-alt.pdf"), "utf8"), "ALT");
  assert.ok(!fs.existsSync(path.join(target.root, "99")));

  // Gespeichert: Neu geöffnet ist der wiederhergestellte Stand da.
  const reopened = openDatabase({ path: target.dbPath });
  assert.deepStrictEqual(
    listApplications(reopened).map(a => a.company),
    ["Acme GmbH"],
  );
});

test("parseBackup liest auch eine einfache apptracker.json (z. B. .bak)", t => {
  const env = setup(t);
  createApplication(env.db, { company: "Bak GmbH" });
  const parsed = parseBackup(fs.readFileSync(env.dbPath, "utf8"));
  assert.strictEqual(parsed.summary.kind, "database");
  assert.strictEqual(parsed.files.length, 0);
  assert.strictEqual(parsed.state.applications[0].company, "Bak GmbH");
});

test("parseBackup weist ungültige und manipulierte Dateien ab", t => {
  const env = setup(t);
  fillSample(env);
  const good = createBackup(env.db, env.root);
  const variant = fn => {
    const copy = JSON.parse(legacyJson(good));
    fn(copy);
    return JSON.stringify(copy);
  };
  assert.throws(() => parseBackup(""), /leer/);
  assert.throws(() => parseBackup("kein json"), /keine gültige JSON/);
  assert.throws(() => parseBackup("[]"), /keine Sicherung/);
  assert.throws(() => parseBackup(JSON.stringify({ foo: 1 })), /keine Sicherung/);
  assert.throws(
    () =>
      parseBackup(
        variant(b => {
          b.formatVersion = 99;
        }),
      ),
    /neueren Version/,
  );
  assert.throws(
    () =>
      parseBackup(
        variant(b => {
          b.data.meta.schemaVersion = SCHEMA_VERSION + 1;
        }),
      ),
    /neueren Version/,
  );
  assert.throws(
    () =>
      parseBackup(
        variant(b => {
          b.files[0].sha256 = "0".repeat(64);
        }),
      ),
    /Prüfsumme/,
  );
  assert.throws(
    () =>
      parseBackup(
        variant(b => {
          b.files[0].stored_name = "../../evil.exe";
        }),
      ),
    /ohne passenden Eintrag/,
  );
  assert.throws(
    () =>
      parseBackup(
        variant(b => {
          b.data.documents[0].stored_name = "1-evil.exe";
          b.files[0].stored_name = "1-evil.exe";
        }),
      ),
    /Dateityp nicht erlaubt/,
  );
  assert.throws(
    () =>
      parseBackup(
        variant(b => {
          b.files.push(b.files[0]);
        }),
      ),
    /doppelt/,
  );
});

test("Zweimal .bak wiederherstellen behält alle Dokumente", t => {
  const env = setup(t);
  const { doc } = fillSample(env);
  const bak = path.join(env.userData, "apptracker.json.bak1");
  fs.copyFileSync(env.dbPath, bak);

  const first = restoreBackup(env.db, env.root, readBackupFile(bak));
  restoreBackup(env.db, env.root, readBackupFile(bak));

  assert.strictEqual(fs.readFileSync(documentFilePath(env.db, env.root, doc.id), "utf8"), "PDF-INHALT");
  assert.strictEqual(first.previousDocuments, null, "Dokumentordner bleibt unberührt");
  assert.deepStrictEqual(
    fs.readdirSync(env.userData).filter(n => n.startsWith("documents.")),
    [],
  );
});

test("Datenbankdatei wiederherstellen setzt die ID-Zähler nicht zurück", t => {
  const env = setup(t);
  const { app, doc } = fillSample(env);
  const bak = path.join(env.userData, "apptracker.json.bak1");
  fs.copyFileSync(env.dbPath, bak);
  const newer = createApplication(env.db, { company: "Neuer AG" });
  const newerDoc = attachDocuments(env.db, env.root, { applicationId: newer.id, kind: "cv" }, [env.source("Neu.pdf", "NEU")]).added[0];

  restoreBackup(env.db, env.root, readBackupFile(bak));
  assert.deepStrictEqual(
    listApplications(env.db).map(a => a.id),
    [app.id],
  );

  const next = createApplication(env.db, { company: "Danach GmbH" });
  assert.ok(next.id > newer.id, "keine ID einer neueren Bewerbung");
  const nextDoc = attachDocuments(env.db, env.root, { applicationId: next.id, kind: "cv" }, [env.source("Danach.pdf", "DANACH")]).added[0];
  assert.ok(nextDoc.id > newerDoc.id && newerDoc.id > doc.id, "keine ID eines neueren Dokuments");
});

test("Datenbankdatei wiederherstellen: Zähler berücksichtigen auch vorhandene Ordner und Dateien", t => {
  const env = setup(t);
  fillSample(env);
  const parsed = readBackupFile(env.dbPath);
  fs.mkdirSync(path.join(env.root, "40"), { recursive: true });
  fs.writeFileSync(path.join(env.root, "40", "70-waise.pdf"), "WAISE");

  restoreBackup(env.db, env.root, parsed);
  assert.strictEqual(env.db.state.meta.nextApplicationId, 41);
  assert.strictEqual(env.db.state.meta.nextDocumentId, 71);
});

test("Alte .bak lässt den Papierkorb keine noch genutzten Dokumente löschen", t => {
  const env = setup(t);
  const { app, doc } = fillSample(env);
  env.db.now = () => new Date("2026-01-01T10:00:00Z");
  deleteApplication(env.db, app.id);
  const bak = path.join(env.userData, "apptracker.json.bak1");
  fs.copyFileSync(env.dbPath, bak);
  restoreApplication(env.db, app.id);

  env.db.now = () => new Date("2026-03-01T10:00:00Z");
  restoreBackup(env.db, env.root, readBackupFile(bak));
  assert.strictEqual(purgeTrash(env.db, env.root).removed, 0);
  restoreApplication(env.db, app.id);
  assert.strictEqual(fs.readFileSync(documentFilePath(env.db, env.root, doc.id), "utf8"), "PDF-INHALT");
});

test("Vorher-Stände bekommen Zeitstempel, die letzten drei bleiben erhalten", t => {
  const source = setup(t, "quelle");
  fillSample(source);
  const full = parseBackup(legacyJson(createBackup(source.db, source.root)));

  const env = setup(t, "ziel");
  createApplication(env.db, { company: "Start AG" });
  fs.mkdirSync(path.join(env.root, "99"), { recursive: true });
  fs.writeFileSync(path.join(env.root, "99", "1-start.pdf"), "START");
  // Vorher-Stände früherer App-Versionen (ohne Zeitstempel) werden nie angefasst.
  fs.mkdirSync(`${env.root}.before-restore`);
  fs.writeFileSync(`${env.dbPath}.before-restore`, "alt");

  let minute = 0;
  env.db.now = () => new Date(Date.UTC(2026, 11, 1, 10, minute++));
  const results = [];
  for (let i = 0; i < 4; i++) results.push(restoreBackup(env.db, env.root, full));

  assert.ok(!fs.existsSync(results[0].previousDatabase));
  assert.ok(!fs.existsSync(results[0].previousDocuments));
  for (const res of results.slice(1)) {
    assert.ok(fs.existsSync(res.previousDatabase));
    assert.ok(fs.existsSync(res.previousDocuments));
  }
  assert.ok(fs.existsSync(`${env.root}.before-restore`));
  assert.strictEqual(fs.readFileSync(`${env.dbPath}.before-restore`, "utf8"), "alt");

  // Reine Datenbank-Wiederherstellungen verdrängen keine Datenbankkopie, zu der
  // noch ein Dokumentordner aufgehoben ist.
  const bak = path.join(env.userData, "apptracker.json.bak1");
  fs.copyFileSync(env.dbPath, bak);
  const onlyDb = readBackupFile(bak);
  for (let i = 0; i < 4; i++) restoreBackup(env.db, env.root, onlyDb);
  for (const res of results.slice(1)) {
    assert.ok(fs.existsSync(res.previousDatabase));
    assert.ok(fs.existsSync(res.previousDocuments));
  }
  const copies = fs.readdirSync(env.userData).filter(n => n.startsWith("apptracker.json.before-restore-"));
  assert.strictEqual(copies.length, 6, "drei gepaarte und die letzten drei Datenbankkopien");
});

test("Vorher-Stände aus derselben Millisekunde überschreiben sich nicht", t => {
  const env = setup(t);
  fillSample(env);
  const parsed = readBackupFile(env.dbPath);
  env.db.now = () => new Date(Date.UTC(2026, 11, 1));
  const a = restoreBackup(env.db, env.root, parsed);
  const b = restoreBackup(env.db, env.root, parsed);
  assert.notStrictEqual(a.previousDatabase, b.previousDatabase);
  assert.ok(fs.existsSync(a.previousDatabase) && fs.existsSync(b.previousDatabase));
});

test("Datenbankdatei: Speicherfehler lässt Daten und Dokumente unverändert", t => {
  const env = setup(t);
  const { doc } = fillSample(env);
  const parsed = readBackupFile(env.dbPath);
  createApplication(env.db, { company: "Bleibt AG" });
  env.db.readOnly = true;
  assert.throws(() => restoreBackup(env.db, env.root, parsed), /Speichern ist deaktiviert/);
  assert.strictEqual(env.db.state.applications.length, 2);
  assert.strictEqual(fs.readFileSync(documentFilePath(env.db, env.root, doc.id), "utf8"), "PDF-INHALT");
  assert.deepStrictEqual(
    fs.readdirSync(env.userData).filter(n => n.includes("before-restore")),
    [],
  );
});

test("restoreBackup lässt bei einem Speicherfehler alles beim Alten", t => {
  const source = setup(t, "quelle");
  fillSample(source);
  const parsed = parseBackup(legacyJson(createBackup(source.db, source.root)));

  const target = setup(t, "ziel");
  createApplication(target.db, { company: "Bleibt AG" });
  fs.mkdirSync(path.join(target.root, "5"), { recursive: true });
  fs.writeFileSync(path.join(target.root, "5", "1-bleibt.pdf"), "BLEIBT");
  target.db.readOnly = true;
  assert.throws(() => restoreBackup(target.db, target.root, parsed), /Speichern ist deaktiviert/);
  assert.deepStrictEqual(
    listApplications(target.db).map(a => a.company),
    ["Bleibt AG"],
  );
  assert.strictEqual(fs.readFileSync(path.join(target.root, "5", "1-bleibt.pdf"), "utf8"), "BLEIBT");
  const leftovers = fs.readdirSync(target.userData).filter(n => n.startsWith("documents."));
  assert.deepStrictEqual(leftovers, []);
});

test("runInTransaction speichert einmal und rollt bei Fehlern zurück", t => {
  const env = setup(t);
  runInTransaction(env.db, db => {
    createApplication(db, { company: "Eins" });
    createApplication(db, { company: "Zwei" });
  });
  assert.strictEqual(openDatabase({ path: env.dbPath }).state.applications.length, 2);
  assert.throws(
    () =>
      runInTransaction(env.db, db => {
        createApplication(db, { company: "Drei" });
        throw new Error("Abbruch");
      }),
    /Abbruch/,
  );
  assert.strictEqual(env.db.state.applications.length, 2);
  assert.strictEqual(openDatabase({ path: env.dbPath }).state.applications.length, 2);
  // Nach dem Abbruch speichert die Datenbank wieder normal.
  createApplication(env.db, { company: "Vier" });
  assert.strictEqual(openDatabase({ path: env.dbPath }).state.applications.length, 3);
});

test("Die Sicherung ist ein ZIP mit daten.json und den Dokumenten als Dateien", t => {
  const env = setup(t);
  const { app } = fillSample(env);
  const file = path.join(env.dir, "sicherung.zip");
  writeBackupFile(file, createBackup(env.db, env.root));
  const zip = openZip(file);
  const name = `documents/${app.id}/${env.db.state.documents[0].stored_name}`;
  assert.deepStrictEqual(zip.names, [name, "daten.json"]);
  assert.strictEqual(zip.read(name, 100).toString(), "PDF-INHALT");
  const manifest = JSON.parse(zip.read("daten.json", 1e6).toString("utf8"));
  assert.strictEqual(manifest.formatVersion, 2);
  assert.ok(!("content" in manifest.files[0]) && !("source" in manifest.files[0]), "kein Inhalt und kein Pfad in daten.json");
});

test("Eine frühere Sicherung als JSON-Datei lässt sich weiter wiederherstellen", t => {
  const source = setup(t, "quelle");
  fillSample(source);
  const file = path.join(source.dir, "alt.json");
  fs.writeFileSync(file, legacyJson(createBackup(source.db, source.root)));
  const target = setup(t, "ziel");
  assert.strictEqual(restoreBackup(target.db, target.root, readBackupFile(file)).files, 1);
  assert.strictEqual(fs.readFileSync(documentFilePath(target.db, target.root, target.db.state.documents[0].id), "utf8"), "PDF-INHALT");
});

test("Beschädigte und fremde ZIP-Dateien werden abgewiesen", t => {
  const env = setup(t);
  fillSample(env);
  const file = path.join(env.dir, "sicherung.zip");
  writeBackupFile(file, createBackup(env.db, env.root));
  const good = fs.readFileSync(file);

  const flipped = Buffer.from(good);
  flipped[flipped.indexOf("PDF-INHALT")] ^= 1;
  fs.writeFileSync(file, flipped);
  assert.throws(() => readBackupFile(file), /beschädigt/);

  fs.writeFileSync(file, good.subarray(0, good.length - 10));
  assert.throws(() => readBackupFile(file), /beschädigt/);

  const { zipWriter } = require("../src/storage/zip");
  const fd = fs.openSync(file, "w");
  const zip = zipWriter(fd);
  zip.add("anderes.txt", Buffer.from("x"));
  zip.finish();
  fs.closeSync(fd);
  assert.throws(() => readBackupFile(file), /keine Sicherung/);
});

test("Ändert sich die Sicherung nach der Prüfung, bleibt beim Wiederherstellen alles beim Alten", t => {
  const source = setup(t, "quelle");
  fillSample(source);
  const file = path.join(source.dir, "sicherung.zip");
  writeBackupFile(file, createBackup(source.db, source.root));

  const target = setup(t, "ziel");
  createApplication(target.db, { company: "Bleibt AG" });
  const parsed = readBackupFile(file);
  fs.rmSync(file);
  assert.throws(() => restoreBackup(target.db, target.root, parsed));
  assert.deepStrictEqual(
    listApplications(target.db).map(a => a.company),
    ["Bleibt AG"],
  );
  assert.deepStrictEqual(
    fs.readdirSync(target.userData).filter(n => n.startsWith("documents")),
    [],
  );
});
