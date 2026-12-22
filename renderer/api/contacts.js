// Kontakte, Verknüpfungen und Firmen.

import { bridge } from './bridge.js'

export const contactsApi = bridge([
  'listContacts',
  'createContact',
  'updateContact',
  'deleteContact',
  'linkContact',
  'unlinkContact',
  'listCompanies',
  'createCompany',
  'updateCompany',
  'deleteCompany',
])
