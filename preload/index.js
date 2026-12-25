"use strict";

const { contextBridge, ipcRenderer, webUtils } = require("electron");

// Kanalnamen aus electron/channels.js, als Startargument übergeben: In der
// Sandbox kann der Preload die Datei nicht selbst laden.
const PREFIX = "--ipc-channels=";
const channels = JSON.parse(decodeURIComponent(process.argv.find(arg => arg.startsWith(PREFIX)).slice(PREFIX.length)));

// Ladefehler (list*, getStats) werden bewusst durchgereicht: Der DataStore im
// Renderer zeigt sie an. Ein leeres Ergebnis sähe wie „keine Daten“ aus.
contextBridge.exposeInMainWorld("api", {
  getStats: async () => {
    return await ipcRenderer.invoke(channels.getStats);
  },
  // [{ value, label }]; null, wenn der Main-Prozess nicht antwortet (der
  // Renderer nutzt dann seine eingebaute Liste).
  getStatusOptions: async () => {
    try {
      return await ipcRenderer.invoke(channels.getStatusOptions);
    } catch {
      return null;
    }
  },
  // [{ value, label }] der Aktivitätstypen; null wie bei getStatusOptions.
  getActivityTypeOptions: async () => {
    try {
      return await ipcRenderer.invoke(channels.getActivityTypeOptions);
    } catch {
      return null;
    }
  },
  getApplicationFieldOptions: async () => {
    try {
      return await ipcRenderer.invoke(channels.getApplicationFieldOptions);
    } catch {
      return null;
    }
  },
  createApplication: async payload => {
    return await ipcRenderer.invoke(channels.createApplication, payload);
  },
  listApplications: async () => {
    return await ipcRenderer.invoke(channels.listApplications);
  },
  // [{ id, name, count }] (Review Punkt 11)
  listTags: async () => {
    return await ipcRenderer.invoke(channels.listTags);
  },
  listContacts: async () => {
    return await ipcRenderer.invoke(channels.listContacts);
  },
  createContact: async payload => {
    return await ipcRenderer.invoke(channels.createContact, payload);
  },
  updateContact: async payload => {
    return await ipcRenderer.invoke(channels.updateContact, payload);
  },
  deleteContact: async id => {
    return await ipcRenderer.invoke(channels.deleteContact, id);
  },
  // Kontakt mit Bewerbung verknüpfen bzw. Verknüpfung lösen (Review Punkt 13)
  linkContact: async (contactId, applicationId) => {
    return await ipcRenderer.invoke(channels.linkContact, { contactId, applicationId });
  },
  unlinkContact: async (contactId, applicationId) => {
    return await ipcRenderer.invoke(channels.unlinkContact, { contactId, applicationId });
  },
  // Firmen mit Anschrift (Review Punkt 13)
  listCompanies: async () => {
    return await ipcRenderer.invoke(channels.listCompanies);
  },
  createCompany: async payload => {
    return await ipcRenderer.invoke(channels.createCompany, payload);
  },
  updateCompany: async payload => {
    return await ipcRenderer.invoke(channels.updateCompany, payload);
  },
  deleteCompany: async id => {
    return await ipcRenderer.invoke(channels.deleteCompany, id);
  },
  listActivities: async () => {
    return await ipcRenderer.invoke(channels.listActivities);
  },
  createActivity: async payload => {
    return await ipcRenderer.invoke(channels.createActivity, payload);
  },
  updateActivity: async payload => {
    return await ipcRenderer.invoke(channels.updateActivity, payload);
  },
  deleteActivity: async id => {
    return await ipcRenderer.invoke(channels.deleteActivity, id);
  },
  getApplicationDeleteImpact: async id => {
    return await ipcRenderer.invoke(channels.getApplicationDeleteImpact, id);
  },
  deleteApplication: async id => {
    return await ipcRenderer.invoke(channels.deleteApplication, id);
  },
  // Papierkorb (F8)
  listTrash: async () => {
    return await ipcRenderer.invoke(channels.listTrash);
  },
  restoreApplication: async id => {
    return await ipcRenderer.invoke(channels.restoreApplication, id);
  },
  deleteTrashEntry: async id => {
    return await ipcRenderer.invoke(channels.deleteTrashEntry, id);
  },
  emptyTrash: async () => {
    return await ipcRenderer.invoke(channels.emptyTrash);
  },
  updateApplication: async payload => {
    return await ipcRenderer.invoke(channels.updateApplication, payload);
  },
  // Sammelaktion für mehrere Bewerbungen (F9): { ids, change }.
  bulkUpdateApplications: async payload => {
    return await ipcRenderer.invoke(channels.bulkUpdateApplications, payload);
  },
  // Datum eines Statushistorie-Eintrags korrigieren: { id, index, at }.
  updateStatusHistoryEntry: async payload => {
    return await ipcRenderer.invoke(channels.updateStatusHistoryEntry, payload);
  },
  getApplicationFull: async id => {
    return await ipcRenderer.invoke(channels.getApplicationFull, id);
  },
  // Dokumente pro Bewerbung (Review Punkt 14): nur IDs, keine Pfade.
  getDocumentKinds: async () => {
    try {
      return await ipcRenderer.invoke(channels.getDocumentKinds);
    } catch {
      return null;
    }
  },
  attachDocuments: async (applicationId, kind) => {
    return await ipcRenderer.invoke(channels.attachDocuments, { applicationId, kind });
  },
  // Ins Fenster gezogene Dateien (N3). Den Pfad liest erst der Preload aus dem
  // File-Objekt: Die Oberfläche sieht ihn nicht und kann keinen vorgeben. Bei
  // Dateien, die nicht auf der Festplatte liegen, ist er leer.
  attachDroppedDocuments: async (applicationId, kind, files) => {
    const dropped = Array.from(files, file => ({ name: file.name, path: webUtils.getPathForFile(file) }));
    return await ipcRenderer.invoke(channels.attachDroppedDocuments, { applicationId, kind, files: dropped });
  },
  openDocument: async id => {
    return await ipcRenderer.invoke(channels.openDocument, id);
  },
  showDocumentInFolder: async id => {
    return await ipcRenderer.invoke(channels.showDocumentInFolder, id);
  },
  updateDocument: async payload => {
    return await ipcRenderer.invoke(channels.updateDocument, payload);
  },
  deleteDocument: async id => {
    return await ipcRenderer.invoke(channels.deleteDocument, id);
  },
  getSettings: async () => {
    return await ipcRenderer.invoke(channels.getSettings);
  },
  updateSettings: async patch => {
    return await ipcRenderer.invoke(channels.updateSettings, patch);
  },
  // Dashboard-Kennzahlen (Review Punkt 10), siehe src/dashboardStats.js
  getDashboardStats: async () => {
    return await ipcRenderer.invoke(channels.getDashboardStats);
  },
  getMonthlyGoal: async () => {
    return await ipcRenderer.invoke(channels.getMonthlyGoal);
  },
  getProofPreview: async period => {
    return await ipcRenderer.invoke(channels.getProofPreview, period);
  },
  exportProof: async payload => {
    return await ipcRenderer.invoke(channels.exportProof, payload);
  },
  // Nachweis-Historie (Review 2, F3)
  listProofSubmissions: async () => {
    return await ipcRenderer.invoke(channels.listProofSubmissions);
  },
  getProofStatus: async () => {
    return await ipcRenderer.invoke(channels.getProofStatus);
  },
  // Bewerbungskosten (N2)
  listExpenses: async () => {
    return await ipcRenderer.invoke(channels.listExpenses);
  },
  createExpense: async payload => {
    return await ipcRenderer.invoke(channels.createExpense, payload);
  },
  updateExpense: async payload => {
    return await ipcRenderer.invoke(channels.updateExpense, payload);
  },
  deleteExpense: async id => {
    return await ipcRenderer.invoke(channels.deleteExpense, id);
  },
  exportExpenses: async filter => {
    return await ipcRenderer.invoke(channels.exportExpenses, filter);
  },
  // Als Nächstes (Review Punkt 9): { groups, counts, total }
  getReminders: async () => {
    return await ipcRenderer.invoke(channels.getReminders);
  },
  // Erinnerung abhaken ("done") oder verschieben ("snooze3", "snooze7")
  actOnReminder: async payload => {
    return await ipcRenderer.invoke(channels.actOnReminder, payload);
  },
  exportActivityIcs: async activityId => {
    return await ipcRenderer.invoke(channels.exportActivityIcs, activityId);
  },
  // Datensicherung und CSV-Import: Auswahl per Dialog im Main-Prozess,
  // Bestätigung nur über das zurückgegebene Token.
  exportBackup: async () => {
    return await ipcRenderer.invoke(channels.exportBackup);
  },
  chooseRestoreFile: async () => {
    return await ipcRenderer.invoke(channels.chooseRestoreFile);
  },
  restoreBackup: async token => {
    return await ipcRenderer.invoke(channels.restoreBackup, token);
  },
  chooseImportCsv: async () => {
    return await ipcRenderer.invoke(channels.chooseImportCsv);
  },
  importCsv: async token => {
    return await ipcRenderer.invoke(channels.importCsv, token);
  },
  // Automatische Sicherung in einen eigenen Ordner (Review 2, F4)
  getAutoBackup: async () => {
    return await ipcRenderer.invoke(channels.getAutoBackup);
  },
  updateAutoBackup: async patch => {
    return await ipcRenderer.invoke(channels.updateAutoBackup, patch);
  },
  chooseAutoBackupFolder: async () => {
    return await ipcRenderer.invoke(channels.chooseAutoBackupFolder);
  },
  runAutoBackup: async () => {
    return await ipcRenderer.invoke(channels.runAutoBackup);
  },
  // Autostart und Tray, gerätebezogen (Review 2, F10)
  getDeviceSettings: async () => {
    return await ipcRenderer.invoke(channels.getDeviceSettings);
  },
  updateDeviceSettings: async patch => {
    return await ipcRenderer.invoke(channels.updateDeviceSettings, patch);
  },
  // Automatische Updates (Review 2, F14)
  getUpdateState: async () => {
    return await ipcRenderer.invoke(channels.getUpdateState);
  },
  checkForUpdates: async () => {
    return await ipcRenderer.invoke(channels.checkForUpdates);
  },
  installUpdate: async () => {
    return await ipcRenderer.invoke(channels.installUpdate);
  },
  onUpdateState: callback => {
    const listener = (_evt, state) => callback(state);
    ipcRenderer.on(channels.updateState, listener);
    return () => ipcRenderer.removeListener(channels.updateState, listener);
  },
  // Sichtbarkeit des Fensters (Start im Hintergrund, F10): document.visibilityState
  // meldet bei einem versteckten Electron-Fenster weiter "visible".
  isWindowVisible: async () => {
    return await ipcRenderer.invoke(channels.isWindowVisible);
  },
  onWindowShown: callback => {
    const listener = () => callback();
    ipcRenderer.on(channels.windowShown, listener);
    return () => ipcRenderer.removeListener(channels.windowShown, listener);
  },
  // Aktionen aus dem Anwendungsmenü (B2-4), z. B. "new-application" oder "theme:dark".
  onMenuAction: callback => {
    const listener = (_evt, action) => callback(action);
    ipcRenderer.on(channels.menuAction, listener);
    return () => ipcRenderer.removeListener(channels.menuAction, listener);
  },
  cancelPendingImport: async () => {
    return await ipcRenderer.invoke(channels.cancelPendingImport);
  },
  // Text in die Zwischenablage (E-Mail-Vorlagen, N5)
  copyText: async text => {
    return await ipcRenderer.invoke(channels.copyText, text);
  },
});
