// Entwurf des Formulars "Neue Bewerbung" (nur Neuanlage).
//
// Liegt nur im Arbeitsspeicher (Modulvariable), solange die App läuft; nichts
// wird auf die Platte geschrieben. So gehen getippte Werte nicht verloren, wenn
// der Dialog z. B. über den Dubletten-Link zur vorhandenen Bewerbung schließt.
//
// ES-Modul ohne DOM-Abhängigkeit, damit es auch die Node-Tests laden können.

let draft = null

export function getApplicationDraft() {
  return draft ? { ...draft } : null
}

export function hasApplicationDraft() {
  return draft !== null
}

// Speichert den Entwurf; ist er identisch mit dem leeren Formular (blank),
// gibt es nichts zu merken und ein alter Entwurf wird entfernt.
export function saveApplicationDraft(form, blank) {
  draft = JSON.stringify(form) === JSON.stringify(blank) ? null : { ...form }
}

export function clearApplicationDraft() {
  draft = null
}
