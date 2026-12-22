// Aktivitäten und Kalenderdatei.

import { bridge } from './bridge.js'

export const activitiesApi = bridge(['listActivities', 'createActivity', 'updateActivity', 'deleteActivity', 'getActivityTypeOptions', 'exportActivityIcs'])
