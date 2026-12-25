"use strict";

// Dateiformat: Version, Aufbau, Einlesen und Prüfen.

/** @typedef {import("./types").State} State */
/** @typedef {import("./types").RawRow} RawRow */
/** @typedef {import("./types").LoadReport} LoadReport */

const fs = require("node:fs");
const { normalizeSubmissionRow } = require("../proofHistory");
const { emptySettings, normalizeSettings } = require("./settings");
const {
  normalizeApplicationRow,
  normalizeCompanyRow,
  normalizeContactRow,
  normalizeActivityRow,
  normalizeTagRow,
  normalizeApplicationTagRow,
  normalizeContactApplicationRow,
  normalizeDocumentRow,
  normalizeExpenseRow,
  normalizeTrashRow,
} = require("./rows");
const { ensureSequencesCoverExistingRows, ensureCompanyIntegrity } = require("./integrity");
const { migrateState, migrateResultRow } = require("./migrations");

// Version des Dateiformats. Jede Änderung an der Struktur erhöht sie und bekommt
// einen Migrationsschritt in migrateState().
//   1: Ursprungsformat (ohne meta.schemaVersion)
//   2: Bewerbung mit Nachweis-Feldern (applied_at, channel, source, ...),
//      updated_at und archived
//   3: Einstellungen (settings) mit Name, Kunden- und BG-Nummer für den
//      Nachweis-Export
//   4: Einstellung monthly_goal (Mindestzahl Bewerbungen pro Monat)
//   5: Status als stabiler Schlüssel ("applied" statt "Beworben") und
//      Statushistorie status_history [{ from, to, at }] je Bewerbung
//   6: Fristen je Bewerbung: deadline (Bewerbungsschluss) und follow_up_at
//      (Nachfassen am)
//   7: Firmen als eigene Entität (companies) mit Anschrift; Bewerbungen
//      verweisen per company_id auf ihre Firma, Kontakte optional ebenfalls.
//      Kontakte und Bewerbungen sind n:m verknüpft (contactApplications)
//      statt über contacts[].application_id.
//   8: Dokumente pro Bewerbung (documents, Dateien unter userData/documents)
//      und Feld job_ad_text (kopierter Anzeigentext) je Bewerbung
//   9: Aktivitätstyp als stabiler Schlüssel aus einer festen Liste
//      ("interview" statt Freitext), eigene Bezeichnung für "Sonstiges" in
//      type_detail sowie neue Felder location (Ort/Link), participants
//      (Teilnehmer) und outcome (Ergebnis) je Aktivität
//  10: Nachweis-Historie (proofSubmissions): bei jedem Export Zeitraum, Datum,
//      Format und die enthaltenen Bewerbungen (Review 2, F3)
//  11: Einstellungen mit Schwellenwerten (follow_up_days, no_response_days,
//      upcoming_days, event_minutes) und Schalter reminders_enabled
//      (Review 2, F5 und B3-3). Später dazu, ohne neue Version und
//      fehlend = null: theme (B2-5), proof_due_day (N6)
//  12: Papierkorb (trash): gelöschte Bewerbungen bleiben mit Aktivitäten,
//      Dokument-Einträgen, Kontakt-Verknüpfungen und Tags 30 Tage wiederher-
//      stellbar (Review 2, F8)
//  13: Gesprächsvorbereitung (Review 2, F12): Feld prep an Aktivitäten
//      (Fragen an die Firma, Gehaltsvorstellung, Anfahrt, Checkliste)
//  14: Feld result ("Ergebnis") entfällt, der Status ist allein maßgeblich
//      (Review 3, B3-1); abweichende Ergebnisse bleiben erhalten
//  15: Bewerbungskosten (expenses), Feld cost_request an Aktivitäten
//      (Reisekosten-Antrag) und Schalter cost_reminders_enabled (N2)
const SCHEMA_VERSION = 15;

// Listen der Datenbankdatei. Ältere Formate haben nicht alle davon.
const COLLECTIONS = Object.freeze([
  "companies",
  "applications",
  "contacts",
  "activities",
  "tags",
  "applicationTags",
  "contactApplications",
  "documents",
  "proofSubmissions",
  "expenses",
  "trash",
]);

const DEFAULT_STATE = Object.freeze({
  meta: {
    schemaVersion: SCHEMA_VERSION,
    nextApplicationId: 1,
    nextContactId: 1,
    nextActivityId: 1,
    nextTagId: 1,
    nextCompanyId: 1,
    nextDocumentId: 1,
    nextProofSubmissionId: 1,
    nextExpenseId: 1,
  },
  settings: {},
  companies: [],
  applications: [],
  contacts: [],
  contactApplications: [],
  activities: [],
  tags: [],
  applicationTags: [],
  documents: [],
  proofSubmissions: [],
  expenses: [],
  trash: [],
});

/** @returns {State} */
function deepCloneState() {
  return {
    meta: { ...DEFAULT_STATE.meta },
    settings: emptySettings(),
    companies: [],
    applications: [],
    contacts: [],
    contactApplications: [],
    activities: [],
    tags: [],
    applicationTags: [],
    documents: [],
    proofSubmissions: [],
    expenses: [],
    trash: [],
  };
}

/**
 * @param {unknown} value
 * @returns {value is RawRow}
 */
function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

// Wirft, wenn der Inhalt nicht wie eine Datenbank aussieht (z. B. "{}"). Ohne
// diese Prüfung würde er still als leerer Bestand geladen. meta und
// applications gab es in jedem Format, meta.schemaVersion nicht.
/** @param {unknown} parsed */
function assertStructure(parsed) {
  if (!isPlainObject(parsed)) throw new Error("Datei enthält kein gültiges Datenbankobjekt");
  if (!isPlainObject(parsed.meta)) throw new Error("Der Abschnitt „meta“ fehlt oder ist ungültig");
  // Neuere Versionen dürfen anders aufgebaut sein; sie werden nur gelesen.
  if (readSchemaVersion(parsed) > SCHEMA_VERSION) return;
  if (!Array.isArray(parsed.applications)) throw new Error("Die Liste „applications“ fehlt oder ist ungültig");
  for (const name of COLLECTIONS) {
    if (parsed[name] !== undefined && !Array.isArray(parsed[name])) throw new Error(`„${name}“ ist keine Liste`);
  }
  if (parsed.settings !== undefined && parsed.settings !== null && !isPlainObject(parsed.settings)) {
    throw new Error("Der Abschnitt „settings“ ist ungültig");
  }
}

// Liest und validiert eine Datenbankdatei. Wirft bei leerer, unlesbarer oder
// strukturell ungültiger Datei, damit der Aufrufer die Datei sichern kann,
// statt sie beim nächsten Speichern stillschweigend zu überschreiben.
// report.droppedRows zählt unlesbare Einträge, die nicht übernommen werden.
/**
 * @param {string} filePath
 * @param {LoadReport} [report]
 */
function parseStateFile(filePath, report) {
  const raw = fs.readFileSync(filePath, "utf8");
  if (!raw.trim()) throw new Error("Datei ist leer");
  return buildState(JSON.parse(raw), report);
}

/**
 * @param {any} parsed
 * @param {LoadReport} [report]
 * @returns {State}
 */
function buildState(parsed, report = { droppedRows: 0 }) {
  assertStructure(parsed);
  // Normalisiert eine Liste und zählt, was dabei wegfällt.
  /**
   * @template T
   * @param {unknown[]} list
   * @param {(row: RawRow) => T | null} normalize
   * @returns {T[]}
   */
  const rows = (list, normalize) => {
    const out = list.map(row => (isPlainObject(row) ? normalize(row) : null)).filter(row => row !== null);
    report.droppedRows += list.length - out.length;
    return out;
  };
  const state = deepCloneState();
  const fileVersion = readSchemaVersion(parsed);
  if (parsed.meta && typeof parsed.meta === "object") {
    state.meta = {
      schemaVersion: SCHEMA_VERSION,
      nextApplicationId: Number(parsed.meta.nextApplicationId) > 0 ? Number(parsed.meta.nextApplicationId) : 1,
      nextContactId: Number(parsed.meta.nextContactId) > 0 ? Number(parsed.meta.nextContactId) : 1,
      nextActivityId: Number(parsed.meta.nextActivityId) > 0 ? Number(parsed.meta.nextActivityId) : 1,
      nextTagId: Number(parsed.meta.nextTagId) > 0 ? Number(parsed.meta.nextTagId) : 1,
      nextCompanyId: Number(parsed.meta.nextCompanyId) > 0 ? Number(parsed.meta.nextCompanyId) : 1,
      nextDocumentId: Number(parsed.meta.nextDocumentId) > 0 ? Number(parsed.meta.nextDocumentId) : 1,
      nextProofSubmissionId: Number(parsed.meta.nextProofSubmissionId) > 0 ? Number(parsed.meta.nextProofSubmissionId) : 1,
      nextExpenseId: Number(parsed.meta.nextExpenseId) > 0 ? Number(parsed.meta.nextExpenseId) : 1,
    };
  }
  state.settings = normalizeSettings(parsed.settings);
  /** @param {RawRow} row */
  const upgrade = row => (fileVersion < 14 ? migrateResultRow(row) : row);
  if (Array.isArray(parsed.companies)) state.companies = rows(parsed.companies, normalizeCompanyRow);
  if (Array.isArray(parsed.applications)) state.applications = rows(parsed.applications, row => normalizeApplicationRow(upgrade(row)));
  if (Array.isArray(parsed.contacts)) state.contacts = rows(parsed.contacts, normalizeContactRow);
  if (Array.isArray(parsed.activities)) state.activities = rows(parsed.activities, normalizeActivityRow);
  if (Array.isArray(parsed.tags)) state.tags = rows(parsed.tags, normalizeTagRow);
  if (Array.isArray(parsed.applicationTags)) state.applicationTags = rows(parsed.applicationTags, normalizeApplicationTagRow);
  if (Array.isArray(parsed.contactApplications)) {
    state.contactApplications = rows(parsed.contactApplications, normalizeContactApplicationRow);
  }
  if (Array.isArray(parsed.documents)) state.documents = rows(parsed.documents, normalizeDocumentRow);
  if (Array.isArray(parsed.proofSubmissions)) {
    state.proofSubmissions = rows(parsed.proofSubmissions, normalizeSubmissionRow);
  }
  if (Array.isArray(parsed.expenses)) state.expenses = rows(parsed.expenses, normalizeExpenseRow);
  if (Array.isArray(parsed.trash)) {
    state.trash = rows(parsed.trash, entry => {
      const application = isPlainObject(entry.application) ? upgrade(entry.application) : entry.application;
      const out = normalizeTrashRow({ ...entry, application });
      if (!out) return null;
      for (const name of /** @type {const} */ (["activities", "documents"])) {
        const raw = Array.isArray(entry[name]) ? entry[name].length : 0;
        report.droppedRows += raw - out[name].length;
      }
      return out;
    });
  }
  ensureSequencesCoverExistingRows(state);
  migrateState(state, fileVersion, parsed);
  ensureCompanyIntegrity(state);
  // Eine Datei aus einer neueren App-Version behält ihre Versionsnummer, damit
  // loadState sie erkennt und nur lesend öffnet (unbekannte Felder würden beim
  // Speichern sonst verloren gehen).
  state.meta.schemaVersion = Math.max(fileVersion, SCHEMA_VERSION);
  return state;
}

/** @param {any} parsed */
function readSchemaVersion(parsed) {
  const raw = parsed && parsed.meta ? Number(parsed.meta.schemaVersion) : NaN;
  return Number.isInteger(raw) && raw > 0 ? raw : 1;
}

// Prüft und normalisiert einen kompletten Datenbestand (z. B. aus einer
// Sicherung) wie beim Laden der Datei. Wirft bei ungültigem Inhalt und bei
// Daten aus einer neueren App-Version.
/**
 * @param {unknown} parsed
 * @param {LoadReport} [report]
 */
function stateFromObject(parsed, report) {
  const state = buildState(parsed, report);
  if (state.meta.schemaVersion > SCHEMA_VERSION) {
    throw new Error(
      `Die Daten stammen aus einer neueren Version der App (Format ${state.meta.schemaVersion}, unterstützt: ${SCHEMA_VERSION}). Bitte die App aktualisieren.`,
    );
  }
  return state;
}

module.exports = { SCHEMA_VERSION, deepCloneState, parseStateFile, stateFromObject };
