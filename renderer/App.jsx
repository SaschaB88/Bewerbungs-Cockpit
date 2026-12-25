import React, { useState } from 'react'
import { DataProvider } from './DataStore.jsx'
import ToastRegion from './components/ToastRegion.jsx'
import Sidebar from './components/Sidebar.jsx'
import NewApplicationModal from './components/NewApplicationModal.jsx'
import FirstRunSetup from './components/FirstRunSetup.jsx'
import UpdateNotice from './components/UpdateNotice.jsx'
import ApplicationDetailPanel from './components/ApplicationDetailPanel.jsx'
import AppProviders from './components/app/AppProviders.jsx'
import AppPages from './components/app/AppPages.jsx'
import { useToasts } from './hooks/useToasts.js'
import { useNewApplicationDialog } from './hooks/useNewApplicationDialog.js'
import { useAppActions } from './hooks/useAppActions.js'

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

// Seite, Detailseite und die Sprünge dorthin.
function useNavigation() {
  const [page, setPage] = useState('dashboard') // 'dashboard' | 'applications' | 'companies' | 'contacts' | 'actions' (Aktivitäten) | 'proof' | 'costs' (Bewerbungskosten) | 'templates' (E-Mail-Vorlagen) | 'trash' (Papierkorb) | 'data' (Datensicherung) | 'settings' | 'help'
  // Zähler: jede Erhöhung setzt den Fokus in die Suche der Bewerbungsliste.
  const [searchRequest, setSearchRequest] = useState(0)
  // Bewerbung, deren Detailseite gerade offen ist (Review Punkt 12).
  const [detailId, setDetailId] = useState(null)
  const closeDetail = React.useCallback(() => setDetailId(null), [])
  // Die offene Detailseite fragt nach, bevor sie mit ungespeicherten Eingaben
  // verlassen wird (useUnsavedGuard).
  const leaveRef = React.useRef(null)
  const detailIdRef = React.useRef(detailId)
  detailIdRef.current = detailId
  const leave = React.useCallback(action => (leaveRef.current ? leaveRef.current(action) : action()), [])
  const detailContext = React.useMemo(
    () => ({
      openDetail: id => {
        const n = Number(id)
        if (Number.isInteger(n) && n > 0 && n !== detailIdRef.current) leave(() => setDetailId(n))
      },
    }),
    [leave],
  )
  const showPage = React.useCallback(next => {
    setDetailId(null)
    setPage(next)
  }, [])
  const openPage = React.useCallback(next => leave(() => showPage(next)), [leave, showPage])
  const openSearch = React.useCallback(() => {
    leave(() => {
      showPage('applications')
      setSearchRequest(n => n + 1)
    })
  }, [leave, showPage])
  return { page, setPage, searchRequest, detailId, closeDetail, leaveRef, detailContext, openPage, openSearch }
}

function AppShell() {
  const { toasts, showToast, dismissToast } = useToasts()
  const nav = useNavigation()
  const dialog = useNewApplicationDialog(nav.closeDetail)
  useAppActions({ openNewApplication: dialog.openNewApplication, openSearch: nav.openSearch, openPage: nav.openPage })

  return (
    <AppProviders toast={showToast} newApplication={dialog.openNewApplication} duplicate={dialog.duplicateApplication} detail={nav.detailContext}>
      <div className="app">
        <div className="layout">
          <Sidebar page={nav.page} onNavigate={nav.setPage} />
          <main className="content" tabIndex={-1}>
            <AppPages page={nav.page} onNavigate={nav.setPage} searchRequest={nav.searchRequest} toast={showToast} />
          </main>
        </div>
        {nav.detailId !== null && <ApplicationDetailPanel key={nav.detailId} applicationId={nav.detailId} onClose={nav.closeDetail} leaveRef={nav.leaveRef} />}
        {dialog.newAppOpen && (
          <NewApplicationModal
            initialValues={dialog.newAppInitial}
            onClose={dialog.closeNewApplication}
            onCreated={() => {
              dialog.closeNewApplication()
              showToast('Bewerbung erstellt')
            }}
          />
        )}
        <FirstRunSetup toast={showToast} onOpenSettings={() => nav.openPage('settings')} />
        <UpdateNotice toast={showToast} />
        <ToastRegion toasts={toasts} onDismiss={dismissToast} />
      </div>
    </AppProviders>
  )
}
