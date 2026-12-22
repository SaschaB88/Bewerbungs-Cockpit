export function statusText(state) {
  switch (state.status) {
    case 'checking':
      return 'Suche nach Updates …'
    case 'uptodate':
      return 'Die App ist auf dem neuesten Stand.'
    case 'downloading':
      return `Version ${state.version || ''} wird geladen (${state.percent || 0} %) …`.replace('  ', ' ')
    case 'ready':
      return `Version ${state.version || ''} ist geladen. Sie wird beim Beenden installiert, oder du startest jetzt neu.`.replace('  ', ' ')
    case 'error':
      return `Die Suche ist fehlgeschlagen: ${state.error || 'unbekannter Fehler'}. Prüfe die Internetverbindung.`
    default:
      return 'Noch nicht geprüft.'
  }
}

export function unsupportedText(reason) {
  if (reason === 'not-installed') {
    return 'Du nutzt die entpackte ZIP-Version. Automatische Updates gibt es nur in der installierten App: Lade einmal die Datei „Bewerbungs-Cockpit-Setup-…exe“ von der Release-Seite und führe sie aus. Deine Daten bleiben dabei erhalten.'
  }
  if (reason === 'platform') return 'Automatische Updates sind auf diesem Betriebssystem nicht verfügbar.'
  return 'Im Entwicklungslauf wird nicht nach Updates gesucht.'
}
