// Helles und dunkles Design (Review P4, optional). Die Wahl gilt pro Gerät
// und liegt im localStorage des Renderers, nicht in der Datenbank.
// Standard ist Dunkel; "system" folgt dem Betriebssystem, wenn der Nutzer es wählt.
//
// ES-Modul ohne DOM-Abhängigkeit, damit es auch die Node-Tests laden können.

export const THEME_STORAGE_KEY = 'bewerbungs-cockpit.theme'
export const THEME_OPTIONS = Object.freeze([
  { value: 'system', label: 'Wie System' },
  { value: 'dark', label: 'Dunkel' },
  { value: 'light', label: 'Hell' },
])

export const DEFAULT_THEME = 'dark'

export function normalizeThemePreference(value) {
  return THEME_OPTIONS.some(o => o.value === value) ? value : DEFAULT_THEME
}

// Tatsächlich angezeigtes Design: 'dark' oder 'light'.
export function resolveTheme(preference, systemPrefersDark = true) {
  const pref = normalizeThemePreference(preference)
  if (pref === 'system') return systemPrefersDark ? 'dark' : 'light'
  return pref
}

// storage: Objekt mit getItem/setItem (localStorage); Fehler werden ignoriert,
// z. B. wenn der Speicher gesperrt ist.
export function loadThemePreference(storage) {
  try {
    return normalizeThemePreference(storage && storage.getItem(THEME_STORAGE_KEY))
  } catch {
    return DEFAULT_THEME
  }
}

export function saveThemePreference(storage, value) {
  const pref = normalizeThemePreference(value)
  try {
    if (storage) storage.setItem(THEME_STORAGE_KEY, pref)
  } catch {}
  return pref
}

// Gültige, ausdrücklich gewählte Vorgabe oder null (nie gewählt).
export function explicitThemePreference(value) {
  return THEME_OPTIONS.some(o => o.value === value) ? value : null
}

// Fensterhintergrund vor dem ersten Rendern (Main-Prozess), passend zu --bg
// in renderer/styles/ (base.css und theme.css), damit beim Start nichts aufblitzt.
export const WINDOW_BACKGROUND = Object.freeze({ dark: '#0e0f11', light: '#ffffff' })

export function windowBackgroundColor(preference, systemPrefersDark = true) {
  return WINDOW_BACKGROUND[resolveTheme(preference, systemPrefersDark)]
}
