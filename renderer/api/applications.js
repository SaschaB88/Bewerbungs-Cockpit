// Bewerbungen, Statushistorie und Tags.

import { bridge } from './bridge.js'

export const applicationsApi = bridge([
  'getStats',
  'createApplication',
  'listApplications',
  'updateApplication',
  'bulkUpdateApplications',
  'updateStatusHistoryEntry',
  'listTags',
  'getStatusOptions',
  'getApplicationFieldOptions',
  'getApplicationFull',
  'getApplicationDeleteImpact',
  'deleteApplication',
])
