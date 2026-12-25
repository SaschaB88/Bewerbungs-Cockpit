// Links zu Anleitung und Rückmeldung auf GitHub (N10), gemeinsam für Renderer
// und Menü. Übergeben wird nur die Version der App, nie Daten der Nutzer. Die
// Formulare liegen unter .github/ISSUE_TEMPLATE/; "version" ist dort ein Feld.

export const REPO_URL = 'https://github.com/SaschaB88/Bewerbungs-Cockpit'
export const GUIDE_URL = `${REPO_URL}#readme`

export const ISSUE_TEMPLATES = Object.freeze({ bug: 'fehler.yml', idea: 'idee.yml', question: 'frage.yml' })

export function issueUrl(kind, version) {
  const template = ISSUE_TEMPLATES[kind]
  if (!template) throw new Error(`Unbekannte Vorlage: ${kind}`)
  const params = new URLSearchParams({ template })
  if (version) params.set('version', version)
  return `${REPO_URL}/issues/new?${params}`
}
