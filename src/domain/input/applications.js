"use strict";

// Eingabeprüfung: Bewerbungen. Liefert die geprüften Werte; eine noch
// unbekannte Firma in einer Änderung wird dabei angelegt.

const { APPLICATION_FIELDS, APPLICATION_FIELD_NAMES, localDayString } = require("../../applicationFields");
const { STATUS_KEYS, DEFAULT_STATUS, FINAL_STATUSES, toStatusKey, parseStatusChangeDate } = require("../../statusWorkflow");
const { isValidHttpUrl } = require("../../httpUrl.mjs");
const { companyKey } = require("../../storage/integrity");
const { hasOwn, hasAny, trimmedText, requireId } = require("../../shared/input");
const { companyForApplicationInput } = require("../companies");
const { parseTagNames } = require("./tags");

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

// Prüft die zusätzlichen Bewerbungsfelder einer Eingabe. Bei withDefaults
// (Neuanlage) bekommen fehlende Felder ihren Leerwert, sonst kommen nur die
// übergebenen Felder zurück.
function parseApplicationFields(input, withDefaults) {
  const out = {};
  for (const name of APPLICATION_FIELD_NAMES) {
    const spec = APPLICATION_FIELDS[name];
    if (hasOwn(input, name)) {
      out[name] = spec.parse(input[name], name);
    } else if (withDefaults) {
      out[name] = spec.parse(undefined, name);
    }
  }
  return out;
}

// Das Abschlussdatum folgt dem Statuswechsel: Bei einem Endstand ist es der
// Tag des Wechsels, sonst wird es geleert. Ein neu eingetragenes Datum hat
// Vorrang; das unverändert mitgeschickte bisherige zählt nicht als neu (das
// Formular sendet immer alle Felder).
function followStatusWithClosedAt(extra, app, status) {
  if (extra.closed_at && extra.closed_at !== app.closed_at) return;
  extra.closed_at = FINAL_STATUSES.includes(status.value) ? localDayString(status.at) : null;
}

// Link zur Ausschreibung, "" bei leerer Angabe.
function parseApplicationUrl(value) {
  const url = trimmedText(value);
  if (url && !isValidHttpUrl(url)) {
    throw new Error("Invalid URL: must start with http(s) and be absolute");
  }
  return url;
}

// Geprüfte Werte einer neuen Bewerbung (ohne Firma, die erst danach bestimmt
// und bei Bedarf angelegt wird).
function parseNewApplication(input) {
  const hasCompanyInput = trimmedText(input.company) || (input.company_id ?? input.companyId) != null;
  if (!hasCompanyInput) throw new Error("'company' is required");
  const role = trimmedText(input.role);
  const status = input.status === undefined || input.status === null || input.status === "" ? DEFAULT_STATUS : parseStatus(input.status);
  const url = parseApplicationUrl(input.url);
  const notes = trimmedText(input.notes);
  const extra = parseApplicationFields(input, true);
  const tagNames = hasOwn(input, "tags") ? parseTagNames(input.tags) : [];
  return { role: role || null, status, url: url || null, notes: notes || null, extra, tagNames };
}

// Firma einer Änderung, undefined wenn die Änderung keine nennt. Ein
// unbekannter Name legt die Firma an.
function parseCompanyChange(state, app, patch) {
  const hasCompanyId = hasAny(patch, "company_id", "companyId");
  if (!hasCompanyId && !hasOwn(patch, "company")) return undefined;
  if (!hasCompanyId && !trimmedText(patch.company)) throw new Error("'company' cannot be empty");
  // Ein anderer Name ordnet die Bewerbung einer anderen (ggf. neuen) Firma
  // zu; umbenannt wird eine Firma über updateCompany.
  const sameName = !hasCompanyId && companyKey(patch.company) === companyKey(app.company);
  const company = sameName ? state.companies.find(row => row.id === app.company_id) : companyForApplicationInput(state, patch);
  if (!company) throw new Error("'company' cannot be empty");
  return company;
}

// Geprüfte Änderung einer Bewerbung: enthält nur, was die Eingabe nennt.
// status ist nur gesetzt, wenn er wechselt.
function parseApplicationPatch(state, app, patch) {
  const next = { company: parseCompanyChange(state, app, patch), fields: {} };
  if (hasOwn(patch, "role")) next.fields.role = trimmedText(patch.role) || null;
  if (hasOwn(patch, "status")) {
    const value = parseStatus(patch.status);
    // Optional: Datum des Wechsels (Standard jetzt), z. B. wenn die Absage
    // schon vor Tagen per Post kam. Ohne Statuswechsel wird es ignoriert.
    if (value !== app.status) next.status = { value, at: parseStatusChangeDate(patch.status_changed_at) };
  }
  if (hasOwn(patch, "url")) next.fields.url = parseApplicationUrl(patch.url) || null;
  if (hasOwn(patch, "notes")) next.fields.notes = trimmedText(patch.notes) || null;
  const extra = parseApplicationFields(patch, false);
  if (next.status) followStatusWithClosedAt(extra, app, next.status);
  Object.assign(next.fields, extra);
  if (hasOwn(patch, "tags")) next.tagNames = parseTagNames(patch.tags);
  return next;
}

// Sammelaktion: genau eine Änderung für eine Liste von Bewerbungen.
function parseBulkChange(ids, change) {
  if (!Array.isArray(ids) || ids.length === 0) throw new Error("No applications selected");
  const unique = [...new Set(ids.map(Number))];
  for (const id of unique) requireId(id);
  const kinds = ["archived", "status", "add_tag"].filter(key => change && hasOwn(change, key));
  if (kinds.length !== 1) throw new Error("Exactly one bulk action is required");
  const kind = kinds[0];
  let tagName = null;
  if (kind === "archived") {
    if (typeof change.archived !== "boolean") throw new Error("Invalid archived value");
  } else if (kind === "status") {
    parseStatus(change.status);
    if (change.archive !== undefined && typeof change.archive !== "boolean") throw new Error("Invalid archive value");
    if (change.status_changed_at) parseStatusChangeDate(change.status_changed_at);
  } else {
    const names = parseTagNames(change.add_tag);
    if (names.length !== 1) throw new Error("Exactly one tag is required");
    tagName = names[0];
  }
  return { unique, kind, tagName };
}

// Korrektur eines Eintrags der Statushistorie: Index und neuer Zeitpunkt.
function parseHistoryEdit(history, index, at) {
  const i = Number(index);
  if (!Number.isInteger(i) || i < 0 || i >= history.length) throw new Error("Status history entry not found");
  if (at === null || at === undefined || at === "") throw new Error("'status_changed_at' is required");
  return { index: i, when: parseStatusChangeDate(at) };
}

module.exports = { allowedStatuses, parseNewApplication, parseApplicationPatch, parseBulkChange, parseHistoryEdit };
