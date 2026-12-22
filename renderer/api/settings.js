// Einstellungen in der Datenbankdatei.

import { bridge } from './bridge.js'

export const settingsApi = bridge(['getSettings', 'updateSettings'])
