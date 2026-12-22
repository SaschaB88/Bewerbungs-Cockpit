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

function registerContactHandlers(handle, { getDb }) {
  handle.db("list-contacts", () => listContacts(getDb()));
  handle.db("create-contact", payload => createContact(getDb(), payload || {}));
  handle.db("update-contact", payload => {
    const { id, patch } = splitId(payload);
    return updateContact(getDb(), id, patch);
  });
  handle.db("delete-contact", id => deleteContact(getDb(), id));

  handle.db("link-contact", payload => linkContactToApplication(getDb(), payload && payload.contactId, payload && payload.applicationId));
  handle.db("unlink-contact", payload => unlinkContactFromApplication(getDb(), payload && payload.contactId, payload && payload.applicationId));

  handle.db("list-companies", () => listCompanies(getDb()));
  handle.db("create-company", payload => createCompany(getDb(), payload || {}));
  handle.db("update-company", payload => {
    const { id, patch } = splitId(payload);
    return updateCompany(getDb(), id, patch);
  });
  handle.db("delete-company", id => deleteCompany(getDb(), id));
}

module.exports = { registerContactHandlers };
