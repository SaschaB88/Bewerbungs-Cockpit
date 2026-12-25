"use strict";

// Eingabeprüfung: Bewerbungskosten. Liefert die geprüften Werte, ändert nichts.

const { parseDay } = require("../../applicationFields");
const { EXPENSE_KINDS, CLAIM_STATUSES, DEFAULT_CLAIM_STATUS, MAX_EXPENSE_TEXT_LENGTH, isOption, isValidAmount } = require("../../expenses.mjs");
const { hasOwn, parseOptionalText, requireId } = require("../../shared/input");

function requireOption(options, value, name) {
  if (!isOption(options, value)) throw new Error(`Invalid value for '${name}'. Allowed: ${options.map(o => o.value).join(", ")}`);
  return value;
}

const PARSERS = {
  date(value) {
    const day = parseDay(value);
    if (day === null) throw new Error("'date' is required");
    if (!day) throw new Error("Invalid date for 'date' (expected YYYY-MM-DD)");
    return day;
  },
  kind: value => requireOption(EXPENSE_KINDS, value, "kind"),
  amount_cents(value) {
    if (!isValidAmount(value)) throw new Error("Invalid value for 'amount_cents'");
    return value;
  },
  description: value => parseOptionalText(value, "description", MAX_EXPENSE_TEXT_LENGTH),
  claim_status: value => requireOption(CLAIM_STATUSES, value, "claim_status"),
};

// Kosten müssen zu keiner Bewerbung gehören (z. B. Bewerbungsfotos).
function parseApplicationId(state, value) {
  if (value === null || value === undefined || value === "") return null;
  const id = requireId(value);
  if (!state.applications.some(app => app.id === id)) throw new Error("Application not found");
  return id;
}

function parseNewExpense(state, input) {
  const values = { claim_status: DEFAULT_CLAIM_STATUS, ...input };
  const out = {};
  for (const [name, parse] of Object.entries(PARSERS)) out[name] = parse(values[name]);
  return { ...out, application_id: parseApplicationId(state, input.application_id) };
}

function parseExpensePatch(state, expense, patch) {
  const next = {};
  for (const [name, parse] of Object.entries(PARSERS)) {
    if (hasOwn(patch, name)) next[name] = parse(patch[name]);
  }
  // Die bisherige Bewerbung bleibt erlaubt, auch wenn sie inzwischen gelöscht ist.
  if (hasOwn(patch, "application_id") && patch.application_id !== expense.application_id) {
    next.application_id = parseApplicationId(state, patch.application_id);
    next.deleted_application = null;
  }
  return next;
}

module.exports = { parseNewExpense, parseExpensePatch };
