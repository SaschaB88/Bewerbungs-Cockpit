"use strict";

// Desktop-Benachrichtigungen. Ohne eigenen Electron-Import (Notification wird
// übergeben), damit "höchstens einmal pro Sitzung" in node:test prüfbar ist.

const { PRODUCT_NAME } = require("../src/dashboard");
const { getSettings } = require("../src/domain");
const { dueForNotification, notificationContent } = require("../src/reminders");

function show(Notification, { title, body }, onClick) {
  const notification = new Notification({ title, body });
  notification.on("click", onClick);
  notification.show();
}

// Meldet überfällige und heute fällige Erinnerungen, jede höchstens einmal pro
// Sitzung.
function createReminderNotifier({ Notification, getDb, currentReminders }) {
  // Bereits gemeldete Erinnerungen dieser Sitzung (Schlüssel aus reminders.js).
  const notified = new Set();
  return onClick => {
    try {
      if (!Notification.isSupported()) return;
      const db = getDb();
      if (db && getSettings(db).reminders_enabled === false) return;
      const due = dueForNotification(currentReminders(), notified);
      const content = notificationContent(due);
      if (!content) return;
      for (const item of due) notified.add(item.key);
      show(Notification, content, onClick);
    } catch (err) {
      console.error("Erinnerung konnte nicht angezeigt werden:", err && err.message ? err.message : err);
    }
  };
}

// Fehler und Warnung der automatischen Sicherung pro Sitzung nur einmal melden;
// die Einstellungen zeigen beides dauerhaft.
function createBackupNotifier({ Notification }) {
  let errorNotified = false;
  let warningNotified = false;
  const notify = (title, body, onClick) => show(Notification, { title: `${PRODUCT_NAME}: ${title}`, body }, onClick);

  function report(result, onClick) {
    if (result.ok) {
      errorNotified = false;
      if (!result.warning) {
        warningNotified = false;
      } else if (!warningNotified && Notification.isSupported()) {
        warningNotified = true;
        notify("Automatische Sicherung unvollständig", result.warning, onClick);
      }
    } else if (!errorNotified && Notification.isSupported()) {
      errorNotified = true;
      notify("Automatische Sicherung fehlgeschlagen", result.error, onClick);
    }
  }

  // Nach Wahl eines neuen Ordners wird ein Fehler wieder gemeldet.
  const resetError = () => {
    errorNotified = false;
  };
  return { report, resetError };
}

module.exports = { createReminderNotifier, createBackupNotifier };
