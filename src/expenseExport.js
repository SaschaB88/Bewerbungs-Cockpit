"use strict";

// Bewerbungskosten als Liste für das Amt (N2): HTML für printToPDF.
// Rein (kein Electron), damit testbar.

const { parseDay, localDayString } = require("./applicationFields");
const { EXPENSE_KINDS, CLAIM_STATUSES, filterExpenses, formatAmount, isOption, optionText, sumExpenses } = require("./expenses.mjs");
const { escapeHtml } = require("./htmlSafety");
const { formatDayDe, normalizeProfile, renderPrintPage, renderSignature } = require("./proofExport");

const EXPENSES_TITLE = "Aufstellung der Bewerbungskosten";

const EXPENSES_STYLE = `.c-kind{width:42mm}
.c-app{width:70mm}
.c-state{width:30mm}
.c-sum{width:28mm;text-align:right;white-space:nowrap}
.total td{font-weight:600}`;

function parseFilter(input) {
  const { from, to, status } = input || {};
  const days = { from: parseDay(from), to: parseDay(to) };
  if (days.from === undefined || days.to === undefined) throw new Error("Bitte ein gültiges Datum für den Zeitraum angeben.");
  if (days.from && days.to && days.from > days.to) throw new Error("Der Beginn des Zeitraums liegt nach dem Ende.");
  if (status && !isOption(CLAIM_STATUSES, status)) throw new Error("Invalid value for 'claim_status'");
  return { ...days, status: status || null };
}

// Chronologisch. Offene Grenzen des Zeitraums füllen der erste und letzte Eintrag.
function buildExpenseReport(expenses, input, settings, now = new Date()) {
  const filter = parseFilter(input);
  const selected = filterExpenses(expenses, filter).sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));
  const from = filter.from || selected[0]?.date;
  const to = filter.to || selected[selected.length - 1]?.date;
  return {
    title: EXPENSES_TITLE,
    periodLabel: from && to ? `${formatDayDe(from)} bis ${formatDayDe(to)}` : "",
    statusLabel: optionText(CLAIM_STATUSES, filter.status),
    createdAt: formatDayDe(localDayString(now)),
    profile: normalizeProfile(settings),
    rows: selected.map((e, index) => ({
      number: index + 1,
      date: formatDayDe(e.date),
      kind: optionText(EXPENSE_KINDS, e.kind),
      description: e.description || "",
      application: e.application_label || "",
      status: optionText(CLAIM_STATUSES, e.claim_status),
      amount: formatAmount(e.amount_cents),
    })),
    total: formatAmount(sumExpenses(selected).total),
  };
}

function renderRow(row) {
  const cells = [
    ["c-nr", row.number],
    ["c-date", row.date],
    ["c-kind", row.kind],
    ["", row.description],
    ["c-app", row.application],
    ["c-state", row.status],
    ["c-sum", row.amount],
  ];
  return `<tr>${cells.map(([cls, value]) => `<td class="${cls}">${escapeHtml(value)}</td>`).join("")}</tr>`;
}

function renderExpensesHtml(report) {
  const table =
    `<table><thead><tr><th class="c-nr">Nr.</th><th class="c-date">Datum</th><th class="c-kind">Art</th><th>Beschreibung</th>` +
    `<th class="c-app">Bewerbung</th><th class="c-state">Erstattung</th><th class="c-sum">Betrag</th></tr></thead>` +
    `<tbody>${report.rows.map(renderRow).join("")}` +
    `<tr class="total"><td colspan="6">Summe</td><td class="c-sum">${escapeHtml(report.total)}</td></tr></tbody></table>`;
  const only = report.statusLabel ? `Nur Einträge mit Stand „${report.statusLabel}“ · ` : "";
  return renderPrintPage(report, table + renderSignature(`${only}Anzahl Einträge: ${report.rows.length} · erstellt am ${report.createdAt}`), EXPENSES_STYLE);
}

function expensesFileName(now = new Date()) {
  return `Bewerbungskosten_${localDayString(now)}.pdf`;
}

module.exports = { EXPENSES_TITLE, buildExpenseReport, renderExpensesHtml, expensesFileName };
