// Dokumente pro Bewerbung.

import { bridge } from './bridge.js'

export const documentsApi = bridge(['getDocumentKinds', 'attachDocuments', 'openDocument', 'showDocumentInFolder', 'updateDocument', 'deleteDocument'])
