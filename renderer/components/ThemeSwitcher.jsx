import React from 'react'
import { THEME_OPTIONS } from '../../src/theme.mjs'
import { useThemePreference } from '../hooks/useThemePreference.js'

// Helles oder dunkles Design (Review P4, optional). Die Auswahl steht in der
// Seitenleiste und in den Einstellungen (F5); beide zeigen dieselbe Wahl.
export default function ThemeSwitcher({ id = 'theme-select', label = 'Darstellung' }) {
  const [pref, setPref] = useThemePreference()
  return (
    <div className="theme-switcher">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={pref} onChange={e => setPref(e.target.value)}>
        {THEME_OPTIONS.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}
