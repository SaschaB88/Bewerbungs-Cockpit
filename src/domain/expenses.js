"use strict";

// Bewerbungskosten (N2).

const { nextId } = require("../storage/integrity");
const { persist, ensureJsonDb } = require("../storage/database");
const { requireId } = require("../shared/input");
const { indexById } = require("./common");
const { parseNewExpense, parseExpensePatch } = require("./input/expenses");

const applicationLabel = app => (app.role ? `${app.company} (${app.role})` : app.company);

// Neueste zuerst. application_label nennt die Bewerbung, auch eine gelöschte.
function listExpenses(db) {
  ensureJsonDb(db);
  const applications = indexById(db.state.applications);
  return db.state.expenses
    .slice()
    .sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1))
    .map(({ deleted_application, ...row }) => {
      const app = applications.get(row.application_id);
      return {
        ...row,
        application_label: app ? applicationLabel(app) : deleted_application,
        application_deleted: Boolean(row.application_id && !app),
      };
    });
}

function createExpense(db, input = {}) {
  ensureJsonDb(db);
  const fields = parseNewExpense(db.state, input);
  const id = nextId(db.state, "Expense");
  db.state.expenses.push({ id, ...fields, deleted_application: null, created_at: new Date().toISOString() });
  persist(db);
  return { id, changes: 1 };
}

function updateExpense(db, id, patch = {}) {
  ensureJsonDb(db);
  const expenseId = requireId(id);
  const expense = db.state.expenses.find(row => row.id === expenseId);
  if (!expense) throw new Error("Expense not found");
  const next = parseExpensePatch(db.state, expense, patch);
  if (Object.entries(next).every(([name, value]) => expense[name] === value)) return { changes: 0 };
  Object.assign(expense, next);
  persist(db);
  return { changes: 1 };
}

function deleteExpense(db, id) {
  ensureJsonDb(db);
  const expenseId = requireId(id);
  const rest = db.state.expenses.filter(row => row.id !== expenseId);
  if (rest.length === db.state.expenses.length) return { changes: 0 };
  db.state.expenses = rest;
  persist(db);
  return { changes: 1 };
}

// Beim Löschen einer Bewerbung: Das Geld ist ausgegeben, die Kosten bleiben und
// behalten die Bezeichnung der Bewerbung. Nach dem Wiederherstellen gilt wieder
// der Verweis.
function keepExpensesOf(state, app) {
  for (const row of state.expenses) {
    if (row.application_id === app.id) row.deleted_application = applicationLabel(app);
  }
}

module.exports = { listExpenses, createExpense, updateExpense, deleteExpense, keepExpensesOf };
