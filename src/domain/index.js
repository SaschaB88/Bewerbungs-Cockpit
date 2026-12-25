"use strict";

// Öffentliche Schnittstelle der Fachlogik: Die Module je Fachbereich liegen
// daneben. Schreibende Funktionen werden hier zu Einheiten "alles oder nichts"
// (atomic aus src/storage/database.js).

const { getApplicationFieldOptions } = require("../applicationFields");
const { getStatusOptions } = require("../statusWorkflow");
const { getActivityTypeOptions } = require("../activityTypes");
const { SETTINGS_FIELDS, MAX_MONTHLY_GOAL } = require("../storage/settings");
const { ACTIVITY_TEXT_FIELDS, DOCUMENT_KINDS } = require("../storage/rows");
const { SCHEMA_VERSION, stateFromObject } = require("../storage/schema");
const { BACKUP_COUNT, DAILY_BACKUP_COUNT, WEEKLY_BACKUP_COUNT } = require("../storage/backupRotation");
const { resolveDbPath, atomic, runInTransaction, exportState, replaceState, openDatabase } = require("../storage/database");
const { listTags } = require("./tags");
const { MAX_TAG_LENGTH, MAX_TAGS_PER_APPLICATION } = require("./input/tags");
const { listCompanies, createCompany, updateCompany, deleteCompany } = require("./companies");
const { listContacts, createContact, updateContact, deleteContact, linkContactToApplication, unlinkContactFromApplication } = require("./contacts");
const { listActivities, createActivity, updateActivity, deleteActivity } = require("./activities");
const { listDocuments, getDocument, addDocument, updateDocument, deleteDocument, getDocumentKinds } = require("./documents");
const { allowedStatuses, createApplication, listApplications, updateApplication, bulkUpdateApplications, updateStatusHistoryEntry } = require("./applications");
const { getApplicationFull, getApplicationDeleteImpact } = require("./applicationDetail");
const { TRASH_RETENTION_DAYS, deleteApplication, listTrash, restoreApplication, removeTrashEntry, emptyTrash, purgeExpiredTrash } = require("./trash");
const { getSettings, updateSettings } = require("./settings");
const { recordProofSubmission, listProofSubmissions } = require("./proofs");
const { listExpenses, createExpense, updateExpense, deleteExpense } = require("./expenses");
const { seedSampleData, getStats } = require("./overview");

module.exports = {
  allowedStatuses,
  getStatusOptions,
  getActivityTypeOptions,
  ACTIVITY_TEXT_FIELDS,
  SCHEMA_VERSION,
  getApplicationFieldOptions,
  BACKUP_COUNT,
  DAILY_BACKUP_COUNT,
  WEEKLY_BACKUP_COUNT,
  resolveDbPath,
  runInTransaction,
  stateFromObject,
  exportState,
  replaceState,
  openDatabase,
  seedSampleData,
  getStats,
  createApplication: atomic(createApplication),
  listApplications,
  recordProofSubmission: atomic(recordProofSubmission),
  listProofSubmissions,
  deleteApplication: atomic(deleteApplication),
  TRASH_RETENTION_DAYS,
  listTrash,
  restoreApplication: atomic(restoreApplication),
  removeTrashEntry: atomic(removeTrashEntry),
  emptyTrash: atomic(emptyTrash),
  purgeExpiredTrash: atomic(purgeExpiredTrash),
  getApplicationDeleteImpact,
  updateApplication: atomic(updateApplication),
  bulkUpdateApplications: atomic(bulkUpdateApplications),
  updateStatusHistoryEntry: atomic(updateStatusHistoryEntry),
  listContacts,
  createContact: atomic(createContact),
  updateContact: atomic(updateContact),
  deleteContact: atomic(deleteContact),
  linkContactToApplication: atomic(linkContactToApplication),
  unlinkContactFromApplication: atomic(unlinkContactFromApplication),
  listCompanies,
  createCompany: atomic(createCompany),
  updateCompany: atomic(updateCompany),
  deleteCompany: atomic(deleteCompany),
  listActivities,
  createActivity: atomic(createActivity),
  updateActivity: atomic(updateActivity),
  deleteActivity: atomic(deleteActivity),
  listExpenses,
  createExpense: atomic(createExpense),
  updateExpense: atomic(updateExpense),
  deleteExpense: atomic(deleteExpense),
  getApplicationFull,
  listTags,
  MAX_TAG_LENGTH,
  MAX_TAGS_PER_APPLICATION,
  SETTINGS_FIELDS,
  MAX_MONTHLY_GOAL,
  getSettings,
  updateSettings: atomic(updateSettings),
  DOCUMENT_KINDS,
  getDocumentKinds,
  listDocuments,
  getDocument,
  addDocument,
  updateDocument: atomic(updateDocument),
  deleteDocument: atomic(deleteDocument),
};
