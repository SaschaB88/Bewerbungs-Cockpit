"use strict";

// Papierkorb für gelöschte Bewerbungen (Review 2, F8).

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  openDatabase,
  SCHEMA_VERSION,
  TRASH_RETENTION_DAYS,
  createApplication,
  listApplications,
  deleteApplication,
  deleteCompany,
  listCompanies,
  createContact,
  listContacts,
  createActivity,
  listActivities,
  getApplicationFull,
  listTags,
  listTrash,
  restoreApplication,
  removeTrashEntry,
  emptyTrash,
  purgeExpiredTrash,
  getStats,
} = require("../src/domain");
const { documentsRoot } = require("../src/documentStore");
const { attachDocuments, documentFilePath, removeApplication, purgeTrash, deleteFromTrash, clearTrash } = require("../src/documentService");
const { createBackup, writeBackupFile, readBackupFile, restoreBackup } = require("../src/backup");

const DAY = 24 * 60 * 60 * 1000;

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bc-trash-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const userData = path.join(dir, "userData");
  fs.mkdirSync(userData, { recursive: true });
  const file = path.join(userData, "apptracker.json");
  const db = openDatabase({ path: file });
  const root = documentsRoot(userData);
  const source = (name, content = "inhalt") => {
    const p = path.join(dir, name);
    fs.writeFileSync(p, content);
    return p;
  };
  return { dir, file, db, root, source };
}

function fullApplication(db) {
  const app = createApplication(db, { company: "Acme", role: "Dev", status: "applied", tags: ["remote", "Wunsch"] });
  const contact = createContact(db, { applicationId: app.id, name: "Max" });
  createActivity(db, { applicationId: app.id, type: "interview", note: "Gespräch" });
  return { app, contact };
}

test("Schema 14 mit Papierkorb, 30 Tage Aufbewahrung", () => {
  assert.strictEqual(SCHEMA_VERSION, 15);
  assert.strictEqual(TRASH_RETENTION_DAYS, 30);
  const db = openDatabase({ memory: true });
  assert.deepStrictEqual(db.state.trash, []);
  assert.deepStrictEqual(listTrash(db), []);
});

test("Löschen legt die Bewerbung samt Aktivitäten, Tags und Kontakt-Verknüpfung im Papierkorb ab", () => {
  const db = openDatabase({ memory: true });
  const { app, contact } = fullApplication(db);
  const res = deleteApplication(db, app.id);
  assert.strictEqual(res.changes, 1);
  assert.strictEqual(res.trashed, true);
  assert.strictEqual(listApplications(db).length, 0);
  assert.strictEqual(listActivities(db).length, 0);
  assert.deepStrictEqual(listTags(db), []);
  assert.strictEqual(getStats(db).applications, 0);
  assert.strictEqual(listContacts(db).length, 1, "Kontakt bleibt erhalten");
  const [item] = listTrash(db);
  assert.strictEqual(item.id, app.id);
  assert.strictEqual(item.company, "Acme");
  assert.strictEqual(item.activities, 1);
  assert.strictEqual(item.contacts, 1);
  assert.strictEqual(item.days_left, 30);
  assert.ok(contact.id > 0);
});

test("Wiederherstellen bringt ID, Aktivitäten, Tags und Kontakt-Verknüpfung zurück", () => {
  const db = openDatabase({ memory: true });
  const { app, contact } = fullApplication(db);
  deleteApplication(db, app.id);
  const res = restoreApplication(db, app.id);
  assert.deepStrictEqual(res, { changes: 1, id: app.id, company: "Acme" });
  assert.deepStrictEqual(listTrash(db), []);
  const full = getApplicationFull(db, app.id);
  assert.strictEqual(full.application.company, "Acme");
  assert.strictEqual(full.application.role, "Dev");
  assert.deepStrictEqual(
    full.tags.map(t => t.name),
    ["remote", "Wunsch"],
  );
  assert.strictEqual(full.activities.length, 1);
  assert.deepStrictEqual(
    full.contacts.map(c => c.id),
    [contact.id],
  );
  assert.deepStrictEqual(
    listTags(db).map(t => t.name),
    ["remote", "Wunsch"],
  );
  assert.strictEqual(restoreApplication(db, app.id).changes, 0, "zweites Wiederherstellen tut nichts");
});

test("Wiederherstellen: gelöschter Kontakt wird nicht neu verknüpft, gelöschte Firma wieder angelegt", () => {
  const db = openDatabase({ memory: true });
  const { app, contact } = fullApplication(db);
  const companyId = db.state.applications[0].company_id;
  deleteApplication(db, app.id);
  require("../src/domain").deleteContact(db, contact.id);
  assert.strictEqual(deleteCompany(db, companyId).changes, 1);
  assert.strictEqual(listCompanies(db).length, 0);
  restoreApplication(db, app.id);
  const full = getApplicationFull(db, app.id);
  assert.strictEqual(full.contacts.length, 0);
  assert.strictEqual(listCompanies(db).length, 1);
  assert.strictEqual(db.state.applications[0].company_id, listCompanies(db)[0].id);
});

test("IDs der Papierkorb-Einträge werden nicht neu vergeben, auch nach Neustart", t => {
  const { file, db } = setup(t);
  const { app } = fullApplication(db);
  deleteApplication(db, app.id);
  const reopened = openDatabase({ path: file });
  const next = createApplication(reopened, { company: "Neu" });
  assert.ok(next.id > app.id);
  assert.strictEqual(listTrash(reopened).length, 1);
  assert.strictEqual(restoreApplication(reopened, app.id).changes, 1);
  assert.strictEqual(reopened.state.applications.filter(a => a.id === app.id).length, 1);
  assert.strictEqual(JSON.parse(fs.readFileSync(file, "utf8")).meta.schemaVersion, 15);
});

test("Papierkorb übersteht den Neustart und migriert Altdaten ohne Papierkorb", t => {
  const { dir } = setup(t);
  const old = path.join(dir, "alt.json");
  fs.writeFileSync(
    old,
    JSON.stringify({
      meta: { schemaVersion: 11, nextApplicationId: 2, nextContactId: 1, nextActivityId: 1, nextTagId: 1, nextCompanyId: 2 },
      companies: [{ id: 1, name: "Acme" }],
      applications: [{ id: 1, company: "Acme", company_id: 1, status: "applied", created_at: "2026-01-01T00:00:00.000Z" }],
    }),
  );
  const db = openDatabase({ path: old });
  assert.strictEqual(db.state.meta.schemaVersion, 15);
  assert.deepStrictEqual(db.state.trash, []);
  deleteApplication(db, 1);
  assert.strictEqual(listTrash(openDatabase({ path: old })).length, 1);
});

test("Eintrag nach 30 Tagen: purgeExpiredTrash entfernt nur abgelaufene", () => {
  const db = openDatabase({ memory: true });
  let now = new Date("2026-01-01T10:00:00Z");
  db.now = () => now;
  const a = createApplication(db, { company: "Alt" });
  deleteApplication(db, a.id);
  now = new Date(now.getTime() + 10 * DAY);
  const b = createApplication(db, { company: "Neu" });
  deleteApplication(db, b.id);
  now = new Date(now.getTime() + 19 * DAY); // Alt: 29 Tage
  assert.strictEqual(purgeExpiredTrash(db).length, 0);
  assert.deepStrictEqual(
    listTrash(db).map(i => [i.company, i.days_left]),
    [
      ["Neu", 11],
      ["Alt", 1],
    ],
  );
  now = new Date(now.getTime() + 2 * DAY); // Alt: 31 Tage
  const removed = purgeExpiredTrash(db);
  assert.deepStrictEqual(
    removed.map(e => e.application.company),
    ["Alt"],
  );
  assert.deepStrictEqual(
    listTrash(db).map(i => i.company),
    ["Neu"],
  );
});

test("removeTrashEntry und emptyTrash entfernen endgültig", () => {
  const db = openDatabase({ memory: true });
  const a = createApplication(db, { company: "A" });
  const b = createApplication(db, { company: "B" });
  deleteApplication(db, a.id);
  deleteApplication(db, b.id);
  assert.strictEqual(removeTrashEntry(db, a.id).application.company, "A");
  assert.strictEqual(removeTrashEntry(db, a.id), null);
  assert.strictEqual(emptyTrash(db).length, 1);
  assert.deepStrictEqual(listTrash(db), []);
  assert.strictEqual(restoreApplication(db, b.id).changes, 0);
});

test("Dokument-Dateien bleiben im Papierkorb, kommen mit zurück und gehen beim endgültigen Löschen", t => {
  const { db, root, source } = setup(t);
  const app = createApplication(db, { company: "Acme" });
  const other = createApplication(db, { company: "Beta" });
  attachDocuments(db, root, { applicationId: app.id, kind: "cv" }, [source("CV.pdf")]);
  attachDocuments(db, root, { applicationId: other.id, kind: "cv" }, [source("B.pdf")]);
  removeApplication(db, root, app.id);
  assert.ok(fs.existsSync(path.join(root, String(app.id))));
  assert.strictEqual(listTrash(db)[0].documents, 1);
  restoreApplication(db, app.id);
  assert.strictEqual(getApplicationFull(db, app.id).documents.length, 1);
  removeApplication(db, root, app.id);
  assert.deepStrictEqual(deleteFromTrash(db, root, app.id), { changes: 1 });
  assert.ok(!fs.existsSync(path.join(root, String(app.id))));
  assert.ok(fs.existsSync(path.join(root, String(other.id))), "andere Bewerbung unberührt");
  assert.deepStrictEqual(deleteFromTrash(db, root, app.id), { changes: 0 });
  removeApplication(db, root, other.id);
  assert.deepStrictEqual(clearTrash(db, root), { changes: 1 });
  assert.ok(!fs.existsSync(path.join(root, String(other.id))));
});

test("purgeTrash und Löschen räumen abgelaufene Ordner auf", t => {
  const { db, root, source } = setup(t);
  let now = new Date("2026-01-01T10:00:00Z");
  db.now = () => now;
  const a = createApplication(db, { company: "Alt" });
  const b = createApplication(db, { company: "Neu" });
  attachDocuments(db, root, { applicationId: a.id, kind: "cv" }, [source("a.pdf")]);
  attachDocuments(db, root, { applicationId: b.id, kind: "cv" }, [source("b.pdf")]);
  removeApplication(db, root, a.id);
  now = new Date(now.getTime() + 31 * DAY);
  // Das nächste Löschen räumt Alt gleich mit auf.
  removeApplication(db, root, b.id);
  assert.ok(!fs.existsSync(path.join(root, String(a.id))));
  assert.ok(fs.existsSync(path.join(root, String(b.id))));
  assert.deepStrictEqual(
    listTrash(db).map(i => i.company),
    ["Neu"],
  );
  assert.deepStrictEqual(purgeTrash(db, root), { removed: 0 });
});

test("Sicherung enthält den Papierkorb samt Dokument-Dateien und stellt ihn wieder her", t => {
  const { db, root, source, dir } = setup(t);
  const a = createApplication(db, { company: "Weg" });
  createApplication(db, { company: "Bleibt" });
  attachDocuments(db, root, { applicationId: a.id, kind: "cv" }, [source("CV.pdf", "geheim")]);
  removeApplication(db, root, a.id);
  const backup = createBackup(db, root);
  assert.strictEqual(backup.data.trash.length, 1);
  assert.strictEqual(backup.counts.trash, 1);
  assert.strictEqual(backup.files.length, 1);
  assert.deepStrictEqual(backup.missingDocuments, []);
  const file = path.join(dir, "sicherung.zip");
  writeBackupFile(file, backup);
  const parsed = readBackupFile(file);
  assert.deepStrictEqual(
    parsed.state.applications.map(x => x.company),
    ["Bleibt"],
  );
  assert.strictEqual(parsed.state.trash.length, 1);
  assert.strictEqual(parsed.summary.counts.trash, 1);
  assert.strictEqual(parsed.summary.documentsWithoutFile, 0);

  // Zurückspielen in eine frische Installation: Papierkorb samt Datei ist da.
  const userData2 = path.join(dir, "userData2");
  fs.mkdirSync(userData2);
  const db2 = openDatabase({ path: path.join(userData2, "apptracker.json") });
  const root2 = documentsRoot(userData2);
  restoreBackup(db2, root2, parsed);
  assert.deepStrictEqual(
    listTrash(db2).map(i => i.company),
    ["Weg"],
  );
  assert.ok(fs.existsSync(path.join(root2, String(a.id))));
  restoreApplication(db2, a.id);
  const full = getApplicationFull(db2, a.id);
  assert.strictEqual(full.documents.length, 1);
  assert.strictEqual(fs.readFileSync(documentFilePath(db2, root2, full.documents[0].id), "utf8"), "geheim");
});

test("Sicherung: Papierkorb-Dokument ohne Datei steht unter missingDocuments", t => {
  const { db, root, source } = setup(t);
  const a = createApplication(db, { company: "Weg" });
  attachDocuments(db, root, { applicationId: a.id, kind: "cv" }, [source("CV.pdf")]);
  removeApplication(db, root, a.id);
  fs.rmSync(path.join(root, String(a.id)), { recursive: true });
  assert.deepStrictEqual(createBackup(db, root).missingDocuments, ["CV.pdf"]);
});

test("Löschen einer unbekannten ID ändert nichts", () => {
  const db = openDatabase({ memory: true });
  assert.deepStrictEqual(deleteApplication(db, 99), { changes: 0 });
  assert.deepStrictEqual(listTrash(db), []);
});
