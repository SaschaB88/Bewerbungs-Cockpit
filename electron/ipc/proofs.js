"use strict";

// IPC: Nachweise: Vorschau, Historie und Export als PDF oder CSV.

const fs = require("node:fs");
const { listApplications, listProofSubmissions, recordProofSubmission, getSettings } = require("../../src/domain");
const { proofMonthStatus, compareWithLastSubmission } = require("../../src/proofHistory");
const { buildProofReport, renderProofCsv, renderProofHtml, proofFileName } = require("../../src/proofExport");
const { renderPdf } = require("../pdf");
const { chooseSavePath } = require("./dialogs");
const { CHANNELS } = require("../channels");

const FILTERS = {
  pdf: [{ name: "PDF-Dokument", extensions: ["pdf"] }],
  csv: [{ name: "CSV (Excel)", extensions: ["csv"] }],
};

// Vorschau für die Nachweis-Seite: dieselben Zeilen wie im Export.
function preview(db, period) {
  const report = buildProofReport(listApplications(db), period, getSettings(db));
  // Gab es für genau diesen Zeitraum schon einen Nachweis? Dann zeigt die
  // Seite, was sich seither geändert hat.
  const previous = compareWithLastSubmission(
    listProofSubmissions(db),
    report.period,
    report.applications.map(a => a.id),
  );
  return { ...report, previous };
}

// Export festhalten (F3). Scheitert das Speichern der Historie, ist die Datei
// trotzdem geschrieben: der Export gilt als gelungen, die Seite weist auf die
// fehlende Historie hin.
function record(db, report, format) {
  try {
    recordProofSubmission(db, { period: report.period, format, applications: report.applications });
    return true;
  } catch (err) {
    console.error("Nachweis-Historie konnte nicht gespeichert werden:", err);
    return false;
  }
}

async function exportProof(db, payload, event) {
  const format = payload && payload.format;
  if (format !== "pdf" && format !== "csv") throw new Error("Unbekanntes Exportformat");
  const report = buildProofReport(listApplications(db), payload, getSettings(db));
  if (!report.rows.length) return { ok: false, reason: "empty" };
  const filePath = await chooseSavePath(event, proofFileName(report.period, format), {
    title: "Nachweis speichern",
    filters: FILTERS[format],
  });
  if (!filePath) return { ok: false, reason: "canceled" };
  if (format === "csv") fs.writeFileSync(filePath, renderProofCsv(report), "utf8");
  else fs.writeFileSync(filePath, await renderPdf(renderProofHtml(report)));
  return { ok: true, path: filePath, count: report.rows.length, recorded: record(db, report, format) };
}

function registerProofHandlers(handle, { getDb }) {
  handle.db(CHANNELS.getProofPreview, period => preview(getDb(), period));
  // Bisherige Nachweise (F3) und Monate, für die noch einer fehlt.
  handle.db(CHANNELS.listProofSubmissions, () => listProofSubmissions(getDb()).map(({ application_ids, entries, ...rest }) => rest));
  handle.db(CHANNELS.getProofStatus, () => proofMonthStatus(listApplications(getDb()), listProofSubmissions(getDb())));
  handle.db(CHANNELS.exportProof, (payload, event) => exportProof(getDb(), payload, event));
}

module.exports = { registerProofHandlers };
