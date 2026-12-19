"use strict";

const { contextBridge, ipcRenderer } = require("electron");

// Ladefehler (list*, getStats) werden bewusst durchgereicht: Der DataStore im
// Renderer zeigt sie an. Ein leeres Ergebnis sähe wie „keine Daten“ aus.
contextBridge.exposeInMainWorld("api", {
  getStats: async () => {
    return await ipcRenderer.invoke("get-stats");
  },
  // [{ value, label }]; null, wenn der Main-Prozess nicht antwortet (der
  // Renderer nutzt dann seine eingebaute Liste).
  getStatusOptions: async () => {
    try {
      return await ipcRenderer.invoke("get-status-options");
    } catch {
      return null;
    }
  },
  // [{ value, label }] der Aktivitätstypen; null wie bei getStatusOptions.
  getActivityTypeOptions: async () => {
    try {
      return await ipcRenderer.invoke("get-activity-type-options");
    } catch {
      return null;
    }
  },
  getApplicationFieldOptions: async () => {
    try {
      return await ipcRenderer.invoke("get-application-field-options");
    } catch {
      return null;
    }
  },
  createApplication: async (payload) => {
    return await ipcRenderer.invoke("create-application", payload);
  },
  listApplications: async () => {
    return await ipcRenderer.invoke("list-applications");
  },
  // [{ id, name, count }] (Review Punkt 11)
  listTags: async () => {
    return await ipcRenderer.invoke("list-tags");
  },
  listContacts: async () => {
    return await ipcRenderer.invoke("list-contacts");
  },
  createContact: async (payload) => {
    return await ipcRenderer.invoke("create-contact", payload);
  },
  updateContact: async (payload) => {
    return await ipcRenderer.invoke("update-contact", payload);
  },
  deleteContact: async (id) => {
    return await ipcRenderer.invoke("delete-contact", id);
  },
  // Kontakt mit Bewerbung verknüpfen bzw. Verknüpfung lösen (Review Punkt 13)
  linkContact: async (contactId, applicationId) => {
    return await ipcRenderer.invoke("link-contact", { contactId, applicationId });
  },
  unlinkContact: async (contactId, applicationId) => {
    return await ipcRenderer.invoke("unlink-contact", { contactId, applicationId });
  },
  // Firmen mit Anschrift (Review Punkt 13)
  listCompanies: async () => {
    return await ipcRenderer.invoke("list-companies");
  },
  createCompany: async (payload) => {
    return await ipcRenderer.invoke("create-company", payload);
  },
  updateCompany: async (payload) => {
    return await ipcRenderer.invoke("update-company", payload);
  },
  deleteCompany: async (id) => {
    return await ipcRenderer.invoke("delete-company", id);
  },
  listActivities: async () => {
    return await ipcRenderer.invoke("list-activities");
  },
  createActivity: async (payload) => {
    return await ipcRenderer.invoke("create-activity", payload);
  },
  updateActivity: async (payload) => {
    return await ipcRenderer.invoke("update-activity", payload);
  },
  deleteActivity: async (id) => {
    return await ipcRenderer.invoke("delete-activity", id);
  },
  getApplicationDeleteImpact: async (id) => {
    return await ipcRenderer.invoke("get-application-delete-impact", id);
  },
  deleteApplication: async (id) => {
    return await ipcRenderer.invoke("delete-application", id);
  },
  // Papierkorb (F8)
  listTrash: async () => {
    return await ipcRenderer.invoke("list-trash");
  },
  restoreApplication: async (id) => {
    return await ipcRenderer.invoke("restore-application", id);
  },
  deleteTrashEntry: async (id) => {
    return await ipcRenderer.invoke("delete-trash-entry", id);
  },
  emptyTrash: async () => {
    return await ipcRenderer.invoke("empty-trash");
  },
  updateApplication: async (payload) => {
    return await ipcRenderer.invoke("update-application", payload);
  },
  // Sammelaktion für mehrere Bewerbungen (F9): { ids, change }.
  bulkUpdateApplications: async (payload) => {
    return await ipcRenderer.invoke("bulk-update-applications", payload);
  },
  // Datum eines Statushistorie-Eintrags korrigieren: { id, index, at }.
  updateStatusHistoryEntry: async (payload) => {
    return await ipcRenderer.invoke("update-status-history-entry", payload);
  },
  getApplicationFull: async (id) => {
    return await ipcRenderer.invoke("get-application-full", id);
  },
  // Dokumente pro Bewerbung (Review Punkt 14): nur IDs, keine Pfade.
  getDocumentKinds: async () => {
    try {
      return await ipcRenderer.invoke("get-document-kinds");
    } catch {
      return null;
    }
  },
  attachDocuments: async (applicationId, kind) => {
    return await ipcRenderer.invoke("attach-documents", { applicationId, kind });
  },
  openDocument: async (id) => {
    return await ipcRenderer.invoke("open-document", id);
  },
  showDocumentInFolder: async (id) => {
    return await ipcRenderer.invoke("show-document-in-folder", id);
  },
  updateDocument: async (payload) => {
    return await ipcRenderer.invoke("update-document", payload);
  },
  deleteDocument: async (id) => {
    return await ipcRenderer.invoke("delete-document", id);
  },
  getSettings: async () => {
    return await ipcRenderer.invoke("get-settings");
  },
  updateSettings: async (patch) => {
    return await ipcRenderer.invoke("update-settings", patch);
  },
  // Dashboard-Kennzahlen (Review Punkt 10), siehe src/dashboardStats.js
  getDashboardStats: async () => {
    return await ipcRenderer.invoke("get-dashboard-stats");
  },
  getMonthlyGoal: async () => {
    return await ipcRenderer.invoke("get-monthly-goal");
  },
  getProofPreview: async (period) => {
    return await ipcRenderer.invoke("get-proof-preview", period);
  },
  exportProof: async (payload) => {
    return await ipcRenderer.invoke("export-proof", payload);
  },
  // Nachweis-Historie (Review 2, F3)
  listProofSubmissions: async () => {
    return await ipcRenderer.invoke("list-proof-submissions");
  },
  getProofStatus: async () => {
    return await ipcRenderer.invoke("get-proof-status");
  },
  // Als Nächstes (Review Punkt 9): { groups, counts, total }
  getReminders: async () => {
    return await ipcRenderer.invoke("get-reminders");
  },
  // Erinnerung abhaken ("done") oder verschieben ("snooze3", "snooze7")
  actOnReminder: async (payload) => {
    return await ipcRenderer.invoke("act-on-reminder", payload);
  },
  exportActivityIcs: async (activityId) => {
    return await ipcRenderer.invoke("export-activity-ics", activityId);
  },
  // Datensicherung und CSV-Import: Auswahl per Dialog im Main-Prozess,
  // Bestätigung nur über das zurückgegebene Token.
  exportBackup: async () => {
    return await ipcRenderer.invoke("export-backup");
  },
  chooseRestoreFile: async () => {
    return await ipcRenderer.invoke("choose-restore-file");
  },
  restoreBackup: async (token) => {
    return await ipcRenderer.invoke("restore-backup", token);
  },
  chooseImportCsv: async () => {
    return await ipcRenderer.invoke("choose-import-csv");
  },
  importCsv: async (token) => {
    return await ipcRenderer.invoke("import-csv", token);
  },
  // Automatische Sicherung in einen eigenen Ordner (Review 2, F4)
  getAutoBackup: async () => {
    return await ipcRenderer.invoke("get-auto-backup");
  },
  updateAutoBackup: async (patch) => {
    return await ipcRenderer.invoke("update-auto-backup", patch);
  },
  chooseAutoBackupFolder: async () => {
    return await ipcRenderer.invoke("choose-auto-backup-folder");
  },
  runAutoBackup: async () => {
    return await ipcRenderer.invoke("run-auto-backup");
  },
  // Autostart und Tray, gerätebezogen (Review 2, F10)
  getDeviceSettings: async () => {
    return await ipcRenderer.invoke("get-device-settings");
  },
  updateDeviceSettings: async (patch) => {
    return await ipcRenderer.invoke("update-device-settings", patch);
  },
  // Automatische Updates (Review 2, F14)
  getUpdateState: async () => {
    return await ipcRenderer.invoke("get-update-state");
  },
  checkForUpdates: async () => {
    return await ipcRenderer.invoke("check-for-updates");
  },
  installUpdate: async () => {
    return await ipcRenderer.invoke("install-update");
  },
  onUpdateState: (callback) => {
    const listener = (_evt, state) => callback(state);
    ipcRenderer.on("update-state", listener);
    return () => ipcRenderer.removeListener("update-state", listener);
  },
  // Sichtbarkeit des Fensters (Start im Hintergrund, F10): document.visibilityState
  // meldet bei einem versteckten Electron-Fenster weiter "visible".
  isWindowVisible: async () => {
    return await ipcRenderer.invoke("is-window-visible");
  },
  onWindowShown: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("window-shown", listener);
    return () => ipcRenderer.removeListener("window-shown", listener);
  },
  // Aktionen aus dem Anwendungsmenü (B2-4), z. B. "new-application" oder "theme:dark".
  onMenuAction: (callback) => {
    const listener = (_evt, action) => callback(action);
    ipcRenderer.on("menu-action", listener);
    return () => ipcRenderer.removeListener("menu-action", listener);
  },
  cancelPendingImport: async () => {
    return await ipcRenderer.invoke("cancel-pending-import");
  },
});


