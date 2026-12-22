// Papierkorb.

import { bridge } from './bridge.js'

export const trashApi = bridge(['listTrash', 'restoreApplication', 'deleteTrashEntry', 'emptyTrash'])
