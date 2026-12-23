import { useState } from 'react'

// Eingeklappte Seitenleiste (Review B2-3): merkt sich die Wahl auf diesem
// Rechner. Ohne nutzbaren Speicher gilt sie nur bis zum Neustart.
export const SIDEBAR_STORAGE_KEY = 'bewerbungs-cockpit.sidebarCollapsed'

function loadCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(loadCollapsed)
  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0')
    } catch {}
  }
  return [collapsed, toggle]
}
