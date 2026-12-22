// Dubletten-Hinweis beim manuellen Anlegen (Review 2, F6).
//
// Gleiche Firma wie eine vorhandene Bewerbung gilt als Treffer, sobald auch die
// Stelle übereinstimmt (beide leer = Initiativbewerbung). Verglichen wird wie
// beim CSV-Import (looseKey in src/csvImport.js): Groß-/Kleinschreibung,
// Umlaute, Leer- und Sonderzeichen spielen keine Rolle. Das Bewerbungsdatum
// zählt hier nicht mit; der Hinweis blockiert das Speichern nie.
//
// ES-Modul ohne DOM-Abhängigkeit, damit es auch die Node-Tests laden können.

export function looseKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')
}

// Vorhandene Bewerbungen mit gleicher Firma und gleicher Stelle, neueste zuerst.
// Ohne Firmennamen gibt es nichts zu vergleichen.
export function findDuplicateApplications(applications, company, role) {
  const companyKey = looseKey(company)
  if (!companyKey || !Array.isArray(applications)) return []
  const roleKey = looseKey(role)
  return applications
    .filter(a => looseKey(a.company_name ?? a.company) === companyKey && looseKey(a.role) === roleKey)
    .sort((a, b) => String(b.applied_at || '').localeCompare(String(a.applied_at || '')))
}
