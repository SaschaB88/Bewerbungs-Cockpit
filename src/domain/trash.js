"use strict";

// Löschen und Papierkorb.

const { resolveCompanyByName } = require("../storage/integrity");
const { persist, ensureJsonDb } = require("../storage/database");
const { DAY_MS, currentDate } = require("./common");
const { tagNamesFor, replaceApplicationTags, removeUnusedTags } = require("./tags");
const { copyActivity } = require("./activities");
const { copyApplication } = require("./applications");
const { keepExpensesOf } = require("./expenses");

// So lange bleibt eine gelöschte Bewerbung im Papierkorb (Review 2, F8).
const TRASH_RETENTION_DAYS = 30;

// Löscht die Bewerbung: Sie wandert samt Aktivitäten, Dokument-Einträgen,
// Kontakt-Verknüpfungen und Tags in den Papierkorb und lässt sich dort
// wiederherstellen (F8). Kontakte und Firma bleiben unverändert,
// erfasste Kosten (N2) ebenfalls. Die
// Dokument-Dateien bleiben liegen, bis der Eintrag endgültig entfernt wird
// (removeTrashEntry, purgeExpiredTrash; Dateien räumt documentService auf).
function deleteApplication(db, id) {
  ensureJsonDb(db);
  const appId = Number(id);
  if (!Number.isFinite(appId) || appId <= 0) throw new Error("Invalid id");
  const app = db.state.applications.find(row => row.id === appId);
  if (!app) return { changes: 0 };
  const documents = db.state.documents.filter(row => row.application_id === appId);
  const entry = {
    deleted_at: currentDate(db).toISOString(),
    application: copyApplication(app),
    activities: db.state.activities.filter(row => row.application_id === appId).map(copyActivity),
    documents: documents.map(row => ({ ...row })),
    contact_ids: db.state.contactApplications.filter(row => row.application_id === appId).map(row => row.contact_id),
    tag_names: tagNamesFor(db.state, appId),
  };
  db.state.trash = db.state.trash.filter(row => row.application.id !== appId);
  db.state.trash.push(entry);
  db.state.applications = db.state.applications.filter(row => row.id !== appId);
  db.state.contactApplications = db.state.contactApplications.filter(row => row.application_id !== appId);
  db.state.activities = db.state.activities.filter(row => row.application_id !== appId);
  db.state.applicationTags = db.state.applicationTags.filter(row => row.application_id !== appId);
  db.state.documents = db.state.documents.filter(row => row.application_id !== appId);
  removeUnusedTags(db.state);
  keepExpensesOf(db.state, app);
  persist(db);
  return { changes: 1, documents: documents.length, trashed: true };
}

// Papierkorb, neueste Löschung zuerst. days_left: volle Tage bis zum
// endgültigen Entfernen.
function listTrash(db) {
  ensureJsonDb(db);
  const now = currentDate(db).getTime();
  return db.state.trash
    .slice()
    .sort((a, b) => (a.deleted_at === b.deleted_at ? b.application.id - a.application.id : a.deleted_at < b.deleted_at ? 1 : -1))
    .map(entry => {
      const expires = new Date(entry.deleted_at).getTime() + TRASH_RETENTION_DAYS * DAY_MS;
      return {
        id: entry.application.id,
        company: entry.application.company,
        role: entry.application.role,
        status: entry.application.status,
        applied_at: entry.application.applied_at,
        deleted_at: entry.deleted_at,
        expires_at: new Date(expires).toISOString(),
        days_left: Math.max(0, Math.ceil((expires - now) / DAY_MS)),
        activities: entry.activities.length,
        documents: entry.documents.length,
        contacts: entry.contact_ids.length,
      };
    });
}

// Holt eine Bewerbung aus dem Papierkorb zurück, mit gleicher ID, ihren
// Aktivitäten, Dokumenten, Tags und den Kontakten, die es noch gibt. Gibt es
// die Firma nicht mehr, wird sie über den Namen neu angelegt.
function restoreApplication(db, id) {
  ensureJsonDb(db);
  const appId = Number(id);
  if (!Number.isFinite(appId) || appId <= 0) throw new Error("Invalid id");
  const entry = db.state.trash.find(row => row.application.id === appId);
  if (!entry) return { changes: 0 };
  if (db.state.applications.some(row => row.id === appId)) throw new Error("Application id already in use");
  const app = copyApplication(entry.application);
  let company = db.state.companies.find(row => row.id === app.company_id);
  if (!company) company = resolveCompanyByName(db.state, app.company);
  app.company_id = company.id;
  if (company.name) app.company = company.name;
  db.state.applications.push(app);
  const activityIds = new Set(db.state.activities.map(row => row.id));
  for (const row of entry.activities) {
    if (!activityIds.has(row.id)) db.state.activities.push(copyActivity(row));
  }
  const documentIds = new Set(db.state.documents.map(row => row.id));
  for (const row of entry.documents) {
    if (!documentIds.has(row.id)) db.state.documents.push({ ...row });
  }
  const contactIds = new Set(db.state.contacts.map(row => row.id));
  for (const contactId of entry.contact_ids) {
    if (contactIds.has(contactId)) db.state.contactApplications.push({ contact_id: contactId, application_id: appId });
  }
  replaceApplicationTags(db.state, appId, entry.tag_names);
  db.state.trash = db.state.trash.filter(row => row !== entry);
  persist(db);
  return { changes: 1, id: appId, company: app.company };
}

// Entfernt einen Eintrag endgültig und liefert ihn zurück (null, wenn es ihn
// nicht gibt), damit der Aufrufer die Dokument-Dateien löschen kann.
function removeTrashEntry(db, id) {
  ensureJsonDb(db);
  const appId = Number(id);
  if (!Number.isFinite(appId) || appId <= 0) throw new Error("Invalid id");
  const entry = db.state.trash.find(row => row.application.id === appId);
  if (!entry) return null;
  db.state.trash = db.state.trash.filter(row => row !== entry);
  persist(db);
  return entry;
}

// Leert den Papierkorb. Liefert die entfernten Einträge.
function emptyTrash(db) {
  ensureJsonDb(db);
  const removed = db.state.trash;
  if (!removed.length) return [];
  db.state.trash = [];
  persist(db);
  return removed;
}

// Entfernt Einträge, die länger als TRASH_RETENTION_DAYS im Papierkorb liegen.
// Liefert die entfernten Einträge.
function purgeExpiredTrash(db) {
  ensureJsonDb(db);
  const cutoff = currentDate(db).getTime() - TRASH_RETENTION_DAYS * DAY_MS;
  const expired = db.state.trash.filter(entry => new Date(entry.deleted_at).getTime() < cutoff);
  if (!expired.length) return [];
  const removed = new Set(expired);
  db.state.trash = db.state.trash.filter(entry => !removed.has(entry));
  persist(db);
  return expired;
}

module.exports = { TRASH_RETENTION_DAYS, deleteApplication, listTrash, restoreApplication, removeTrashEntry, emptyTrash, purgeExpiredTrash };
