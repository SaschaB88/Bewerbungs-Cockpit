"use strict";

// IPC: Kontakte, ihre Verknüpfung zu Bewerbungen (n:m) und Firmen.

const {
  listContacts,
  createContact,
  updateContact,
  deleteContact,
  linkContactToApplication,
  unlinkContactFromApplication,
  listCompanies,
  createCompany,
  updateCompany,
  deleteCompany,
} = require("../../src/domain");
const { splitId } = require("./handle");
const { CHANNELS } = require("../channels");

function registerContactHandlers(handle, { getDb }) {
  handle.db(CHANNELS.listContacts, () => listContacts(getDb()));
  handle.db(CHANNELS.createContact, payload => createContact(getDb(), payload || {}));
  handle.db(CHANNELS.updateContact, payload => {
    const { id, patch } = splitId(payload);
    return updateContact(getDb(), id, patch);
  });
  handle.db(CHANNELS.deleteContact, id => deleteContact(getDb(), id));

  handle.db(CHANNELS.linkContact, payload => linkContactToApplication(getDb(), payload && payload.contactId, payload && payload.applicationId));
  handle.db(CHANNELS.unlinkContact, payload => unlinkContactFromApplication(getDb(), payload && payload.contactId, payload && payload.applicationId));

  handle.db(CHANNELS.listCompanies, () => listCompanies(getDb()));
  handle.db(CHANNELS.createCompany, payload => createCompany(getDb(), payload || {}));
  handle.db(CHANNELS.updateCompany, payload => {
    const { id, patch } = splitId(payload);
    return updateCompany(getDb(), id, patch);
  });
  handle.db(CHANNELS.deleteCompany, id => deleteCompany(getDb(), id));
}

module.exports = { registerContactHandlers };
