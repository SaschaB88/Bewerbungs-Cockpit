"use strict";

// Bewerbungen: anlegen, auflisten, ändern.

const { localDayString } = require("../applicationFields");
const { FINAL_STATUSES, isSentStatus, statusChange, normalizeStatusHistory } = require("../statusWorkflow");
const { submissionsByApplication } = require("../proofHistory");
const { nextId } = require("../storage/integrity");
const { persist, ensureJsonDb } = require("../storage/database");
const { requireId } = require("../shared/input");
const { indexById } = require("./common");
const { tagNamesFor, tagNamesByApplication, replaceApplicationTags } = require("./tags");
const { tagKey } = require("./input/tags");
const { companyAddressFor, companyForApplicationInput } = require("./companies");
const { allowedStatuses, parseNewApplication, parseApplicationPatch, parseBulkChange, parseHistoryEdit } = require("./input/applications");

function createApplication(db, input = {}) {
  ensureJsonDb(db);
  const { role, status, url, notes, extra, tagNames } = parseNewApplication(input);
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
    role,
    status,
    url,
    notes,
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
  const tagNames = tagNamesByApplication(db.state);
  const companies = indexById(db.state.companies);
  return db.state.applications
    .slice()
    .sort((a, b) => {
      if (a.created_at === b.created_at) return b.id - a.id;
      return new Date(b.created_at) - new Date(a.created_at);
    })
    .map(row => ({
      ...copyApplication(row),
      tags: (tagNames.get(row.id) || []).slice(),
      company_address: companyAddressFor(companies, row.company_id),
      // Nachweise, in denen die Bewerbung enthalten ist (neueste zuerst).
      proof_submissions: proofs.get(row.id) || [],
    }));
}

function copyApplication(row) {
  return { ...row, status_history: (row.status_history || []).map(entry => ({ ...entry })) };
}

function updateApplication(db, id, patch = {}) {
  ensureJsonDb(db);
  const appId = requireId(id);
  const app = db.state.applications.find(row => row.id === appId);
  if (!app) return { changes: 0 };
  const { company, status, fields, tagNames } = parseApplicationPatch(db.state, app, patch);
  let changed = false;
  if (company && (company.id !== app.company_id || company.name !== app.company)) {
    app.company_id = company.id;
    app.company = company.name;
    changed = true;
  }
  if (status) {
    if (!Array.isArray(app.status_history)) app.status_history = [];
    app.status_history.push(statusChange(app.status, status.value, status.at));
    app.status_history = normalizeStatusHistory(app.status_history);
    app.status = status.value;
    changed = true;
  }
  for (const [name, value] of Object.entries(fields)) {
    if (value !== app[name]) {
      app[name] = value;
      changed = true;
    }
  }
  if (tagNames && replaceApplicationTags(db.state, appId, tagNames)) changed = true;
  if (!changed) return { changes: 0 };
  app.updated_at = new Date().toISOString();
  persist(db);
  return { changes: 1 };
}

// Sammelaktionen der Bewerbungsliste (Review 2, F9): ein Schritt für mehrere
// Bewerbungen. change ist genau eine von
//   { archived: true|false }
//   { status, status_changed_at?, archive? }
//       (schreibt je Bewerbung die Historie; archive: true archiviert mit)
//   { add_tag: "Name" }              (fügt hinzu, ersetzt keine vorhandenen Tags)
// Alles oder nichts: Scheitert eine Bewerbung (z. B. Tag-Grenze), bleibt der
// gesamte Stand unverändert. Nutzt updateApplication, damit Statushistorie,
// Abschlussdatum und Tag-Regeln genau wie bei der Einzeländerung gelten.
// Unbekannte oder inzwischen gelöschte IDs werden als "skipped" gezählt.
function bulkUpdateApplications(db, ids, change = {}) {
  ensureJsonDb(db);
  const { unique, kind, tagName } = parseBulkChange(ids, change);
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
      if (change.archive) patch.archived = true;
      // Wie in der Einzeländerung: Wer "Geplant" verlässt, ist beworben.
      if (!isSentStatus(app.status) && isSentStatus(change.status) && !app.applied_at) {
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
  const appId = requireId(id);
  const app = db.state.applications.find(row => row.id === appId);
  if (!app) throw new Error("Application not found");
  const history = Array.isArray(app.status_history) ? app.status_history : [];
  const { index: i, when } = parseHistoryEdit(history, index, at);
  const entry = history[i];
  if (entry.at === when.toISOString()) return { changes: 0 };
  // Stammt das Abschlussdatum aus diesem Eintrag, wandert es mit.
  const closedByEntry =
    i === history.length - 1 && entry.to === app.status && FINAL_STATUSES.includes(app.status) && app.closed_at === localDayString(new Date(entry.at));
  if (closedByEntry) app.closed_at = localDayString(when);
  entry.at = when.toISOString();
  app.status_history = normalizeStatusHistory(history);
  app.updated_at = new Date().toISOString();
  persist(db);
  return { changes: 1 };
}

module.exports = { allowedStatuses, createApplication, listApplications, copyApplication, updateApplication, bulkUpdateApplications, updateStatusHistoryEntry };
