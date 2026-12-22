// Kennzahlen, Monatsziel und Erinnerungen.

import { bridge } from './bridge.js'

export const dashboardApi = bridge(['getDashboardStats', 'getMonthlyGoal', 'getReminders', 'actOnReminder'])
