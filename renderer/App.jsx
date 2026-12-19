import React, { useEffect, useState } from 'react'
import { createToast, toastReducer } from '../src/toasts.mjs'
import { shortcutFor } from '../src/shortcuts.mjs'
import { DataProvider } from './DataStore.jsx'
import { DetailContext, DuplicateApplicationContext, NewApplicationContext, ToastContext } from './appContext.js'
import { duplicateApplicationFormValues } from './forms/applicationFormState.js'
import ToastRegion from './components/ToastRegion.jsx'
import logoUrl from './assets/logo.png'
import ThemeSwitcher from './components/ThemeSwitcher.jsx'
import { useThemePreference, syncThemeWithSettings } from './hooks/useThemePreference.js'
import { THEME_OPTIONS } from '../src/theme.mjs'
import NewApplicationModal from './components/NewApplicationModal.jsx'
import FirstRunSetup from './components/FirstRunSetup.jsx'
import UpdateNotice from './components/UpdateNotice.jsx'
import ApplicationDetailPanel from './components/ApplicationDetailPanel.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import ApplicationsPage from './pages/ApplicationsPage.jsx'
import CompaniesPage from './pages/CompaniesPage.jsx'
import ContactsPage from './pages/ContactsPage.jsx'
import ActivitiesPage from './pages/ActivitiesPage.jsx'
import ProofPage from './pages/ProofPage.jsx'
import TrashPage from './pages/TrashPage.jsx'
import DataPage from './pages/DataPage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'

// Rahmen der App: Navigation, Seitenwechsel, Tastenkürzel, Toasts, Dialog
// "Neue Bewerbung" und Detailseite. Seiten liegen in pages/, wiederverwendbare
// Bausteine in components/, Formulare in forms/.

export default function App() {
  return (
    <DataProvider>
      <AppShell />
    </DataProvider>
  )
}

function AppShell() {
  const [newAppOpen, setNewAppOpen] = useState(false)
  // Zähler: jede Erhöhung setzt den Fokus in die Suche der Bewerbungsliste.
  const [searchRequest, setSearchRequest] = useState(0)
  const [toasts, dispatchToast] = React.useReducer(toastReducer, [])
  // showToast(text, kind?, { action: { label, onClick }, duration }?)
  const showToast = React.useCallback((message, kind = 'success', options) => {
    const toast = createToast(message, kind, options)
    dispatchToast({ type: 'add', toast })
    setTimeout(() => dispatchToast({ type: 'remove', id: toast.id }), toast.duration)
  }, [])
  const dismissToast = React.useCallback((id) => dispatchToast({ type: 'remove', id }), [])
  const [page, setPage] = useState('dashboard') // 'dashboard' | 'applications' | 'companies' | 'contacts' | 'actions' (Aktivitäten) | 'proof' | 'trash' (Papierkorb) | 'data' (Datensicherung) | 'settings'
  // Bewerbung, deren Detailseite gerade offen ist (Review Punkt 12).
  const [detailId, setDetailId] = useState(null)
  const closeDetail = React.useCallback(() => setDetailId(null), [])
  const detailContext = React.useMemo(() => ({
    openDetail: (id) => {
      const n = Number(id)
      if (Number.isInteger(n) && n > 0) setDetailId(n)
    },
  }), [])
  // Vorbelegung beim Duplizieren (F7); null bei normaler Neuanlage.
  const [newAppInitial, setNewAppInitial] = useState(null)
  const openNewApplication = React.useCallback(() => { setNewAppInitial(null); setNewAppOpen(true) }, [])
  const duplicateApplication = React.useCallback((app, tagNames = null) => {
    if (!app) return
    setNewAppInitial(duplicateApplicationFormValues(app, tagNames))
    setDetailId(null)
    setNewAppOpen(true)
  }, [])

  // Strg+N und Strg+F gelten überall, solange kein Dialog offen ist.
  useEffect(() => {
    const onKey = (e) => {
      const action = shortcutFor(e)
      if (!action) return
      if (document.querySelector('.modal-backdrop')) return
      e.preventDefault()
      if (action === 'new-application') {
        setNewAppInitial(null)
        setNewAppOpen(true)
      } else if (action === 'search') {
        setDetailId(null)
        setPage('applications')
        setSearchRequest(n => n + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Aktionen aus dem Anwendungsmenü des Main-Prozesses (B2-4). Strg+N und
  // Strg+F laufen weiter über die Tastatur-Behandlung oben.
  const [, setThemePref] = useThemePreference()
  useEffect(() => { syncThemeWithSettings() }, [])
  useEffect(() => {
    const off = window.api?.onMenuAction?.((action) => {
      if (typeof action !== 'string') return
      if (action.startsWith('theme:')) {
        const value = action.slice('theme:'.length)
        if (THEME_OPTIONS.some(o => o.value === value)) setThemePref(value)
        return
      }
      if (document.querySelector('.modal-backdrop')) return
      if (action === 'new-application') {
        setNewAppInitial(null)
        setNewAppOpen(true)
      } else if (action === 'search') {
        setDetailId(null)
        setPage('applications')
        setSearchRequest(n => n + 1)
      } else if (action === 'open-data') {
        setDetailId(null)
        setPage('data')
      } else if (action === 'open-settings') {
        setDetailId(null)
        setPage('settings')
      }
    })
    return () => { if (typeof off === 'function') off() }
  }, [setThemePref])

  return (
    <ToastContext.Provider value={showToast}>
    <NewApplicationContext.Provider value={openNewApplication}>
    <DuplicateApplicationContext.Provider value={duplicateApplication}>
    <DetailContext.Provider value={detailContext}>
    <div className="container">
      <div className="layout">
        <aside className="sidebar">
          <div className="brand">
            <img className="brand-logo" src={logoUrl} alt="" width="40" height="40" />
            <span className="brand-name">Bewerbungs-Cockpit</span>
          </div>
          <div className="nav-title">Navigation</div>
          <nav className="nav" aria-label="Hauptnavigation">
            <button className={`nav-item ${page==='dashboard'?'active':''}`} aria-current={page==='dashboard' ? 'page' : undefined} onClick={()=>setPage('dashboard')}>Dashboard</button>
            <button className={`nav-item ${page==='applications'?'active':''}`} aria-current={page==='applications' ? 'page' : undefined} onClick={()=>setPage('applications')}>Deine Bewerbungen</button>
            <button className={`nav-item ${page==='companies'?'active':''}`} aria-current={page==='companies' ? 'page' : undefined} onClick={()=>setPage('companies')}>Firmen</button>
            <button className={`nav-item ${page==='contacts'?'active':''}`} aria-current={page==='contacts' ? 'page' : undefined} onClick={()=>setPage('contacts')}>Kontakte</button>
            <button className={`nav-item ${page==='actions'?'active':''}`} aria-current={page==='actions' ? 'page' : undefined} onClick={()=>setPage('actions')}>Aktivitäten</button>
            <button className={`nav-item ${page==='proof'?'active':''}`} aria-current={page==='proof' ? 'page' : undefined} onClick={()=>setPage('proof')}>Nachweis</button>
            <button className={`nav-item ${page==='trash'?'active':''}`} aria-current={page==='trash' ? 'page' : undefined} onClick={()=>setPage('trash')}>Papierkorb</button>
            <button className={`nav-item ${page==='data'?'active':''}`} aria-current={page==='data' ? 'page' : undefined} onClick={()=>setPage('data')}>Datensicherung</button>
            <button className={`nav-item ${page==='settings'?'active':''}`} aria-current={page==='settings' ? 'page' : undefined} onClick={()=>setPage('settings')}>Einstellungen</button>
          </nav>
          <ThemeSwitcher />
        </aside>
        <main className="content" tabIndex={-1}>
          {page === 'dashboard' && (
            <DashboardPage onOpenProof={() => setPage('proof')} />
          )}
          {page === 'applications' && (
            <ApplicationsPage onBack={() => setPage('dashboard')} searchRequest={searchRequest} />
          )}
          {page === 'companies' && (
            <CompaniesPage />
          )}
          {page === 'contacts' && (
            <ContactsPage />
          )}
          {page === 'actions' && (
            <ActivitiesPage />
          )}
          {page === 'proof' && (
            <ProofPage onOpenSettings={() => setPage('settings')} />
          )}
          {page === 'trash' && (
            <TrashPage toast={showToast} />
          )}
          {page === 'data' && (
            <DataPage toast={showToast} onOpenSettings={() => setPage('settings')} />
          )}
          {page === 'settings' && (
            <SettingsPage toast={showToast} />
          )}
        </main>
      </div>
      {detailId !== null && (
        <ApplicationDetailPanel key={detailId} applicationId={detailId} onClose={closeDetail} />
      )}
      {newAppOpen && (
        <NewApplicationModal
          initialValues={newAppInitial}
          onClose={() => setNewAppOpen(false)}
          onCreated={() => {
            setNewAppOpen(false)
            showToast('Bewerbung erstellt')
          }}
        />
      )}
      <FirstRunSetup toast={showToast} onOpenSettings={() => { setDetailId(null); setPage('settings') }} />
      <UpdateNotice toast={showToast} />
      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
    </div>
    </DetailContext.Provider>
    </DuplicateApplicationContext.Provider>
    </NewApplicationContext.Provider>
    </ToastContext.Provider>
  )
}
