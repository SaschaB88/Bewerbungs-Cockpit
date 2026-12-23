// Gesprächsvorbereitung (Review 2, F12): Notizfelder und eine kleine Checkliste
// an einer Aktivität vom Typ Vorstellungsgespräch.
//
// Gespeichert wird ein Objekt `prep` an der Aktivität:
//   { questions, salary, travel, checklist: [{ text, done }] }
// oder null, wenn nichts eingetragen ist. Die Daten bleiben auch erhalten,
// wenn der Typ der Aktivität später geändert wird.
//
// Rein (kein Electron), damit testbar.

const PREP_TYPE = "interview";
const PREP_TEXT_FIELDS = Object.freeze(["questions", "salary", "travel"]);
const MAX_PREP_TEXT_LENGTH = 2000;
const MAX_CHECKLIST_ITEMS = 30;
const MAX_CHECKLIST_TEXT_LENGTH = 200;

// Vorschlag für eine leere Checkliste.
const DEFAULT_CHECKLIST = Object.freeze([
  "Firma und Stelle recherchiert",
  "Fragen an die Firma vorbereitet",
  "Gehaltsvorstellung überlegt",
  "Anfahrt bzw. Videolink geprüft",
  "Unterlagen bereitgelegt",
]);

function cleanText(value, max) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

/** @returns {import("./storage/types.js").Prep} */
function emptyPrep() {
  return { questions: null, salary: null, travel: null, checklist: [] };
}

function isEmptyPrep(prep) {
  if (!prep) return true;
  return PREP_TEXT_FIELDS.every(name => !prep[name]) && !(prep.checklist && prep.checklist.length);
}

// Lenient (beim Laden einer Datei/Sicherung): ungültige Teile entfallen,
// zu lange Werte werden gekürzt. Liefert null, wenn nichts übrig bleibt.
function normalizePrep(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out = emptyPrep();
  for (const name of PREP_TEXT_FIELDS) out[name] = cleanText(value[name], MAX_PREP_TEXT_LENGTH);
  if (Array.isArray(value.checklist)) {
    for (const item of value.checklist) {
      if (out.checklist.length >= MAX_CHECKLIST_ITEMS) break;
      const text = cleanText(item && item.text, MAX_CHECKLIST_TEXT_LENGTH);
      if (text) out.checklist.push({ text, done: Boolean(item.done) });
    }
  }
  return isEmptyPrep(out) ? null : out;
}

// Strikt (Eingabe aus Formular/IPC): wirft bei ungültigen oder zu langen
// Werten. null oder ein leeres Objekt löscht die Vorbereitung (Ergebnis null).
function parsePrep(input) {
  if (input === null || input === undefined) return null;
  if (typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid 'prep'");
  const out = emptyPrep();
  for (const name of PREP_TEXT_FIELDS) {
    const raw = input[name];
    if (raw === null || raw === undefined) continue;
    if (typeof raw !== "string") throw new Error(`Invalid 'prep.${name}'`);
    const trimmed = raw.trim();
    if (trimmed.length > MAX_PREP_TEXT_LENGTH) {
      throw new Error(`'prep.${name}' is too long (max. ${MAX_PREP_TEXT_LENGTH} characters)`);
    }
    out[name] = trimmed || null;
  }
  const list = input.checklist;
  if (list !== null && list !== undefined) {
    if (!Array.isArray(list)) throw new Error("Invalid 'prep.checklist'");
    for (const item of list) {
      if (!item || typeof item !== "object" || typeof item.text !== "string") throw new Error("Invalid checklist item");
      const text = item.text.trim();
      if (!text) continue; // leere Zeilen ignorieren
      if (text.length > MAX_CHECKLIST_TEXT_LENGTH) {
        throw new Error(`Checklist item is too long (max. ${MAX_CHECKLIST_TEXT_LENGTH} characters)`);
      }
      out.checklist.push({ text, done: Boolean(item.done) });
    }
    if (out.checklist.length > MAX_CHECKLIST_ITEMS) {
      throw new Error(`Too many checklist items (max. ${MAX_CHECKLIST_ITEMS})`);
    }
  }
  return isEmptyPrep(out) ? null : out;
}

function clonePrep(prep) {
  return prep ? { ...prep, checklist: (prep.checklist || []).map(item => ({ ...item })) } : null;
}

function samePrep(a, b) {
  return JSON.stringify(a || null) === JSON.stringify(b || null);
}

// Fortschritt der Checkliste für die Anzeige, z. B. "2/5".
function prepProgress(prep) {
  const list = (prep && prep.checklist) || [];
  return { done: list.filter(item => item.done).length, total: list.length };
}

function hasPrepContent(prep) {
  return !isEmptyPrep(prep);
}

export {
  PREP_TYPE,
  PREP_TEXT_FIELDS,
  MAX_PREP_TEXT_LENGTH,
  MAX_CHECKLIST_ITEMS,
  MAX_CHECKLIST_TEXT_LENGTH,
  DEFAULT_CHECKLIST,
  isEmptyPrep,
  normalizePrep,
  parsePrep,
  clonePrep,
  samePrep,
  prepProgress,
  hasPrepContent,
};
