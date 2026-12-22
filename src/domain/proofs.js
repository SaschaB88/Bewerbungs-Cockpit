"use strict";

// Nachweis-Historie.

const { buildSubmission, summarizeSubmission } = require("../proofHistory");
const { persist, ensureJsonDb } = require("../storage/database");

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

module.exports = { recordProofSubmission, listProofSubmissions };
