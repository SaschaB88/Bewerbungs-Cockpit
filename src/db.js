"use strict";

const { APPLICATION_FIELDS, APPLICATION_FIELD_NAMES, getApplicationFieldOptions, localDayString } = require("./applicationFields");
const { STATUS_KEYS, DEFAULT_STATUS, toStatusKey, normalizeStatusHistory, statusChange, parseStatusChangeDate, getStatusOptions } = require("./statusWorkflow");
const {
  ACTIVITY_TYPE_KEYS,
  OTHER_ACTIVITY_TYPE,
  MAX_ACTIVITY_TEXT_LENGTH,
  toActivityTypeKey,
  activityTypeLabel,
  getActivityTypeOptions,
} = require("./activityTypes");
const { isValidHttpUrl } = require("./httpUrl.mjs");
const { PREP_TYPE, parsePrep, clonePrep, samePrep } = require("./interviewPrep.mjs");
const {
  NUMBER_SETTING_NAMES,
  BOOLEAN_SETTING_NAMES,
  parseBoundedInt,
  invalidNumberMessage,
  thresholdOrderError,
  explicitThemePreference,
} = require("./appSettings");
const { buildSubmission, summarizeSubmission, submissionsByApplication } = require("./proofHistory");
const {
  TEXT_SETTINGS_FIELDS,
  NUMBER_SETTINGS_FIELDS,
  SETTINGS_FIELDS,
  MAX_SETTING_LENGTH,
  MAX_MONTHLY_GOAL,
  parseGoal,
  normalizeSettings,
} = require("./storage/settings");
const { ACTIVITY_TEXT_FIELDS, DOCUMENT_KINDS, DOCUMENT_KIND_VALUES, COMPANY_TEXT_FIELDS } = require("./storage/rows");
const { nextId, companyKey, findCompanyByName, resolveCompanyByName } = require("./storage/integrity");
const { SCHEMA_VERSION, stateFromObject } = require("./storage/schema");
const { BACKUP_COUNT, DAILY_BACKUP_COUNT, WEEKLY_BACKUP_COUNT } = require("./storage/backupRotation");
const { resolveDbPath, persist, atomic, runInTransaction, exportState, replaceState, openDatabase, ensureJsonDb } = require("./storage/database");

// So lange bleibt eine gelöschte Bewerbung im Papierkorb (Review 2, F8).
const TRASH_RETENTION_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

const MAX_DOCUMENT_NAME_LENGTH = 255;

const MAX_COMPANY_TEXT_LENGTH = 2000;

// Tags je Bewerbung (Review Punkt 11). Gespeichert in tags/applicationTags,
// die es schon seit Schema-Version 1 gibt; daher keine neue Schema-Version.
const MAX_TAG_LENGTH = 40;

const MAX_TAGS_PER_APPLICATION = 20;

// Gültige Status-Schlüssel; Bezeichnungen in src/statusWorkflow.js.
const allowedStatuses = STATUS_KEYS;

// Prüft einen Status aus Formular/IPC. Akzeptiert Schlüssel und deutsche
// Bezeichnungen, liefert immer den Schlüssel.
function parseStatus(value) {
  const key = toStatusKey(value);
  if (!key) {
    throw new Error(`Invalid status '${typeof value === "string" ? value.trim() : value}'. Allowed: ${allowedStatuses.join(", ")}`);
  }
  return key;
}

// Prüft einen Aktivitätstyp aus Formular/IPC. Akzeptiert Schlüssel und
// deutsche Bezeichnungen, liefert immer den Schlüssel.
function parseActivityType(value) {
  const key = toActivityTypeKey(value);
  if (!key) {
    const shown = typeof value === "string" ? value.trim() : value;
    throw new Error(`Invalid activity type '${shown}'. Allowed: ${ACTIVITY_TYPE_KEYS.join(", ")}`);
  }
  return key;
}

// Wert eines optionalen Aktivitäts-Textfelds aus Formular/IPC.
function parseActivityText(value, name) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new Error(`Invalid '${name}'`);
  const trimmed = value.trim();
  if (trimmed.length > MAX_ACTIVITY_TEXT_LENGTH) {
    throw new Error(`'${name}' is too long (max. ${MAX_ACTIVITY_TEXT_LENGTH} characters)`);
  }
  return trimmed || null;
}

// Eingabe für type_detail: typeDetail oder type_detail.
function activityDetailInput(input) {
  return Object.prototype.hasOwnProperty.call(input, "typeDetail") ? input.typeDetail : input.type_detail;
}

function hasActivityDetailInput(input) {
  return Object.prototype.hasOwnProperty.call(input, "typeDetail") || Object.prototype.hasOwnProperty.call(input, "type_detail");
}

function activityView(row) {
  return { ...row, type_label: activityTypeLabel(row) };
}

function seedSampleData(db) {
  ensureJsonDb(db);
  if (db.state.applications.length > 0) return;
  runInTransaction(db, () => seedSampleRows(db));
}

function seedSampleRows(db) {
  const app = createApplication(db, {
    company: "OpenAI",
    role: "Software Engineer",
    status: "applied",
    url: "https://openai.com/careers",
    notes: "Exciting opportunity",
    applied_at: localDayString(),
    channel: "online_portal",
    source: "LinkedIn",
  });
  createContact(db, {
    applicationId: app.id,
    name: "Alex Doe",
    email: "alex@example.com",
    title: "Recruiter",
  });
  createActivity(db, {
    applicationId: app.id,
    type: "phone_interview",
    date: new Date().toISOString(),
    notes: "Intro call",
  });
}

function getStats(db) {
  ensureJsonDb(db);
  return {
    applications: db.state.applications.length,
    contacts: db.state.contacts.length,
    activities: db.state.activities.length,
  };
}

// Firma einer Bewerbung aus company_id (Auswahl) oder company (Name). Ein
// unbekannter Name legt die Firma an. Liefert null, wenn nichts angegeben ist.
function companyForApplicationInput(state, input) {
  const rawId = input.company_id ?? input.companyId;
  if (rawId !== undefined && rawId !== null && rawId !== "") {
    const companyId = toPositiveNumber(rawId);
    const company = companyId ? state.companies.find(row => row.id === companyId) : null;
    if (!company) throw new Error("Company not found");
    return company;
  }
  const name = typeof input.company === "string" ? input.company.replace(/\s+/g, " ").trim() : "";
  if (!name) return null;
  return resolveCompanyByName(state, name);
}

function createApplication(db, input = {}) {
  ensureJsonDb(db);
  const hasCompanyInput = (typeof input.company === "string" && input.company.trim()) || (input.company_id ?? input.companyId) != null;
  if (!hasCompanyInput) throw new Error("'company' is required");
  const role = typeof input.role === "string" ? input.role.trim() : "";
  const status = input.status === undefined || input.status === null || input.status === "" ? DEFAULT_STATUS : parseStatus(input.status);
  const url = typeof input.url === "string" ? input.url.trim() : "";
  if (url && !isValidHttpUrl(url)) {
    throw new Error("Invalid URL: must start with http(s) and be absolute");
  }
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";
  const extra = parseApplicationFields(input, true);
  applyClosedAtDefault(extra, null, input);
  const tagNames = Object.prototype.hasOwnProperty.call(input, "tags") ? parseTagNames(input.tags) : [];
  // Erst nach allen Prüfungen, damit eine ungültige Eingabe keine Firma anlegt.
  const company = companyForApplicationInput(db.state, input);
  if (!company) throw new Error("'company' is required");
  const id = nextId(db.state, "Application");
  const nowDate = new Date();
  const now = nowDate.toISOString();
  const row = {
    id,
    company: company.name,
    company_id: company.id,
    role: role || null,
    status,
    url: url || null,
    notes: notes || null,
    ...extra,
    status_history: [statusChange(null, status, nowDate)],
    created_at: now,
    updated_at: now,
  };
  db.state.applications.push(row);
  replaceApplicationTags(db.state, id, tagNames);
  persist(db);
  return { id };
}

function listApplications(db) {
  ensureJsonDb(db);
  const proofs = submissionsByApplication(db.state.proofSubmissions);
  return db.state.applications
    .slice()
    .sort((a, b) => {
      if (a.created_at === b.created_at) return b.id - a.id;
      return new Date(b.created_at) - new Date(a.created_at);
    })
    .map(row => ({
      ...copyApplication(row),
      tags: tagNamesFor(db.state, row.id),
      company_address: companyAddressFor(db.state, row.company_id),
      // Nachweise, in denen die Bewerbung enthalten ist (neueste zuerst).
      proof_submissions: proofs.get(row.id) || [],
    }));
}

// Hält einen Export fest (Review 2, F3). applications: die Bewerbungen, die
// im Nachweis standen (id, applied_at, company, role).
function recordProofSubmission(db, input = {}) {
  ensureJsonDb(db);
  const row = buildSubmission(input);
  row.id = db.state.meta.nextProofSubmissionId;
  db.state.meta.nextProofSubmissionId += 1;
  db.state.proofSubmissions.push(row);
  persist(db);
  return summarizeSubmission(row);
}

// Alle bisherigen Nachweise, neueste zuerst.
function listProofSubmissions(db) {
  ensureJsonDb(db);
  return db.state.proofSubmissions
    .slice()
    .sort((a, b) => (a.exported_at === b.exported_at ? b.id - a.id : a.exported_at < b.exported_at ? 1 : -1))
    .map(row => ({ ...summarizeSubmission(row), application_ids: row.application_ids.slice(), entries: row.entries.map(e => ({ ...e })) }));
}

// Anschrift der Firma für Anzeige und Nachweis, wenn die Bewerbung selbst
// keine (abweichende) Anschrift hat.
function companyAddressFor(state, companyId) {
  const company = companyId ? state.companies.find(row => row.id === companyId) : null;
  return {
    street: company ? company.street : null,
    zip: company ? company.zip : null,
    city: company ? company.city : null,
  };
}

// Kopie ohne gemeinsame Referenzen, damit Aufrufer den Zustand nicht
// versehentlich verändern.
function copyActivity(row) {
  return { ...row, prep: clonePrep(row.prep) };
}

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function copyApplication(row) {
  return { ...row, status_history: (row.status_history || []).map(entry => ({ ...entry })) };
}

// Löscht die Bewerbung: Sie wandert samt Aktivitäten, Dokument-Einträgen,
// Kontakt-Verknüpfungen und Tags in den Papierkorb und lässt sich dort
// wiederherstellen (F8). Kontakte und Firma bleiben unverändert. Die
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
  persist(db);
  return { changes: 1, documents: documents.length, trashed: true };
}

function currentDate(db) {
  return typeof db.now === "function" ? db.now() : new Date();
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
  db.state.trash = db.state.trash.filter(entry => !expired.includes(entry));
  persist(db);
  return expired;
}

// Was deleteApplication mit der Bewerbung entfernt: activities wandern mit in
// den Papierkorb, contacts sind die verknüpften Kontakte, die erhalten bleiben und
// nur ihre Verknüpfung verlieren.
function getApplicationDeleteImpact(db, id) {
  ensureJsonDb(db);
  const appId = Number(id);
  if (!Number.isFinite(appId) || appId <= 0) throw new Error("Invalid id");
  if (!db.state.applications.some(row => row.id === appId)) return null;
  return {
    contacts: db.state.contactApplications.filter(row => row.application_id === appId).length,
    activities: db.state.activities.filter(row => row.application_id === appId).length,
    documents: db.state.documents.filter(row => row.application_id === appId).length,
    proofs: db.state.proofSubmissions.filter(row => row.application_ids.includes(appId)).length,
  };
}

function updateApplication(db, id, patch = {}) {
  ensureJsonDb(db);
  const appId = Number(id);
  if (!Number.isFinite(appId) || appId <= 0) throw new Error("Invalid id");
  const app = db.state.applications.find(row => row.id === appId);
  if (!app) return { changes: 0 };
  let changed = false;
  const hasCompanyId = ["company_id", "companyId"].some(key => Object.prototype.hasOwnProperty.call(patch, key));
  if (hasCompanyId || Object.prototype.hasOwnProperty.call(patch, "company")) {
    if (!hasCompanyId) {
      const name = typeof patch.company === "string" ? patch.company.trim() : "";
      if (!name) throw new Error("'company' cannot be empty");
    }
    // Ein anderer Name ordnet die Bewerbung einer anderen (ggf. neuen) Firma
    // zu; umbenannt wird eine Firma über updateCompany.
    const sameName = !hasCompanyId && companyKey(patch.company) === companyKey(app.company);
    const company = sameName ? db.state.companies.find(row => row.id === app.company_id) : companyForApplicationInput(db.state, patch);
    if (!company) throw new Error("'company' cannot be empty");
    if (company.id !== app.company_id || company.name !== app.company) {
      app.company_id = company.id;
      app.company = company.name;
      changed = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "role")) {
    const role = typeof patch.role === "string" ? patch.role.trim() : "";
    const next = role || null;
    if (next !== app.role) {
      app.role = next;
      changed = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "status")) {
    const status = parseStatus(patch.status);
    if (status !== app.status) {
      // Optional: Datum des Wechsels (Standard jetzt), z. B. wenn die Absage
      // schon vor Tagen per Post kam. Ohne Statuswechsel wird es ignoriert.
      const at = parseStatusChangeDate(patch.status_changed_at);
      if (!Array.isArray(app.status_history)) app.status_history = [];
      app.status_history.push(statusChange(app.status, status, at));
      app.status_history = normalizeStatusHistory(app.status_history);
      app.status = status;
      changed = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "url")) {
    const url = typeof patch.url === "string" ? patch.url.trim() : "";
    if (url && !isValidHttpUrl(url)) {
      throw new Error("Invalid URL: must start with http(s) and be absolute");
    }
    const next = url || null;
    if (next !== app.url) {
      app.url = next;
      changed = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "notes")) {
    const notes = typeof patch.notes === "string" ? patch.notes.trim() : "";
    const next = notes || null;
    if (next !== app.notes) {
      app.notes = next;
      changed = true;
    }
  }
  const extra = parseApplicationFields(patch, false);
  applyClosedAtDefault(extra, app, patch);
  for (const [name, value] of Object.entries(extra)) {
    if (value !== app[name]) {
      app[name] = value;
      changed = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "tags")) {
    if (replaceApplicationTags(db.state, appId, parseTagNames(patch.tags))) changed = true;
  }
  if (!changed) return { changes: 0 };
  app.updated_at = new Date().toISOString();
  persist(db);
  return { changes: 1 };
}

// Sammelaktionen der Bewerbungsliste (Review 2, F9): ein Schritt für mehrere
// Bewerbungen. change ist genau eine von
//   { archived: true|false }
//   { status, status_changed_at? }   (schreibt je Bewerbung die Historie)
//   { add_tag: "Name" }              (fügt hinzu, ersetzt keine vorhandenen Tags)
// Alles oder nichts: Scheitert eine Bewerbung (z. B. Tag-Grenze), bleibt der
// gesamte Stand unverändert. Nutzt updateApplication, damit Statushistorie,
// Abschlussdatum und Tag-Regeln genau wie bei der Einzeländerung gelten.
// Unbekannte oder inzwischen gelöschte IDs werden als "skipped" gezählt.
function bulkUpdateApplications(db, ids, change = {}) {
  ensureJsonDb(db);
  if (!Array.isArray(ids) || ids.length === 0) throw new Error("No applications selected");
  const unique = [...new Set(ids.map(Number))];
  if (unique.some(id => !Number.isFinite(id) || id <= 0)) throw new Error("Invalid id");
  const kinds = ["archived", "status", "add_tag"].filter(key => change && Object.prototype.hasOwnProperty.call(change, key));
  if (kinds.length !== 1) throw new Error("Exactly one bulk action is required");
  const kind = kinds[0];
  let tagName = null;
  if (kind === "archived") {
    if (typeof change.archived !== "boolean") throw new Error("Invalid archived value");
  } else if (kind === "status") {
    parseStatus(change.status);
    if (change.status_changed_at) parseStatusChangeDate(change.status_changed_at);
  } else {
    const names = parseTagNames(change.add_tag);
    if (names.length !== 1) throw new Error("Exactly one tag is required");
    tagName = names[0];
  }
  let changes = 0;
  let skipped = 0;
  for (const id of unique) {
    const app = db.state.applications.find(row => row.id === id);
    if (!app) {
      skipped += 1;
      continue;
    }
    let patch;
    if (kind === "archived") {
      patch = { archived: change.archived };
    } else if (kind === "status") {
      patch = { status: change.status };
      if (change.status_changed_at) patch.status_changed_at = change.status_changed_at;
      // Wie in der Einzeländerung: Wer "Geplant" verlässt, ist beworben.
      if (app.status === "planned" && change.status !== "planned" && !app.applied_at) {
        patch.applied_at = change.status_changed_at || localDayString();
      }
    } else {
      const names = tagNamesFor(db.state, id);
      if (names.some(n => tagKey(n) === tagKey(tagName))) continue;
      patch = { tags: [...names, tagName] };
    }
    try {
      changes += updateApplication(db, id, patch).changes;
    } catch (err) {
      err.message = `${app.company}: ${err.message}`;
      throw err;
    }
  }
  return { changes, skipped, total: unique.length };
}

// Korrigiert das Datum eines Eintrags der Statushistorie (F2). index zählt
// in der chronologischen Historie, wie getApplicationFull sie liefert. Der
// Status selbst bleibt unverändert; die Historie wird neu sortiert.
function updateStatusHistoryEntry(db, id, index, at) {
  ensureJsonDb(db);
  const appId = Number(id);
  if (!Number.isFinite(appId) || appId <= 0) throw new Error("Invalid id");
  const app = db.state.applications.find(row => row.id === appId);
  if (!app) throw new Error("Application not found");
  const history = Array.isArray(app.status_history) ? app.status_history : [];
  const i = Number(index);
  if (!Number.isInteger(i) || i < 0 || i >= history.length) throw new Error("Status history entry not found");
  if (at === null || at === undefined || at === "") throw new Error("'status_changed_at' is required");
  const when = parseStatusChangeDate(at);
  const entry = history[i];
  if (entry.at === when.toISOString()) return { changes: 0 };
  entry.at = when.toISOString();
  app.status_history = normalizeStatusHistory(history);
  app.updated_at = new Date().toISOString();
  persist(db);
  return { changes: 1 };
}

// Prüft die zusätzlichen Bewerbungsfelder einer Eingabe. Bei withDefaults
// (Neuanlage) bekommen fehlende Felder ihren Leerwert, sonst kommen nur die
// übergebenen Felder zurück.
function parseApplicationFields(input, withDefaults) {
  const out = {};
  for (const name of APPLICATION_FIELD_NAMES) {
    const spec = APPLICATION_FIELDS[name];
    if (Object.prototype.hasOwnProperty.call(input, name)) {
      out[name] = spec.parse(input[name], name);
    } else if (withDefaults) {
      out[name] = spec.parse(undefined, name);
    }
  }
  return out;
}

// Wird ein Ergebnis eingetragen und kein Abschlussdatum angegeben, gilt der
// heutige Tag als Abschlussdatum.
function applyClosedAtDefault(extra, current, input) {
  if (!extra.result) return;
  if (Object.prototype.hasOwnProperty.call(input, "closed_at")) return;
  if (current && current.closed_at) return;
  extra.closed_at = localDayString();
}

// Tag-Eingabe: Array von Namen oder Text mit Komma/Semikolon als Trenner.
// Leerraum wird zusammengefasst, Doppelte (ohne Groß-/Kleinschreibung)
// entfernt, die erste Schreibweise bleibt.
function parseTagNames(value) {
  if (value === null || value === undefined || value === "") return [];
  let parts;
  if (Array.isArray(value)) parts = value;
  else if (typeof value === "string") parts = value.split(/[,;]/);
  else throw new Error("Invalid tags");
  const out = [];
  const seen = new Set();
  for (const part of parts) {
    if (typeof part !== "string") throw new Error("Invalid tags");
    const name = part.replace(/\s+/g, " ").trim();
    if (!name) continue;
    if (name.length > MAX_TAG_LENGTH) {
      throw new Error(`Ein Tag darf höchstens ${MAX_TAG_LENGTH} Zeichen lang sein.`);
    }
    const key = tagKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  if (out.length > MAX_TAGS_PER_APPLICATION) {
    throw new Error(`Höchstens ${MAX_TAGS_PER_APPLICATION} Tags je Bewerbung.`);
  }
  return out;
}

function tagKey(name) {
  return name.toLocaleLowerCase("de-DE");
}

function compareTagNames(a, b) {
  return a.localeCompare(b, "de-DE", { sensitivity: "base" });
}

function tagNamesFor(state, appId) {
  const names = [];
  for (const link of state.applicationTags) {
    if (link.application_id !== appId) continue;
    const tag = state.tags.find(row => row.id === link.tag_id);
    if (tag && tag.name) names.push(tag.name);
  }
  return names.sort(compareTagNames);
}

// Setzt die Tags einer Bewerbung. Vorhandene Tags werden ohne Rücksicht auf
// Groß-/Kleinschreibung wiederverwendet, damit "Remote" und "remote" ein Tag
// bleiben. Liefert true, wenn sich etwas geändert hat.
function replaceApplicationTags(state, appId, names) {
  const before = tagNamesFor(state, appId);
  const sameSet = before.length === names.length && before.every(name => names.some(n => tagKey(n) === tagKey(name)));
  if (sameSet) return false;
  state.applicationTags = state.applicationTags.filter(row => row.application_id !== appId);
  for (const name of names) {
    let tag = state.tags.find(row => tagKey(row.name) === tagKey(name));
    if (!tag) {
      tag = { id: nextId(state, "Tag"), name };
      state.tags.push(tag);
    }
    state.applicationTags.push({ application_id: appId, tag_id: tag.id });
  }
  removeUnusedTags(state);
  return true;
}

// Tags ohne Bewerbung verschwinden, damit Filter und Vorschläge nur
// verwendete Tags zeigen.
function removeUnusedTags(state) {
  const used = new Set(state.applicationTags.map(row => row.tag_id));
  state.tags = state.tags.filter(row => used.has(row.id));
}

// Alle verwendeten Tags mit Anzahl der Bewerbungen, alphabetisch.
function listTags(db) {
  ensureJsonDb(db);
  return db.state.tags
    .map(tag => ({
      id: tag.id,
      name: tag.name,
      count: db.state.applicationTags.filter(row => row.tag_id === tag.id).length,
    }))
    .filter(tag => tag.name && tag.count > 0)
    .sort((a, b) => compareTagNames(a.name, b.name));
}

// --- Firmen (Review Punkt 13) ----------------------------------------------

function compareByName(a, b) {
  return String(a || "").localeCompare(String(b || ""), "de-DE", { sensitivity: "base" });
}

// Prüft die Textfelder einer Firma. Bei withDefaults (Neuanlage) bekommen
// fehlende Felder null, sonst kommen nur die übergebenen Felder zurück.
function parseCompanyFields(input, withDefaults) {
  const out = {};
  for (const name of COMPANY_TEXT_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(input, name)) {
      if (withDefaults) out[name] = null;
      continue;
    }
    const value = input[name];
    if (value !== null && value !== undefined && typeof value !== "string") {
      throw new Error(`Invalid value for '${name}'`);
    }
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed.length > MAX_COMPANY_TEXT_LENGTH) throw new Error(`'${name}' is too long`);
    if (name === "website" && trimmed && !isValidHttpUrl(trimmed)) {
      throw new Error("Website must be a valid http(s) URL");
    }
    out[name] = trimmed || null;
  }
  return out;
}

function parseCompanyName(value) {
  const name = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!name) throw new Error("'name' is required");
  if (name.length > MAX_COMPANY_TEXT_LENGTH) throw new Error("'name' is too long");
  return name;
}

function findCompany(state, id) {
  const companyId = toPositiveNumber(id);
  return companyId ? state.companies.find(row => row.id === companyId) || null : null;
}

// Alle Firmen alphabetisch, mit Anzahl Bewerbungen und Kontakte sowie dem
// letzten Bewerbungsdatum.
function listCompanies(db) {
  ensureJsonDb(db);
  return db.state.companies
    .map(company => {
      const apps = db.state.applications.filter(app => app.company_id === company.id);
      const lastApplied =
        apps
          .map(app => app.applied_at)
          .filter(Boolean)
          .sort()
          .pop() || null;
      return {
        ...company,
        application_count: apps.length,
        contact_count: db.state.contacts.filter(contact => contact.company_id === company.id).length,
        last_applied_at: lastApplied,
      };
    })
    .sort((a, b) => compareByName(a.name, b.name) || a.id - b.id);
}

function createCompany(db, input = {}) {
  ensureJsonDb(db);
  const name = parseCompanyName(input.name);
  const fields = parseCompanyFields(input, true);
  if (findCompanyByName(db.state, name)) throw new Error(`Die Firma "${name}" gibt es bereits.`);
  const now = new Date().toISOString();
  const id = nextId(db.state, "Company");
  db.state.companies.push({ id, name, ...fields, created_at: now, updated_at: now });
  persist(db);
  return { id, changes: 1 };
}

// Ändert eine Firma. Ein neuer Name gilt auch für alle ihre Bewerbungen.
function updateCompany(db, id, patch = {}) {
  ensureJsonDb(db);
  const companyId = Number(id);
  if (!Number.isFinite(companyId) || companyId <= 0) throw new Error("Invalid id");
  const company = db.state.companies.find(row => row.id === companyId);
  if (!company) return { changes: 0 };
  let changed = false;
  if (Object.prototype.hasOwnProperty.call(patch, "name")) {
    const name = parseCompanyName(patch.name);
    const other = findCompanyByName(db.state, name);
    if (other && other.id !== company.id) throw new Error(`Die Firma "${name}" gibt es bereits.`);
    if (name !== company.name) {
      company.name = name;
      for (const app of db.state.applications) {
        if (app.company_id === company.id) app.company = name;
      }
      changed = true;
    }
  }
  const fields = parseCompanyFields(patch, false);
  for (const [name, value] of Object.entries(fields)) {
    if (value !== company[name]) {
      company[name] = value;
      changed = true;
    }
  }
  if (!changed) return { changes: 0 };
  company.updated_at = new Date().toISOString();
  persist(db);
  return { changes: 1 };
}

// Löscht eine Firma ohne Bewerbungen. Ihre Kontakte bleiben ohne Firma
// erhalten.
function deleteCompany(db, id) {
  ensureJsonDb(db);
  const companyId = Number(id);
  if (!Number.isFinite(companyId) || companyId <= 0) throw new Error("Invalid id");
  const company = db.state.companies.find(row => row.id === companyId);
  if (!company) return { changes: 0 };
  const appCount = db.state.applications.filter(app => app.company_id === companyId).length;
  if (appCount > 0) {
    throw new Error(`Die Firma "${company.name}" hat noch ${appCount === 1 ? "eine Bewerbung" : `${appCount} Bewerbungen`} und kann nicht gelöscht werden.`);
  }
  db.state.companies = db.state.companies.filter(row => row.id !== companyId);
  for (const contact of db.state.contacts) {
    if (contact.company_id === companyId) contact.company_id = null;
  }
  persist(db);
  return { changes: 1 };
}

// --- Kontakte ---------------------------------------------------------------

function applicationSummary(app) {
  return { id: app.id, company: app.company, role: app.role, status: app.status };
}

function linkedApplicationIds(state, contactId) {
  return state.contactApplications.filter(row => row.contact_id === contactId).map(row => row.application_id);
}

// Kontakt mit Firmenname und verknüpften Bewerbungen für die Oberfläche.
function contactView(state, contact) {
  const company = contact.company_id ? state.companies.find(row => row.id === contact.company_id) : null;
  const ids = new Set(linkedApplicationIds(state, contact.id));
  const applications = state.applications
    .filter(app => ids.has(app.id))
    .sort((a, b) => compareByName(a.company, b.company) || a.id - b.id)
    .map(applicationSummary);
  return {
    ...contact,
    company_name: company ? company.name : null,
    application_ids: applications.map(app => app.id),
    applications,
  };
}

function listContacts(db) {
  ensureJsonDb(db);
  return db.state.contacts
    .slice()
    .sort((a, b) => {
      if (a.created_at === b.created_at) return b.id - a.id;
      return new Date(b.created_at) - new Date(a.created_at);
    })
    .map(contact => contactView(db.state, contact));
}

// Bewerbungen eines Kontakts aus application_ids (Liste) oder dem früheren
// Einzelfeld applicationId. undefined, wenn die Eingabe keines davon enthält.
function parseContactApplicationIds(state, input) {
  let raw;
  if (Object.prototype.hasOwnProperty.call(input, "application_ids") || Object.prototype.hasOwnProperty.call(input, "applicationIds")) {
    raw = input.application_ids ?? input.applicationIds;
    if (raw === null || raw === undefined) raw = [];
    if (!Array.isArray(raw)) throw new Error("Invalid application_ids");
  } else if (Object.prototype.hasOwnProperty.call(input, "applicationId") || Object.prototype.hasOwnProperty.call(input, "application_id")) {
    const single = input.applicationId ?? input.application_id;
    if (!toPositiveNumber(single)) throw new Error("Invalid applicationId");
    raw = [single];
  } else {
    return undefined;
  }
  const ids = [];
  for (const value of raw) {
    const appId = toPositiveNumber(value);
    if (!appId) throw new Error("Invalid applicationId");
    if (!state.applications.some(app => app.id === appId)) throw new Error("Application not found");
    if (!ids.includes(appId)) ids.push(appId);
  }
  return ids;
}

// Firma eines Kontakts: null/"" = ohne Firma, undefined = nicht angegeben.
function parseContactCompanyId(state, input) {
  if (!Object.prototype.hasOwnProperty.call(input, "company_id") && !Object.prototype.hasOwnProperty.call(input, "companyId")) {
    return undefined;
  }
  const raw = input.company_id ?? input.companyId;
  if (raw === null || raw === undefined || raw === "") return null;
  const company = findCompany(state, raw);
  if (!company) throw new Error("Company not found");
  return company.id;
}

function setContactApplications(state, contactId, ids) {
  const before = linkedApplicationIds(state, contactId);
  const same = before.length === ids.length && before.every(id => ids.includes(id));
  if (same) return false;
  state.contactApplications = state.contactApplications.filter(row => row.contact_id !== contactId);
  for (const appId of ids) state.contactApplications.push({ contact_id: contactId, application_id: appId });
  return true;
}

function parseContactText(input, name) {
  return typeof input[name] === "string" ? input[name].trim() : "";
}

function createContact(db, input = {}) {
  ensureJsonDb(db);
  const applicationIds = parseContactApplicationIds(db.state, input) || [];
  let companyId = parseContactCompanyId(db.state, input);
  const name = parseContactText(input, "name");
  if (!name) throw new Error("'name' is required");
  const email = parseContactText(input, "email");
  const phone = parseContactText(input, "phone");
  const title = parseContactText(input, "title");
  const linkedin = parseContactText(input, "linkedin");
  if (linkedin && !isValidHttpUrl(linkedin)) {
    throw new Error("LinkedIn must be a valid http(s) URL");
  }
  // Ohne Angabe gehört der Kontakt zur Firma seiner (ersten) Bewerbung.
  if (companyId === undefined) {
    const first = applicationIds.length ? db.state.applications.find(app => app.id === applicationIds[0]) : null;
    companyId = first ? first.company_id : null;
  }
  const id = nextId(db.state, "Contact");
  db.state.contacts.push({
    id,
    company_id: companyId,
    name,
    email: email || null,
    phone: phone || null,
    title: title || null,
    linkedin: linkedin || null,
    created_at: new Date().toISOString(),
  });
  setContactApplications(db.state, id, applicationIds);
  persist(db);
  return { id, changes: 1 };
}

function updateContact(db, id, patch = {}) {
  ensureJsonDb(db);
  const contactId = Number(id);
  if (!Number.isFinite(contactId) || contactId <= 0) throw new Error("Invalid id");
  const contact = db.state.contacts.find(row => row.id === contactId);
  if (!contact) return { changes: 0 };
  const applicationIds = parseContactApplicationIds(db.state, patch);
  const companyId = parseContactCompanyId(db.state, patch);
  const next = {};
  if (Object.prototype.hasOwnProperty.call(patch, "name")) {
    next.name = parseContactText(patch, "name");
    if (!next.name) throw new Error("'name' cannot be empty");
  }
  for (const field of ["email", "phone", "title", "linkedin"]) {
    if (Object.prototype.hasOwnProperty.call(patch, field)) next[field] = parseContactText(patch, field) || null;
  }
  if (next.linkedin && !isValidHttpUrl(next.linkedin)) {
    throw new Error("LinkedIn must be a valid http(s) URL");
  }
  if (companyId !== undefined) next.company_id = companyId;
  let changed = false;
  for (const [field, value] of Object.entries(next)) {
    if (value !== contact[field]) {
      contact[field] = value;
      changed = true;
    }
  }
  if (applicationIds !== undefined && setContactApplications(db.state, contactId, applicationIds)) changed = true;
  if (!changed) return { changes: 0 };
  persist(db);
  return { changes: 1 };
}

function deleteContact(db, id) {
  ensureJsonDb(db);
  const contactId = Number(id);
  if (!Number.isFinite(contactId) || contactId <= 0) throw new Error("Invalid id");
  const before = db.state.contacts.length;
  db.state.contacts = db.state.contacts.filter(row => row.id !== contactId);
  if (before === db.state.contacts.length) {
    return { changes: 0 };
  }
  db.state.contactApplications = db.state.contactApplications.filter(row => row.contact_id !== contactId);
  persist(db);
  return { changes: 1 };
}

// Verknüpft einen vorhandenen Kontakt mit einer Bewerbung (z. B. eine
// Recruiterin, die mehrere Stellen betreut).
function linkContactToApplication(db, contactId, applicationId) {
  ensureJsonDb(db);
  const contact = findById(db.state.contacts, contactId, "Contact");
  const app = findById(db.state.applications, applicationId, "Application");
  if (db.state.contactApplications.some(row => row.contact_id === contact.id && row.application_id === app.id)) {
    return { changes: 0 };
  }
  db.state.contactApplications.push({ contact_id: contact.id, application_id: app.id });
  persist(db);
  return { changes: 1 };
}

// Löst die Verknüpfung; der Kontakt selbst bleibt erhalten.
function unlinkContactFromApplication(db, contactId, applicationId) {
  ensureJsonDb(db);
  const cId = toPositiveNumber(contactId);
  const aId = toPositiveNumber(applicationId);
  if (!cId || !aId) throw new Error("Invalid id");
  const before = db.state.contactApplications.length;
  db.state.contactApplications = db.state.contactApplications.filter(row => !(row.contact_id === cId && row.application_id === aId));
  if (before === db.state.contactApplications.length) return { changes: 0 };
  persist(db);
  return { changes: 1 };
}

function findById(rows, id, label) {
  const num = toPositiveNumber(id);
  if (!num) throw new Error("Invalid id");
  const row = rows.find(item => item.id === num);
  if (!row) throw new Error(`${label} not found`);
  return row;
}

function listActivities(db) {
  ensureJsonDb(db);
  return db.state.activities
    .slice()
    .sort((a, b) => {
      if (a.date === b.date) return b.id - a.id;
      if (!a.date) return 1;
      if (!b.date) return -1;
      return new Date(b.date) - new Date(a.date);
    })
    .map(activity => {
      const application = db.state.applications.find(app => app.id === activity.application_id);
      return {
        ...activityView(activity),
        application_company: application ? application.company : null,
        application_role: application ? (application.role ?? null) : null,
      };
    });
}

function createActivity(db, input = {}) {
  ensureJsonDb(db);
  const applicationId = toPositiveNumber(input.applicationId ?? input.application_id);
  if (!applicationId) throw new Error("'applicationId' is required");
  const application = db.state.applications.find(app => app.id === applicationId);
  if (!application) throw new Error("Application not found");
  if (typeof input.type !== "string" || !input.type.trim()) throw new Error("'type' is required");
  const type = parseActivityType(input.type);
  const typeDetail = parseActivityText(activityDetailInput(input), "type_detail");
  const texts = {};
  for (const name of ACTIVITY_TEXT_FIELDS) texts[name] = parseActivityText(input[name], name);
  const dateRaw = typeof input.date === "string" ? input.date.trim() : "";
  if (dateRaw) {
    const parsed = new Date(dateRaw);
    if (Number.isNaN(parsed.valueOf())) throw new Error("Invalid date");
  }
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";
  const prep = hasOwn(input, "prep") ? parsePrep(input.prep) : null;
  if (prep && type !== PREP_TYPE) throw new Error("Interview preparation is only available for interviews");
  const id = nextId(db.state, "Activity");
  db.state.activities.push({
    id,
    application_id: applicationId,
    type,
    type_detail: type === OTHER_ACTIVITY_TYPE ? typeDetail : null,
    date: dateRaw ? new Date(dateRaw).toISOString() : null,
    notes: notes || null,
    ...texts,
    prep,
    created_at: new Date().toISOString(),
  });
  persist(db);
  return { id, changes: 1 };
}

function updateActivity(db, id, patch = {}) {
  ensureJsonDb(db);
  const activityId = Number(id);
  if (!Number.isFinite(activityId) || activityId <= 0) throw new Error("Invalid id");
  const activity = db.state.activities.find(row => row.id === activityId);
  if (!activity) return { changes: 0 };
  let changed = false;
  if (Object.prototype.hasOwnProperty.call(patch, "applicationId") || Object.prototype.hasOwnProperty.call(patch, "application_id")) {
    const raw = patch.applicationId ?? patch.application_id;
    const applicationId = toPositiveNumber(raw);
    if (!applicationId) throw new Error("Invalid applicationId");
    const application = db.state.applications.find(app => app.id === applicationId);
    if (!application) throw new Error("Application not found");
    if (applicationId !== activity.application_id) {
      activity.application_id = applicationId;
      changed = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "type")) {
    if (typeof patch.type !== "string" || !patch.type.trim()) throw new Error("'type' cannot be empty");
    const type = parseActivityType(patch.type);
    if (type !== activity.type) {
      activity.type = type;
      changed = true;
    }
  }
  // Eigene Bezeichnung gibt es nur bei "Sonstiges"; ein Wechsel auf einen
  // anderen Typ leert sie.
  let nextDetail = activity.type_detail;
  if (hasActivityDetailInput(patch)) nextDetail = parseActivityText(activityDetailInput(patch), "type_detail");
  if (activity.type !== OTHER_ACTIVITY_TYPE) nextDetail = null;
  if (nextDetail !== activity.type_detail) {
    activity.type_detail = nextDetail;
    changed = true;
  }
  for (const name of ACTIVITY_TEXT_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(patch, name)) continue;
    const next = parseActivityText(patch[name], name);
    if (next !== activity[name]) {
      activity[name] = next;
      changed = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "date")) {
    const dateRaw = typeof patch.date === "string" ? patch.date.trim() : "";
    if (dateRaw) {
      const parsed = new Date(dateRaw);
      if (Number.isNaN(parsed.valueOf())) throw new Error("Invalid date");
      const iso = parsed.toISOString();
      if (iso !== activity.date) {
        activity.date = iso;
        changed = true;
      }
    } else {
      if (activity.date !== null) {
        activity.date = null;
        changed = true;
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, "notes")) {
    const notes = typeof patch.notes === "string" ? patch.notes.trim() : "";
    const next = notes || null;
    if (next !== activity.notes) {
      activity.notes = next;
      changed = true;
    }
  }
  // Gesprächsvorbereitung (F12): nur bei Vorstellungsgesprächen. Ein späterer
  // Typwechsel lässt bereits Eingetragenes bestehen (nichts geht verloren).
  if (Object.prototype.hasOwnProperty.call(patch, "prep")) {
    const next = parsePrep(patch.prep);
    if (next && activity.type !== PREP_TYPE) throw new Error("Interview preparation is only available for interviews");
    if (!samePrep(next, activity.prep)) {
      activity.prep = next;
      changed = true;
    }
  }
  if (!changed) return { changes: 0 };
  persist(db);
  return { changes: 1 };
}

function deleteActivity(db, id) {
  ensureJsonDb(db);
  const activityId = Number(id);
  if (!Number.isFinite(activityId) || activityId <= 0) throw new Error("Invalid id");
  const before = db.state.activities.length;
  db.state.activities = db.state.activities.filter(row => row.id !== activityId);
  if (before === db.state.activities.length) {
    return { changes: 0 };
  }
  persist(db);
  return { changes: 1 };
}

function getApplicationFull(db, id) {
  ensureJsonDb(db);
  const appId = Number(id);
  if (!Number.isFinite(appId) || appId <= 0) throw new Error("Invalid id");
  const application = db.state.applications.find(row => row.id === appId);
  if (!application) return null;
  const linkedIds = new Set(db.state.contactApplications.filter(row => row.application_id === appId).map(row => row.contact_id));
  const contacts = db.state.contacts
    .filter(row => linkedIds.has(row.id))
    .sort((a, b) => a.id - b.id)
    .map(row => contactView(db.state, row));
  // Kontakte der Firma, die noch nicht verknüpft sind (zum schnellen
  // Verknüpfen im Detailpanel).
  const companyContacts = db.state.contacts
    .filter(row => !linkedIds.has(row.id) && row.company_id && row.company_id === application.company_id)
    .sort((a, b) => compareByName(a.name, b.name) || a.id - b.id)
    .map(row => contactView(db.state, row));
  const activities = db.state.activities
    .filter(row => row.application_id === appId)
    .sort((a, b) => {
      if (a.date === b.date) return b.id - a.id;
      if (!a.date) return 1;
      if (!b.date) return -1;
      return new Date(b.date) - new Date(a.date);
    })
    .map(activityView);
  const tags = db.state.applicationTags
    .filter(row => row.application_id === appId)
    .map(row => db.state.tags.find(tag => tag.id === row.tag_id))
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(row => ({ ...row }));
  const companyRow = db.state.companies.find(row => row.id === application.company_id);
  // Weitere Bewerbungen bei derselben Firma, neueste zuerst.
  const otherApplications = db.state.applications
    .filter(row => row.id !== appId && row.company_id === application.company_id)
    .sort((a, b) => {
      const da = a.applied_at || a.created_at.slice(0, 10);
      const dbb = b.applied_at || b.created_at.slice(0, 10);
      if (da === dbb) return b.id - a.id;
      return da < dbb ? 1 : -1;
    })
    .map(row => ({
      ...applicationSummary(row),
      applied_at: row.applied_at,
      created_at: row.created_at,
      result: row.result,
      archived: row.archived,
    }));
  return {
    application: {
      ...copyApplication(application),
      proof_submissions: submissionsByApplication(db.state.proofSubmissions).get(appId) || [],
    },
    company: companyRow ? { ...companyRow } : null,
    contacts,
    company_contacts: companyContacts,
    other_applications: otherApplications,
    activities,
    tags,
    documents: documentsForApplication(db.state, appId),
  };
}

// ---------------------------------------------------------------------------
// Dokumente (Review Punkt 14)
//
// Die Datenbank kennt nur Metadaten. Kopieren, Öffnen und Löschen der Dateien
// übernimmt src/documentStore.js im Main-Prozess.

// Ansicht für den Renderer: ohne gespeicherten Dateinamen.
function documentView(row) {
  return {
    id: row.id,
    application_id: row.application_id,
    kind: row.kind,
    original_name: row.original_name,
    size: row.size,
    created_at: row.created_at,
  };
}

function documentsForApplication(state, appId) {
  return state.documents
    .filter(row => row.application_id === appId)
    .sort((a, b) => {
      const ka = DOCUMENT_KIND_VALUES.indexOf(a.kind);
      const kb = DOCUMENT_KIND_VALUES.indexOf(b.kind);
      if (ka !== kb) return ka - kb;
      if (a.created_at === b.created_at) return b.id - a.id;
      return a.created_at < b.created_at ? 1 : -1;
    })
    .map(documentView);
}

function parseDocumentKind(value) {
  if (value === undefined || value === null || value === "") return "other";
  if (typeof value !== "string" || !DOCUMENT_KIND_VALUES.includes(value)) {
    throw new Error(`Invalid document kind. Allowed: ${DOCUMENT_KIND_VALUES.join(", ")}`);
  }
  return value;
}

function listDocuments(db, applicationId) {
  ensureJsonDb(db);
  const appId = toPositiveNumber(applicationId);
  if (!appId) throw new Error("Invalid id");
  return documentsForApplication(db.state, appId);
}

// Vollständiger Eintrag (mit stored_name) für den Main-Prozess.
function getDocument(db, id) {
  ensureJsonDb(db);
  const docId = toPositiveNumber(id);
  if (!docId) throw new Error("Invalid id");
  const row = db.state.documents.find(doc => doc.id === docId);
  return row ? { ...row } : null;
}

// Legt ein Dokument an. storeFile(id) kopiert die Datei und liefert
// { storedName, size }. Scheitert danach das Speichern der Datenbank, wird
// der Eintrag zurückgenommen und der Fehler weitergereicht; die kopierte
// Datei räumt der Aufrufer weg.
function addDocument(db, input = {}, storeFile) {
  ensureJsonDb(db);
  if (typeof storeFile !== "function") throw new Error("storeFile fehlt");
  const appId = toPositiveNumber(input.applicationId ?? input.application_id);
  if (!appId || !db.state.applications.some(row => row.id === appId)) throw new Error("Application not found");
  const kind = parseDocumentKind(input.kind);
  const originalName = typeof input.originalName === "string" ? input.originalName.trim() : "";
  if (!originalName) throw new Error("'originalName' is required");
  if (originalName.length > MAX_DOCUMENT_NAME_LENGTH) throw new Error("'originalName' is too long");
  // Nur lesbare Datenbank: verständliche Meldung, bevor etwas kopiert wird.
  if (db.readOnly) persist(db);
  const id = nextId(db.state, "Document");
  const stored = storeFile(id);
  const row = {
    id,
    application_id: appId,
    kind,
    original_name: originalName,
    stored_name: stored.storedName,
    size: Number(stored.size) >= 0 ? Number(stored.size) : 0,
    created_at: new Date().toISOString(),
  };
  db.state.documents.push(row);
  try {
    persist(db);
  } catch (err) {
    db.state.documents = db.state.documents.filter(doc => doc.id !== id);
    throw err;
  }
  return documentView(row);
}

// Ändert die Art eines Dokuments (z. B. "Sonstiges" -> "Anschreiben").
function updateDocument(db, id, patch = {}) {
  ensureJsonDb(db);
  const docId = toPositiveNumber(id);
  if (!docId) throw new Error("Invalid id");
  const row = db.state.documents.find(doc => doc.id === docId);
  if (!row) return { changes: 0 };
  if (!patch || !Object.prototype.hasOwnProperty.call(patch, "kind")) return { changes: 0 };
  const kind = parseDocumentKind(patch.kind);
  if (kind === row.kind) return { changes: 0 };
  row.kind = kind;
  persist(db);
  return { changes: 1 };
}

// Entfernt den Eintrag und liefert ihn zurück, damit der Aufrufer die Datei
// löschen kann.
function deleteDocument(db, id) {
  ensureJsonDb(db);
  const docId = toPositiveNumber(id);
  if (!docId) throw new Error("Invalid id");
  const row = db.state.documents.find(doc => doc.id === docId);
  if (!row) return null;
  db.state.documents = db.state.documents.filter(doc => doc.id !== docId);
  persist(db);
  return { ...row };
}

function getDocumentKinds() {
  return DOCUMENT_KINDS.map(o => ({ ...o }));
}

function getSettings(db) {
  ensureJsonDb(db);
  return { ...normalizeSettings(db.state.settings) };
}

// Übernimmt nur bekannte Felder; leere Werte löschen eine Angabe.
function updateSettings(db, patch = {}) {
  ensureJsonDb(db);
  if (!patch || typeof patch !== "object") throw new Error("Invalid settings");
  const current = normalizeSettings(db.state.settings);
  const next = { ...current };
  for (const name of TEXT_SETTINGS_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(patch, name)) continue;
    const value = patch[name];
    if (value !== null && value !== undefined && typeof value !== "string") {
      throw new Error(`Invalid value for '${name}'`);
    }
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed.length > MAX_SETTING_LENGTH) throw new Error(`'${name}' is too long`);
    next[name] = trimmed || null;
  }
  for (const name of NUMBER_SETTINGS_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(patch, name)) continue;
    const value = parseGoal(patch[name]);
    if (value === undefined) {
      throw new Error(`Das Monatsziel muss eine ganze Zahl zwischen 1 und ${MAX_MONTHLY_GOAL} sein.`);
    }
    next[name] = value;
  }
  for (const name of NUMBER_SETTING_NAMES) {
    if (!Object.prototype.hasOwnProperty.call(patch, name)) continue;
    const value = parseBoundedInt(name, patch[name]);
    if (value === undefined) throw new Error(invalidNumberMessage(name));
    next[name] = value;
  }
  const orderError = thresholdOrderError(next);
  if (orderError && ("follow_up_days" in patch || "no_response_days" in patch)) throw new Error(orderError);
  for (const name of BOOLEAN_SETTING_NAMES) {
    if (!Object.prototype.hasOwnProperty.call(patch, name)) continue;
    if (typeof patch[name] !== "boolean") throw new Error(`Invalid value for '${name}'`);
    next[name] = patch[name];
  }
  if (Object.prototype.hasOwnProperty.call(patch, "theme")) {
    const value = patch.theme === null ? null : explicitThemePreference(patch.theme);
    if (patch.theme !== null && value === null) throw new Error("Invalid value for 'theme'");
    next.theme = value;
  }
  const changed = SETTINGS_FIELDS.some(name => next[name] !== current[name]);
  db.state.settings = next;
  if (!changed) return { changes: 0 };
  persist(db);
  return { changes: 1 };
}

function toPositiveNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.trunc(num);
}

module.exports = {
  allowedStatuses,
  getStatusOptions,
  getActivityTypeOptions,
  ACTIVITY_TEXT_FIELDS,
  SCHEMA_VERSION,
  getApplicationFieldOptions,
  BACKUP_COUNT,
  DAILY_BACKUP_COUNT,
  WEEKLY_BACKUP_COUNT,
  resolveDbPath,
  runInTransaction,
  stateFromObject,
  exportState,
  replaceState,
  openDatabase,
  seedSampleData,
  getStats,
  createApplication: atomic(createApplication),
  listApplications,
  recordProofSubmission: atomic(recordProofSubmission),
  listProofSubmissions,
  deleteApplication: atomic(deleteApplication),
  TRASH_RETENTION_DAYS,
  listTrash,
  restoreApplication: atomic(restoreApplication),
  removeTrashEntry: atomic(removeTrashEntry),
  emptyTrash: atomic(emptyTrash),
  purgeExpiredTrash: atomic(purgeExpiredTrash),
  getApplicationDeleteImpact,
  updateApplication: atomic(updateApplication),
  bulkUpdateApplications: atomic(bulkUpdateApplications),
  updateStatusHistoryEntry: atomic(updateStatusHistoryEntry),
  listContacts,
  createContact: atomic(createContact),
  updateContact: atomic(updateContact),
  deleteContact: atomic(deleteContact),
  linkContactToApplication: atomic(linkContactToApplication),
  unlinkContactFromApplication: atomic(unlinkContactFromApplication),
  listCompanies,
  createCompany: atomic(createCompany),
  updateCompany: atomic(updateCompany),
  deleteCompany: atomic(deleteCompany),
  listActivities,
  createActivity: atomic(createActivity),
  updateActivity: atomic(updateActivity),
  deleteActivity: atomic(deleteActivity),
  getApplicationFull,
  listTags,
  MAX_TAG_LENGTH,
  MAX_TAGS_PER_APPLICATION,
  SETTINGS_FIELDS,
  MAX_MONTHLY_GOAL,
  getSettings,
  updateSettings: atomic(updateSettings),
  DOCUMENT_KINDS,
  getDocumentKinds,
  listDocuments,
  getDocument,
  addDocument,
  updateDocument: atomic(updateDocument),
  deleteDocument: atomic(deleteDocument),
};
