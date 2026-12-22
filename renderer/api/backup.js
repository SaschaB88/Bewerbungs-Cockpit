// Sicherung von Hand und automatisch.

import { bridge } from './bridge.js'

export const backupApi = bridge([
  'exportBackup',
  'chooseRestoreFile',
  'restoreBackup',
  'getAutoBackup',
  'updateAutoBackup',
  'chooseAutoBackupFolder',
  'runAutoBackup',
])
