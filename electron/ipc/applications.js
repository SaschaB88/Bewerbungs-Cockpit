"use strict";

// IPC: Bewerbungen, Statushistorie und Tags.

const {
  getStats,
  createApplication,
  listApplications,
  listActivities,
  getSettings,
  getApplicationDeleteImpact,
  updateApplication,
  bulkUpdateApplications,
  updateStatusHistoryEntry,
  listTags,
  getStatusOptions,
  getApplicationFieldOptions,
  getApplicationFull,
} = require("../../src/domain");
const { removeApplication, withFileStatus } = require("../../src/documentService");
const { describeApplicationDeleteImpact } = require("../../src/deleteImpact");
const { annotateNoResponseSuggestions } = require("../../src/statusWorkflow");
const { splitId, logFileError } = require("./handle");

function registerApplicationHandlers(handle, { getDb, getDocumentsDir }) {
  handle.db("get-stats", () => getStats(getDb()));
  handle.db("create-application", payload => createApplication(getDb(), payload || {}));
  handle.any("get-status-options", () => getStatusOptions());
  handle.any("get-application-field-options", () => getApplicationFieldOptions());

  handle.db("list-applications", () => {
    const db = getDb();
    // Hinweis "Keine Rückmeldung?" für Bewerbungen, die seit Wochen auf
    // eine Antwort warten.
    return annotateNoResponseSuggestions(listApplications(db), listActivities(db), new Date(), getSettings(db).no_response_days);
  });

  handle.db("update-application", payload => {
    const { id, patch } = splitId(payload);
    return updateApplication(getDb(), id, patch);
  });

  // Sammelaktionen der Liste (F9): { ids, change } in einer Transaktion.
  handle.db("bulk-update-applications", payload => {
    if (!payload) throw new Error("Missing payload");
    return bulkUpdateApplications(getDb(), payload.ids, payload.change);
  });

  // Datum eines Statushistorie-Eintrags korrigieren (F2).
  handle.db("update-status-history-entry", payload => {
    const { id } = splitId(payload);
    return updateStatusHistoryEntry(getDb(), id, payload.index, payload.at);
  });

  // Verwendete Tags mit Anzahl (Review Punkt 11) für Filter und Vorschläge.
  handle.db("list-tags", () => listTags(getDb()));

  handle.db("get-application-full", id => {
    const res = getApplicationFull(getDb(), id);
    if (res) res.documents = withFileStatus(getDb(), getDocumentsDir(), res.documents);
    return res;
  });

  handle.db("get-application-delete-impact", id => {
    const impact = getApplicationDeleteImpact(getDb(), id);
    if (!impact) return null;
    return { ...impact, message: describeApplicationDeleteImpact(impact) };
  });

  // Verschiebt die Bewerbung in den Papierkorb (F8); die Dokumente bleiben
  // bis zum endgültigen Löschen erhalten.
  handle.db("delete-application", id => logFileError("Dokumentordner konnte nicht gelöscht werden:", removeApplication(getDb(), getDocumentsDir(), id)));
}

module.exports = { registerApplicationHandlers };
