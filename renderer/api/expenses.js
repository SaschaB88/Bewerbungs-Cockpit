// Bewerbungskosten.

import { bridge } from './bridge.js'

export const expensesApi = bridge(['listExpenses', 'createExpense', 'updateExpense', 'deleteExpense', 'exportExpenses'])
