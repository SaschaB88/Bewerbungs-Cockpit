export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`
}

export function countsText(c) {
  if (!c) return ''
  return [
    plural(c.applications, 'Bewerbung', 'Bewerbungen'),
    plural(c.companies, 'Firma', 'Firmen'),
    plural(c.contacts, 'Kontakt', 'Kontakte'),
    plural(c.activities, 'Aktivität', 'Aktivitäten'),
    plural(c.documents, 'Dokument', 'Dokumente'),
    ...(c.expenses > 0 ? [plural(c.expenses, 'Kosteneintrag', 'Kosteneinträge')] : []),
    ...(c.trash > 0 ? [`${plural(c.trash, 'Bewerbung', 'Bewerbungen')} im Papierkorb`] : []),
  ].join(', ')
}
