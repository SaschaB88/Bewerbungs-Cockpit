// Dokumente pro Bewerbung.

import { bridge } from './bridge.js'

export const documentsApi = bridge([
  'getDocumentKinds',
  'attachDocuments',
  'attachDroppedDocuments',
  'openDocument',
  'showDocumentInFolder',
  'updateDocument',
  'deleteDocument',
])
