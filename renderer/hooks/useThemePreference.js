import { useEffect, useState } from 'react'
import { loadThemePreference, saveThemePreference, resolveTheme } from '../../src/theme.mjs'

// Design-Wahl (hell, dunkel, wie System), geteilt zwischen allen Stellen, die
// sie anzeigen: der Seitenleiste und der Einstellungsseite. Die Wahl liegt im
// localStorage (pro Gerät); ein Fenster-Ereignis hält die Anzeigen synchron.
const CHANGE_EVENT = 'bewerbungs-cockpit:theme-changed'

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

  const setPref = (value) => {
    const saved = saveThemePreference(window.localStorage, value)
    setPrefState(saved)
    window.dispatchEvent(new Event(CHANGE_EVENT))
  }
  return [pref, setPref]
}
