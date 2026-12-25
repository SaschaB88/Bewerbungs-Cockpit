"use strict";

// Bewerbungskosten, Liste als PDF und Erinnerung an den Reisekosten-Antrag (N2)

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  openDatabase,
  createApplication,
  updateApplication,
  deleteApplication,
  restoreApplication,
  createActivity,
  updateActivity,
  listActivities,
  updateSettings,
  exportState,
  stateFromObject,
  listExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
} = require("../src/domain");
const { parseAmount, formatAmount, amountInput, sumExpenses } = require("../src/expenses.mjs");
const { buildExpenseReport, renderExpensesHtml, expensesFileName } = require("../src/expenseExport");
const { currentReminders } = require("../src/currentReminders");
const { dueForNotification, notificationContent, groupReminders } = require("../src/reminders");

const memory = () => openDatabase({ memory: true });
const photo = { date: "2026-12-01", kind: "photo", amount_cents: 2490 };

test("Beträge: deutsche Schreibweise in Cent und zurück", () => {
  const cases = { "12,50": 1250, 12.5: 1250, 12: 1200, "1.234,50 €": 123450, 1.234: 123400, "0,01": 1, "19,99": 1999, "99.999,99": 9999999 };
  for (const [text, cents] of Object.entries(cases)) assert.strictEqual(parseAmount(text), cents, text);
  for (const bad of ["", "0", "-5", "abc", "1,234", "12,5,0", "1.23,00", "100000", null]) assert.strictEqual(parseAmount(bad), null, String(bad));
  assert.strictEqual(formatAmount(123450), "1.234,50 €");
  assert.strictEqual(parseAmount(amountInput(123450)), 123450);
});

test("Kosten anlegen, ändern und löschen", () => {
  const db = memory();
  const app = createApplication(db, { company: "Alpha", role: "Koch" });
  const { id } = createExpense(db, photo);
  createExpense(db, { date: "2026-12-10", kind: "travel", amount_cents: 1200, description: " Bahn ", application_id: app.id, claim_status: "requested" });
  const [travel, first] = listExpenses(db);
  assert.deepStrictEqual([travel.application_label, travel.description, travel.claim_status], ["Alpha (Koch)", "Bahn", "requested"]);
  assert.deepStrictEqual([first.id, first.application_label, first.claim_status, first.application_deleted], [id, null, "open", false]);
  assert.deepStrictEqual(sumExpenses(listExpenses(db)), { total: 3690, byStatus: { open: 2490, requested: 1200, reimbursed: 0, rejected: 0 } });

  assert.deepStrictEqual(updateExpense(db, id, { claim_status: "reimbursed" }), { changes: 1 });
  assert.deepStrictEqual(updateExpense(db, id, { claim_status: "reimbursed" }), { changes: 0 });
  assert.deepStrictEqual(deleteExpense(db, id), { changes: 1 });
  assert.deepStrictEqual(deleteExpense(db, id), { changes: 0 });
  assert.throws(() => updateExpense(db, id, {}), /Expense not found/);
});

test("ungültige Eingaben werden abgelehnt und auf Deutsch gemeldet", async () => {
  const { userMessage } = await import("../src/userMessage.mjs");
  const db = memory();
  const message = patch => {
    try {
      createExpense(db, { ...photo, ...patch });
    } catch (err) {
      return userMessage(err);
    }
    return null;
  };
  assert.strictEqual(message({ date: "" }), "„Datum“ ist erforderlich.");
  assert.strictEqual(message({ date: "2026-02-30" }), "„Datum“: Bitte ein gültiges Datum angeben.");
  assert.strictEqual(message({ kind: "auto" }), "„Art“: ungültiger Wert.");
  for (const amount_cents of [0, -1, 1.5, "12", 10000000]) assert.strictEqual(message({ amount_cents }), "„Betrag“: ungültiger Wert.");
  assert.strictEqual(message({ claim_status: "x" }), "„Erstattung“: ungültiger Wert.");
  assert.strictEqual(message({ application_id: 99 }), "Die Bewerbung wurde nicht gefunden.");
  assert.strictEqual(listExpenses(db).length, 0);
});

test("Kosten einer gelöschten Bewerbung bleiben mit Bezeichnung erhalten", () => {
  const db = memory();
  const { id: appId } = createApplication(db, { company: "Alpha", role: "Koch" });
  const { id } = createExpense(db, { ...photo, application_id: appId });
  deleteApplication(db, appId);
  const row = () => {
    const { application_label, application_deleted, application_id } = listExpenses(db)[0];
    return [application_label, application_deleted, application_id];
  };
  assert.deepStrictEqual(row(), ["Alpha (Koch)", true, appId]);
  updateExpense(db, id, { amount_cents: 100, application_id: appId });
  assert.deepStrictEqual(row(), ["Alpha (Koch)", true, appId]);
  restoreApplication(db, appId);
  assert.deepStrictEqual(row(), ["Alpha (Koch)", false, appId]);
  deleteApplication(db, appId);
  updateExpense(db, id, { application_id: null });
  assert.deepStrictEqual(row(), [null, false, null]);
});

test("Schema 15: Neustart, Sicherung, Altdaten und unlesbare Einträge", t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "expenses-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "apptracker.json");
  const db = openDatabase({ path: file });
  createExpense(db, photo);
  const reopened = openDatabase({ path: file });
  assert.deepStrictEqual(listExpenses(reopened), listExpenses(db));
  assert.strictEqual(createExpense(reopened, photo).id, 2);

  const data = exportState(reopened);
  assert.strictEqual(stateFromObject(data).expenses.length, 2);
  data.meta.nextExpenseId = 1;
  data.expenses.push({ id: 9, date: "kaputt", amount_cents: 5 }, { id: 7, date: "2026-12-01", amount_cents: 5, kind: "neu", claim_status: "neu" });
  const report = { droppedRows: 0 };
  const state = stateFromObject(data, report);
  assert.strictEqual(report.droppedRows, 1);
  assert.deepStrictEqual([state.expenses[2].kind, state.expenses[2].claim_status, state.meta.nextExpenseId], ["other", "open", 8]);

  delete data.expenses;
  data.meta.schemaVersion = 14;
  assert.deepStrictEqual(stateFromObject(data).expenses, []);
});

test("PDF-Liste: Auswahl, Reihenfolge, Summe und maskierte Inhalte", () => {
  const db = memory();
  createExpense(db, { ...photo, description: "<b>Fotos</b>" });
  createExpense(db, { date: "2026-11-05", kind: "postage", amount_cents: 180, claim_status: "requested" });
  const build = filter => buildExpenseReport(listExpenses(db), filter, { applicant_name: "Erika" }, new Date(2026, 11, 25));
  const all = build({ from: "", to: "", status: "" });
  assert.deepStrictEqual(
    all.rows.map(r => [r.number, r.date, r.kind, r.amount]),
    [
      [1, "05.11.2026", "Porto", "1,80 €"],
      [2, "01.12.2026", "Bewerbungsfotos", "24,90 €"],
    ],
  );
  assert.deepStrictEqual([all.total, all.periodLabel, all.createdAt], ["26,70 €", "05.11.2026 bis 01.12.2026", "25.12.2026"]);
  assert.strictEqual(build({ from: "2026-12-01", to: "2026-12-31" }).rows.length, 1);
  assert.strictEqual(build({ status: "rejected" }).rows.length, 0);
  assert.throws(() => build({ from: "2026-12-02", to: "2026-12-01" }), /Beginn des Zeitraums/);
  assert.throws(() => build({ from: "gestern" }), /gültiges Datum/);
  assert.throws(() => build({ status: "x" }), /claim_status/);

  const html = renderExpensesHtml(all);
  assert.ok(html.includes("&lt;b&gt;Fotos&lt;/b&gt;") && !html.includes("<b>"));
  assert.match(html, /<h1>Aufstellung der Bewerbungskosten<\/h1>.*Erika.*Summe<\/td><td class="c-sum">26,70 €/s);
  assert.match(renderExpensesHtml(build({ status: "requested" })), /Nur Einträge mit Stand „Beantragt“ · Anzahl Einträge: 1/);
  assert.strictEqual(expensesFileName(new Date(2026, 11, 25)), "Bewerbungskosten_2026-12-25.pdf");
});

function withInterview(fields = {}) {
  const db = memory();
  const { id: appId } = createApplication(db, { company: "Alpha", status: "applied", applied_at: "2026-12-20" });
  const { id } = createActivity(db, { applicationId: appId, type: "interview", date: new Date(2027, 0, 20, 10, 0).toISOString(), ...fields });
  const requests = (now = new Date(2026, 11, 25, 9, 0)) => currentReminders(db, now).filter(i => i.kind === "cost_request");
  return { db, appId, id, requests };
}

test("Reisekosten: Erinnerung ab Eintrag des Termins bis zum Termin", () => {
  const { requests } = withInterview();
  const [item] = requests();
  assert.deepStrictEqual([item.bucket, item.day, item.when, item.title], ["request", "2027-01-20", "in 26 Tagen", "Vorstellungsgespräch"]);
  assert.strictEqual(groupReminders([item]).counts.request, 1);
  assert.strictEqual(requests(new Date(2027, 0, 20, 9, 59)).length, 1);
  assert.strictEqual(requests(new Date(2027, 0, 20, 10, 0)).length, 0);
  assert.strictEqual(dueForNotification([item]).length, 1);
  assert.strictEqual(notificationContent([item]).body, "Reisekosten beantragen: Alpha (Vorstellungsgespräch am 20.01.2027)");
  assert.match(notificationContent([item, item]).body, /^2 Anträge auf Reisekosten offen\./);
});

test("Reisekosten: Vermerk, Einstellung, Videocall und abgeschlossene Bewerbung beenden die Erinnerung", () => {
  const { db, appId, id, requests } = withInterview();
  for (const cost_request of ["requested", "not_needed"]) {
    updateActivity(db, id, { cost_request });
    assert.strictEqual(requests().length, 0);
  }
  assert.throws(() => updateActivity(db, id, { cost_request: "x" }), /cost_request/);
  updateActivity(db, id, { notes: "neu" });
  assert.strictEqual(listActivities(db)[0].cost_request, "not_needed");
  updateActivity(db, id, { cost_request: null });
  assert.strictEqual(requests().length, 1);
  updateSettings(db, { cost_reminders_enabled: false });
  assert.strictEqual(requests().length, 0);
  updateSettings(db, { cost_reminders_enabled: true });
  updateApplication(db, appId, { status: "withdrawn" });
  assert.strictEqual(requests().length, 0);

  assert.strictEqual(withInterview({ location: "https://meet.example.com/x" }).requests().length, 0);
  assert.strictEqual(withInterview({ location: "Hauptstraße 1, Köln" }).requests().length, 1);
  assert.strictEqual(withInterview({ type: "phone_interview" }).requests().length, 0);
  assert.strictEqual(withInterview({ date: null }).requests().length, 0);
});
