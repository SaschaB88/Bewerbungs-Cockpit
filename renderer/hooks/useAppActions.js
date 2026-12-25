import { useEffect } from 'react'
import { shortcutFor } from '../../src/shortcuts.mjs'
import { THEME_OPTIONS } from '../../src/theme.mjs'
import { systemApi } from '../api/system.js'
import { useThemePreference, syncThemeWithSettings } from './useThemePreference.js'

// Tastenkürzel und Anwendungsmenü. openPage schließt auch die Detailseite.
export function useAppActions({ openNewApplication, openSearch, openPage }) {
  // Strg+N und Strg+F gelten überall, solange kein Dialog offen ist.
  useEffect(() => {
    const onKey = e => {
      const action = shortcutFor(e)
      if (!action) return
      if (document.querySelector('.modal-backdrop')) return
      e.preventDefault()
      if (action === 'new-application') {
        openNewApplication()
      } else if (action === 'search') {
        openSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openNewApplication, openSearch])

  // Aktionen aus dem Anwendungsmenü des Main-Prozesses (B2-4). Strg+N und
  // Strg+F laufen weiter über die Tastatur-Behandlung oben.
  const [, setThemePref] = useThemePreference()
  useEffect(() => {
    syncThemeWithSettings()
  }, [])
  useEffect(() => {
    const off = systemApi.onMenuAction?.(action => {
      if (typeof action !== 'string') return
      if (action.startsWith('theme:')) {
        const value = action.slice('theme:'.length)
        if (THEME_OPTIONS.some(o => o.value === value)) setThemePref(value)
        return
      }
      if (document.querySelector('.modal-backdrop')) return
      if (action === 'new-application') {
        openNewApplication()
      } else if (action === 'search') {
        openSearch()
      } else if (action === 'open-data') {
        openPage('data')
      } else if (action === 'open-settings') {
        openPage('settings')
      } else if (action === 'open-help') {
        openPage('help')
      }
    })
    return () => {
      if (typeof off === 'function') off()
    }
  }, [setThemePref, openNewApplication, openSearch, openPage])
}
