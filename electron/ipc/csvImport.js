"use strict";

// IPC: Bewerbungen aus CSV importieren (Vorschau, dann Bestätigung).

const fs = require("node:fs");
const path = require("node:path");
const { decodeCsvBuffer, buildImportPreview, importApplications, MAX_CSV_BYTES } = require("../../src/csvImport");
const { chooseFiles } = require("./dialogs");
const { CHANNELS } = require("../channels");

function previewRow(r) {
  return {
    line: r.line,
    company: r.input.company || "",
    role: r.input.role || "",
    applied_at: r.input.applied_at || null,
    status: r.input.status,
    errors: r.errors,
    warnings: r.warnings,
    duplicate: r.duplicate,
  };
}

async function chooseCsv(db, pending, event) {
  pending.clear("csv");
  const filePaths = await chooseFiles(event, {
    title: "Bewerbungen aus CSV importieren",
    properties: ["openFile"],
    filters: [{ name: "CSV (Excel)", extensions: ["csv", "txt"] }],
  });
  if (!filePaths) return { ok: false, reason: "canceled" };
  if (fs.statSync(filePaths[0]).size > MAX_CSV_BYTES) throw new Error("Die CSV-Datei ist zu groß.");
  const text = decodeCsvBuffer(fs.readFileSync(filePaths[0]));
  const preview = buildImportPreview(text, db);
  return {
    ok: true,
    token: pending.put("csv", text),
    fileName: path.basename(filePaths[0]),
    columns: preview.columns,
    counts: preview.counts,
    rows: preview.rows.map(previewRow),
  };
}

function registerCsvImportHandlers(handle, { getDb }, pending) {
  // Verwirft auch eine gewählte Sicherung.
  handle.any(CHANNELS.cancelPendingImport, () => {
    pending.clear("restore");
    pending.clear("csv");
    return { ok: true };
  });
  handle.db(CHANNELS.chooseImportCsv, (_payload, event) => chooseCsv(getDb(), pending, event));
  handle.db(CHANNELS.importCsv, token => {
    const text = pending.take("csv", token);
    // Neu prüfen: Seit der Vorschau kann sich die Datenbank geändert haben.
    const res = importApplications(getDb(), buildImportPreview(text, getDb()));
    return { ok: true, imported: res.imported };
  });
}

module.exports = { registerCsvImportHandlers };
