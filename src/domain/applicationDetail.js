"use strict";

// Alles zu einer Bewerbung und die Folgen ihres Löschens.

const { submissionsByApplication } = require("../proofHistory");
const { ensureJsonDb } = require("../storage/database");
const { compareByName, indexById } = require("./common");
const { applicationSummary, contactLookup, contactView } = require("./contacts");
const { activityView } = require("./activities");
const { documentsForApplication } = require("./documents");
const { copyApplication } = require("./applications");

function getApplicationFull(db, id) {
  ensureJsonDb(db);
  const appId = Number(id);
  if (!Number.isFinite(appId) || appId <= 0) throw new Error("Invalid id");
  const application = db.state.applications.find(row => row.id === appId);
  if (!application) return null;
  const linkedIds = new Set(db.state.contactApplications.filter(row => row.application_id === appId).map(row => row.contact_id));
  const linked = db.state.contacts.filter(row => linkedIds.has(row.id)).sort((a, b) => a.id - b.id);
  // Kontakte der Firma, die noch nicht verknüpft sind (zum schnellen
  // Verknüpfen im Detailpanel).
  const unlinked = db.state.contacts
    .filter(row => !linkedIds.has(row.id) && row.company_id && row.company_id === application.company_id)
    .sort((a, b) => compareByName(a.name, b.name) || a.id - b.id);
  const lookup = contactLookup(db.state, [...linked, ...unlinked]);
  const contacts = linked.map(row => contactView(lookup, row));
  const companyContacts = unlinked.map(row => contactView(lookup, row));
  const activities = db.state.activities
    .filter(row => row.application_id === appId)
    .sort((a, b) => {
      if (a.date === b.date) return b.id - a.id;
      if (!a.date) return 1;
      if (!b.date) return -1;
      return new Date(b.date) - new Date(a.date);
    })
    .map(activityView);
  const tagsById = indexById(db.state.tags);
  const tags = db.state.applicationTags
    .filter(row => row.application_id === appId)
    .map(row => tagsById.get(row.tag_id))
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

module.exports = { getApplicationFull, getApplicationDeleteImpact };
