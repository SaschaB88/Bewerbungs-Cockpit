"use strict";

// Text des Hinweises, wenn beim Start etwas mit der Datenbankdatei nicht stimmte.
function recoveryMessage(recovery) {
  if (recovery.newerSchema) {
    const newer = [
      `${recovery.error}.`,
      "",
      "Die Daten werden angezeigt, Änderungen können aber nicht gespeichert werden, damit nichts verloren geht. Bitte die App aktualisieren.",
    ];
    if (recovery.corruptCopyPath) newer.push("", "Die ursprüngliche Datei wurde gesichert unter:", recovery.corruptCopyPath);
    if (recovery.restoredFrom) newer.push("", "Angezeigt wird das Backup:", recovery.restoredFrom);
    return newer.join("\n");
  }
  const lines = [];
  if (recovery.missing) {
    lines.push("Die Datei apptracker.json fehlt, es sind aber Backups vorhanden.");
  } else if (recovery.error) {
    lines.push(`Die Datei apptracker.json konnte nicht gelesen werden (${recovery.error}).`);
  }
  if (recovery.droppedRows) {
    const count = recovery.droppedRows === 1 ? "1 Eintrag war" : `${recovery.droppedRows} Einträge waren`;
    lines.push(`${count} unlesbar und wurde${recovery.droppedRows === 1 ? "" : "n"} nicht geladen.`);
  }
  if (recovery.corruptCopyPath) {
    lines.push("", "Die ursprüngliche Datei wurde gesichert unter:", recovery.corruptCopyPath);
  }
  if (recovery.restoredFrom) {
    lines.push("", "Die Daten wurden aus dem letzten gültigen Backup wiederhergestellt:", recovery.restoredFrom);
  } else if (recovery.readOnly) {
    lines.push("", "Die Datei konnte nicht gesichert werden. Speichern ist deaktiviert, damit nichts überschrieben wird.");
  } else if (recovery.error) {
    lines.push("", "Es wurde kein gültiges Backup gefunden. Die App startet mit einer leeren Datenbank.");
  }
  return lines.join("\n");
}

module.exports = { recoveryMessage };
