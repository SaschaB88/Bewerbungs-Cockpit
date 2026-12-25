import React from 'react'
import { useResource } from '../DataStore.jsx'
import logoUrl from '../assets/logo.png'
import Icon from './Icon.jsx'
import ThemeSwitcher from './ThemeSwitcher.jsx'
import { useSidebarCollapsed } from '../hooks/useSidebarCollapsed.js'

// Seitenleiste: Arbeitsbereiche oben, Verwaltung unten. Die Anzahlen sind nur
// eine Orientierung und gehören deshalb nicht zum Namen der Navigationspunkte.
const MAIN = [
  { page: 'dashboard', label: 'Dashboard' },
  { page: 'applications', label: 'Bewerbungen', count: 'applications' },
  { page: 'companies', label: 'Firmen', count: 'companies' },
  { page: 'contacts', label: 'Kontakte', count: 'contacts' },
  { page: 'actions', label: 'Aktivitäten' },
  { page: 'proof', label: 'Nachweis' },
  { page: 'costs', label: 'Bewerbungskosten' },
  { page: 'templates', label: 'E-Mail-Vorlagen' },
]

const MANAGE = [
  { page: 'trash', label: 'Papierkorb', count: 'trash' },
  { page: 'data', label: 'Datensicherung' },
  { page: 'settings', label: 'Einstellungen' },
  { page: 'help', label: 'Hilfe' },
]

export default function Sidebar({ page, onNavigate }) {
  const counts = {
    applications: useResource('applications').data?.length,
    companies: useResource('companies').data?.length,
    contacts: useResource('contacts').data?.length,
    trash: useResource('trash').data?.items?.length,
  }
  const [collapsed, toggleCollapsed] = useSidebarCollapsed()
  const toggleLabel = collapsed ? 'Seitenleiste ausklappen' : 'Seitenleiste einklappen'
  const item = entry => (
    <button
      key={entry.page}
      type="button"
      className={`nav-item ${page === entry.page ? 'active' : ''}`}
      aria-current={page === entry.page ? 'page' : undefined}
      title={collapsed ? entry.label : undefined}
      onClick={() => onNavigate(entry.page)}
    >
      <Icon name={entry.page} />
      <span className="nav-label">{entry.label}</span>
      {counts[entry.count] > 0 && (
        <span className="nav-count" aria-hidden="true">
          {counts[entry.count]}
        </span>
      )}
    </button>
  )
  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="brand">
        <img className="brand-logo" src={logoUrl} alt="" width="24" height="24" />
        <span className="brand-name">Bewerbungs-Cockpit</span>
      </div>
      <button
        type="button"
        className="icon-btn sidebar-toggle"
        aria-label={toggleLabel}
        aria-expanded={!collapsed}
        title={toggleLabel}
        onClick={toggleCollapsed}
      >
        <Icon name={collapsed ? 'expand' : 'collapse'} />
      </button>
      <nav className="nav" aria-label="Hauptnavigation">
        {MAIN.map(item)}
        <div className="nav-spacer" />
        {MANAGE.map(item)}
      </nav>
      <ThemeSwitcher />
    </aside>
  )
}
