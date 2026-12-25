"use strict";

// Alle IPC-Kanalnamen an einer Stelle. Der Preload läuft in der Sandbox und darf
// keine eigenen Dateien laden; er bekommt die Liste deshalb beim Anlegen des
// Fensters als Startargument (channelsArgument).

// Oberfläche ruft den Main-Prozess auf.
const REQUESTS = {
  getStats: "get-stats",
  getStatusOptions: "get-status-options",
  getActivityTypeOptions: "get-activity-type-options",
  getApplicationFieldOptions: "get-application-field-options",
  createApplication: "create-application",
  listApplications: "list-applications",
  listTags: "list-tags",
  listContacts: "list-contacts",
  createContact: "create-contact",
  updateContact: "update-contact",
  deleteContact: "delete-contact",
  linkContact: "link-contact",
  unlinkContact: "unlink-contact",
  listCompanies: "list-companies",
  createCompany: "create-company",
  updateCompany: "update-company",
  deleteCompany: "delete-company",
  listActivities: "list-activities",
  createActivity: "create-activity",
  updateActivity: "update-activity",
  deleteActivity: "delete-activity",
  getApplicationDeleteImpact: "get-application-delete-impact",
  deleteApplication: "delete-application",
  listTrash: "list-trash",
  restoreApplication: "restore-application",
  deleteTrashEntry: "delete-trash-entry",
  emptyTrash: "empty-trash",
  updateApplication: "update-application",
  bulkUpdateApplications: "bulk-update-applications",
  updateStatusHistoryEntry: "update-status-history-entry",
  getApplicationFull: "get-application-full",
  getDocumentKinds: "get-document-kinds",
  attachDocuments: "attach-documents",
  attachDroppedDocuments: "attach-dropped-documents",
  openDocument: "open-document",
  showDocumentInFolder: "show-document-in-folder",
  updateDocument: "update-document",
  deleteDocument: "delete-document",
  getSettings: "get-settings",
  updateSettings: "update-settings",
  getDashboardStats: "get-dashboard-stats",
  getMonthlyGoal: "get-monthly-goal",
  getProofPreview: "get-proof-preview",
  exportProof: "export-proof",
  listProofSubmissions: "list-proof-submissions",
  getProofStatus: "get-proof-status",
  listExpenses: "list-expenses",
  createExpense: "create-expense",
  updateExpense: "update-expense",
  deleteExpense: "delete-expense",
  exportExpenses: "export-expenses",
  getReminders: "get-reminders",
  actOnReminder: "act-on-reminder",
  exportActivityIcs: "export-activity-ics",
  exportBackup: "export-backup",
  chooseRestoreFile: "choose-restore-file",
  restoreBackup: "restore-backup",
  chooseImportCsv: "choose-import-csv",
  importCsv: "import-csv",
  getAutoBackup: "get-auto-backup",
  updateAutoBackup: "update-auto-backup",
  chooseAutoBackupFolder: "choose-auto-backup-folder",
  runAutoBackup: "run-auto-backup",
  getDeviceSettings: "get-device-settings",
  updateDeviceSettings: "update-device-settings",
  getUpdateState: "get-update-state",
  checkForUpdates: "check-for-updates",
  installUpdate: "install-update",
  isWindowVisible: "is-window-visible",
  cancelPendingImport: "cancel-pending-import",
  copyText: "copy-text",
};

// Main-Prozess meldet der Oberfläche etwas.
const EVENTS = {
  updateState: "update-state",
  windowShown: "window-shown",
  menuAction: "menu-action",
};

const CHANNELS = Object.freeze({ ...REQUESTS, ...EVENTS });

const ARGUMENT_PREFIX = "--ipc-channels=";
const channelsArgument = () => ARGUMENT_PREFIX + encodeURIComponent(JSON.stringify(CHANNELS));

module.exports = { CHANNELS, REQUESTS, EVENTS, ARGUMENT_PREFIX, channelsArgument };
