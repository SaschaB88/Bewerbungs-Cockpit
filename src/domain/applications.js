"use strict";

// Bewerbungen: anlegen, auflisten, ändern.

const { APPLICATION_FIELDS, APPLICATION_FIELD_NAMES, localDayString } = require("../applicationFields");
const { STATUS_KEYS, DEFAULT_STATUS, toStatusKey, normalizeStatusHistory, statusChange, parseStatusChangeDate } = require("../statusWorkflow");
const { isValidHttpUrl } = require("../httpUrl.mjs");
const { submissionsByApplication } = require("../proofHistory");
const { nextId, companyKey } = require("../storage/integrity");
const { persist, ensureJsonDb } = require("../storage/database");
const { parseTagNames, tagKey, tagNamesFor, replaceApplicationTags } = require("./tags");
const { companyAddressFor, companyForApplicationInput } = require("./companies");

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

function copyApplication(row) {
  return { ...row, status_history: (row.status_history || []).map(entry => ({ ...entry })) };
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

module.exports = { allowedStatuses, createApplication, listApplications, copyApplication, updateApplication, bulkUpdateApplications, updateStatusHistoryEntry };
