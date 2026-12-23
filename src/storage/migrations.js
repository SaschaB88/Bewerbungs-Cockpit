"use strict";

// Hebt ältere Datenbankdateien auf das aktuelle Format.

/** @typedef {import("./types").State} State */
/** @typedef {import("./types").RawRow} RawRow */

const { localDayString } = require("../applicationFields");
const { resolveCompanyByName, hasCompanyAddress, hasApplicationAddress } = require("./integrity");

// Hebt einen geladenen Zustand Schritt für Schritt auf SCHEMA_VERSION.
// parsed ist der Dateiinhalt vor der Normalisierung (für Felder, die es im
// neuen Format nicht mehr gibt).
/**
 * @param {State} state
 * @param {number} fromVersion
 * @param {RawRow} [parsed]
 */
function migrateState(state, fromVersion, parsed = {}) {
  if (fromVersion < 2) {
    // Bisher war created_at das einzige Datum. Für bereits abgeschickte
    // Bewerbungen ist es die beste Schätzung des Bewerbungsdatums; geplante
    // Bewerbungen bleiben ohne Datum.
    for (const app of state.applications) {
      if (!app.applied_at && app.status !== "planned" && app.created_at) {
        app.applied_at = localDayString(new Date(app.created_at));
      }
    }
  }
  // 3 und 4: settings kommt aus buildState() (fehlende Werte sind null),
  // weitere Schritte sind nicht nötig.
  // 5: normalizeApplicationRow() übersetzt die deutschen Statuswerte in
  // Schlüssel. Die Historie bleibt für Altdaten leer: wann ein Status gesetzt
  // wurde, ist nicht bekannt, und ein geschätztes Datum würde Kennzahlen wie
  // "Tage bis Antwort" verfälschen.
  // 6: deadline und follow_up_at sind für Altdaten leer
  // (normalizeApplicationFields), weitere Schritte sind nicht nötig.
  if (fromVersion < 7) migrateToCompanies(state, parsed);
  // 8: documents ist für Altdaten leer, job_ad_text ebenfalls
  // (normalizeApplicationFields), weitere Schritte sind nicht nötig.
  // 10: proofSubmissions ist für Altdaten leer; vor dieser Version erstellte
  // Nachweise sind nicht bekannt.
  // 9: normalizeActivityRow() übersetzt Freitext-Typen in Schlüssel. Bekannte
  // Texte ("Phone Screen", "Vorstellungsgespräch" ...) werden zum passenden
  // Typ, alle anderen zu "Sonstiges" mit dem bisherigen Text als type_detail,
  // sodass nichts verloren geht. location, participants und outcome sind leer.
}

// Schritt 7: Firmen aus den Firmennamen der Bewerbungen bilden und die
// bisherige 1:n-Zuordnung der Kontakte in Verknüpfungen umwandeln.
//  - Gleiche Namen (ohne Groß-/Kleinschreibung und Leerraum) ergeben eine
//    Firma. Der Name kommt aus der jüngsten Bewerbung, die Anschrift aus der
//    jüngsten Bewerbung mit Anschrift.
//  - Die Anschriftfelder der Bewerbungen bleiben unverändert erhalten.
//  - Jeder Kontakt bekommt die Firma seiner bisherigen Bewerbung und genau
//    eine Verknüpfung zu ihr.
/**
 * @param {State} state
 * @param {RawRow} parsed
 */
function migrateToCompanies(state, parsed) {
  const newestFirst = state.applications.slice().sort((a, b) => {
    if (a.created_at === b.created_at) return b.id - a.id;
    return a.created_at < b.created_at ? 1 : -1;
  });
  const spellings = new Map(); // company id -> Map(Schreibweise -> Anzahl)
  for (const app of newestFirst) {
    const company = resolveCompanyByName(state, app.company);
    app.company_id = company.id;
    if (!hasCompanyAddress(company) && hasApplicationAddress(app)) {
      company.street = app.employer_street;
      company.zip = app.employer_zip;
      company.city = app.employer_city;
    }
    const spelling = String(app.company || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!spelling) continue;
    if (!spellings.has(company.id)) spellings.set(company.id, new Map());
    const counts = spellings.get(company.id);
    counts.set(spelling, (counts.get(spelling) || 0) + 1);
  }
  // Name der Firma: die häufigste Schreibweise, bei Gleichstand die der
  // jüngsten Bewerbung (Map behält die Reihenfolge "neueste zuerst").
  for (const company of state.companies) {
    const counts = spellings.get(company.id);
    if (!counts) continue;
    /** @type {{ spelling: string, count: number } | null} */
    let best = null;
    for (const [spelling, count] of counts) {
      if (!best || count > best.count) best = { spelling, count };
    }
    company.name = /** @type {{ spelling: string }} */ (best).spelling;
  }
  const legacyContacts = parsed && Array.isArray(parsed.contacts) ? parsed.contacts : [];
  const legacyAppByContact = new Map();
  for (const raw of legacyContacts) {
    if (!raw || typeof raw !== "object") continue;
    const contactId = Number(raw.id);
    const appId = Number(raw.application_id);
    if (contactId > 0 && appId > 0) legacyAppByContact.set(contactId, appId);
  }
  // Bei doppelten IDs gilt der erste Treffer.
  const appsById = new Map();
  for (const row of state.applications) {
    if (!appsById.has(row.id)) appsById.set(row.id, row);
  }
  for (const contact of state.contacts) {
    const appId = legacyAppByContact.get(contact.id);
    const app = appId ? appsById.get(appId) : null;
    if (!app) continue;
    contact.company_id = app.company_id;
    state.contactApplications.push({ contact_id: contact.id, application_id: app.id });
  }
}

module.exports = { migrateState };
