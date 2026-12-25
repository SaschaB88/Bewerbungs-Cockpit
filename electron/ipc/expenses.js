"use strict";

// IPC: Bewerbungskosten und ihre Liste als PDF (N2).

const fs = require("node:fs");
const { listExpenses, createExpense, updateExpense, deleteExpense, getSettings } = require("../../src/domain");
const { buildExpenseReport, renderExpensesHtml, expensesFileName } = require("../../src/expenseExport");
const { renderPdf } = require("../pdf");
const { chooseSavePath } = require("./dialogs");
const { splitId } = require("./handle");
const { CHANNELS } = require("../channels");

async function exportExpenses(db, filter, event) {
  const report = buildExpenseReport(listExpenses(db), filter, getSettings(db));
  if (!report.rows.length) return { ok: false, reason: "empty" };
  const filePath = await chooseSavePath(event, expensesFileName(), {
    title: "Bewerbungskosten speichern",
    filters: [{ name: "PDF-Dokument", extensions: ["pdf"] }],
  });
  if (!filePath) return { ok: false, reason: "canceled" };
  fs.writeFileSync(filePath, await renderPdf(renderExpensesHtml(report)));
  return { ok: true, path: filePath, count: report.rows.length };
}

function registerExpenseHandlers(handle, { getDb }) {
  handle.db(CHANNELS.listExpenses, () => listExpenses(getDb()));
  handle.db(CHANNELS.createExpense, payload => createExpense(getDb(), payload || {}));
  handle.db(CHANNELS.updateExpense, payload => {
    const { id, patch } = splitId(payload);
    return updateExpense(getDb(), id, patch);
  });
  handle.db(CHANNELS.deleteExpense, id => deleteExpense(getDb(), id));
  handle.db(CHANNELS.exportExpenses, (filter, event) => exportExpenses(getDb(), filter, event));
}

module.exports = { registerExpenseHandlers };
