import { useEffect, useState } from 'react'
import { loadThemePreference, saveThemePreference, resolveTheme, explicitThemePreference, THEME_STORAGE_KEY } from '../../src/theme.mjs'
import { settingsApi } from '../api/settings.js'

// Design-Wahl (hell, dunkel, wie System), geteilt zwischen allen Stellen, die
// sie anzeigen: der Seitenleiste und der Einstellungsseite. Maßgeblich ist die
// Einstellung in der Datenbank (B2-5, damit auch in der Sicherung und für den
// Fensterhintergrund des Main-Prozesses); der localStorage bleibt Zwischen-
// speicher, damit der Start ohne Warten das richtige Design zeigt. Ein
// Fenster-Ereignis hält die Anzeigen synchron.
const CHANGE_EVENT = 'bewerbungs-cockpit:theme-changed'

// Beim Start einmal aufrufen: übernimmt das Design aus den Einstellungen. Ist
// dort noch keines gespeichert, wandert eine frühere Wahl aus dem localStorage
// dorthin (Übernahme für bestehende Nutzer).
export async function syncThemeWithSettings() {
  try {
    const settings = await settingsApi.getSettings?.()
    if (!settings) return
    const stored = explicitThemePreference(settings.theme)
    if (stored) {
      if (stored !== loadThemePreference(window.localStorage)) {
        saveThemePreference(window.localStorage, stored)
        window.dispatchEvent(new Event(CHANGE_EVENT))
      }
    } else if (window.localStorage.getItem(THEME_STORAGE_KEY) !== null) {
      await settingsApi.updateSettings?.({ theme: loadThemePreference(window.localStorage) })
    }
  } catch {}
}

export function useThemePreference() {
  const [pref, setPrefState] = useState(() => loadThemePreference(window.localStorage))

  useEffect(() => {
    const onChange = () => setPrefState(loadThemePreference(window.localStorage))
    window.addEventListener(CHANGE_EVENT, onChange)
    return () => window.removeEventListener(CHANGE_EVENT, onChange)
  }, [])

  // Bei "Wie System" folgt die App einem Wechsel im Betriebssystem auch während sie läuft.
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.dataset.theme = resolveTheme(pref, media ? media.matches : true)
    }
    apply()
    if (pref !== 'system' || !media) return
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [pref])

  const setPref = value => {
    const saved = saveThemePreference(window.localStorage, value)
    Promise.resolve(settingsApi.updateSettings?.({ theme: saved })).catch(() => {})
    setPrefState(saved)
    window.dispatchEvent(new Event(CHANGE_EVENT))
  }
  return [pref, setPref]
}
