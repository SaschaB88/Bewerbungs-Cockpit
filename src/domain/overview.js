"use strict";

// Kennzahlen zum Bestand und Beispieldaten.

const { localDayString } = require("../applicationFields");
const { runInTransaction, ensureJsonDb } = require("../storage/database");
const { createContact } = require("./contacts");
const { createActivity } = require("./activities");
const { createApplication } = require("./applications");

function seedSampleData(db) {
  ensureJsonDb(db);
  if (db.state.applications.length > 0) return;
  runInTransaction(db, () => seedSampleRows(db));
}

function seedSampleRows(db) {
  const app = createApplication(db, {
    company: "OpenAI",
    role: "Software Engineer",
    status: "applied",
    url: "https://openai.com/careers",
    notes: "Exciting opportunity",
    applied_at: localDayString(),
    channel: "online_portal",
    source: "LinkedIn",
  });
  createContact(db, {
    applicationId: app.id,
    name: "Alex Doe",
    email: "alex@example.com",
    title: "Recruiter",
  });
  createActivity(db, {
    applicationId: app.id,
    type: "phone_interview",
    date: new Date().toISOString(),
    notes: "Intro call",
  });
}

function getStats(db) {
  ensureJsonDb(db);
  return {
    applications: db.state.applications.length,
    contacts: db.state.contacts.length,
    activities: db.state.activities.length,
  };
}

module.exports = { seedSampleData, getStats };
