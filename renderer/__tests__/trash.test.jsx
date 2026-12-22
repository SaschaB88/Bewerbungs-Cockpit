import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataProvider } from '../DataStore.jsx'
import { ToastContext } from '../appContext.js'
import ToastRegion from '../components/ToastRegion.jsx'
import TrashSection from '../components/TrashSection.jsx'
import Sidebar from '../components/Sidebar.jsx'
import ApplicationsPage from '../pages/ApplicationsPage.jsx'
import { createToast } from '../../src/toasts.mjs'
import { mockApi } from './helpers.jsx'

const trashItem = {
  id: 7,
  company: 'Muster GmbH',
  role: 'Entwickler',
  status: 'applied',
  applied_at: '2026-01-05',
  deleted_at: '2026-12-01T10:00:00.000Z',
  expires_at: '2026-12-31T10:00:00.000Z',
  days_left: 13,
  activities: 2,
  documents: 1,
  contacts: 1,
}

function renderTrash(overrides = {}, toast = vi.fn()) {
  const api = mockApi({
    listTrash: vi.fn(async () => ({ retentionDays: 30, items: [trashItem] })),
    restoreApplication: vi.fn(async () => ({ changes: 1, id: 7 })),
    deleteTrashEntry: vi.fn(async () => ({ changes: 1 })),
    emptyTrash: vi.fn(async () => ({ changes: 1 })),
    ...overrides,
  })
  const user = userEvent.setup()
  render(
    <DataProvider>
      <TrashSection toast={toast} />
    </DataProvider>,
  )
  return { api, user, toast }
}

describe('Zahl am Papierkorb in der Seitenleiste', () => {
  const renderWithSidebar = items => {
    let current = items
    const api = mockApi({
      listTrash: vi.fn(async () => ({ retentionDays: 30, items: current })),
      emptyTrash: vi.fn(async () => {
        current = []
        return { changes: 1 }
      }),
    })
    const user = userEvent.setup()
    render(
      <DataProvider>
        <Sidebar page="trash" onNavigate={() => {}} />
        <TrashSection toast={() => {}} />
      </DataProvider>,
    )
    const entry = () => screen.getByRole('button', { name: 'Papierkorb' })
    return { api, user, entry }
  }

  it('zeigt die Anzahl und nach dem Leeren keine mehr', async () => {
    const { user, entry } = renderWithSidebar([trashItem, { ...trashItem, id: 8 }])
    await waitFor(() => expect(entry()).toHaveTextContent('Papierkorb2'))
    await user.click(await screen.findByRole('button', { name: 'Papierkorb leeren…' }))
    await user.click(screen.getByRole('button', { name: 'Ja, Papierkorb leeren' }))
    await waitFor(() => expect(entry()).toHaveTextContent(/^Papierkorb$/))
    expect(screen.getByText('Der Papierkorb ist leer.')).toBeInTheDocument()
  })

  it('zeigt bei leerem Papierkorb keine Zahl', async () => {
    const { entry } = renderWithSidebar([])
    await screen.findByText('Der Papierkorb ist leer.')
    expect(entry()).toHaveTextContent(/^Papierkorb$/)
  })
})

describe('Papierkorb-Bereich (F8)', () => {
  it('zeigt gelöschte Bewerbungen mit Umfang und Restzeit', async () => {
    renderTrash()
    expect(await screen.findByText('Muster GmbH (Entwickler)')).toBeInTheDocument()
    expect(screen.getByText('2 Aktivitäten, 1 Dokument')).toBeInTheDocument()
    expect(screen.getByText('noch 13 Tage')).toBeInTheDocument()
    expect(screen.getByText(/30 Tage mit ihren Aktivitäten/)).toBeInTheDocument()
  })

  it('zeigt den leeren Papierkorb', async () => {
    renderTrash({ listTrash: vi.fn(async () => ({ retentionDays: 30, items: [] })) })
    expect(await screen.findByText('Der Papierkorb ist leer.')).toBeInTheDocument()
  })

  it('stellt wieder her, lädt neu und meldet es', async () => {
    const { api, user, toast } = renderTrash()
    await user.click(await screen.findByRole('button', { name: 'Muster GmbH (Entwickler) wiederherstellen' }))
    await waitFor(() => expect(api.restoreApplication).toHaveBeenCalledWith(7))
    expect(toast).toHaveBeenCalledWith('Bewerbung „Muster GmbH“ wiederhergestellt')
    await waitFor(() => expect(api.listTrash).toHaveBeenCalledTimes(2))
  })

  it('löscht endgültig erst nach Rückfrage', async () => {
    const { api, user } = renderTrash()
    await user.click(await screen.findByRole('button', { name: 'Muster GmbH (Entwickler) endgültig löschen' }))
    expect(api.deleteTrashEntry).not.toHaveBeenCalled()
    expect(screen.getByText(/lässt sich nicht rückgängig machen/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(api.deleteTrashEntry).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Muster GmbH (Entwickler) endgültig löschen' }))
    await user.click(screen.getByRole('button', { name: 'Bewerbung Muster GmbH endgültig löschen' }))
    await waitFor(() => expect(api.deleteTrashEntry).toHaveBeenCalledWith(7))
  })

  it('leert den Papierkorb nach Rückfrage', async () => {
    const { api, user } = renderTrash()
    await user.click(await screen.findByRole('button', { name: 'Papierkorb leeren…' }))
    expect(api.emptyTrash).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Ja, Papierkorb leeren' }))
    await waitFor(() => expect(api.emptyTrash).toHaveBeenCalled())
  })

  it('zeigt einen Fehler beim Wiederherstellen', async () => {
    const { user } = renderTrash({ restoreApplication: vi.fn(async () => ({ changes: 0 })) })
    await user.click(await screen.findByRole('button', { name: 'Muster GmbH (Entwickler) wiederherstellen' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('nicht mehr im Papierkorb')
  })
})

describe('Rückgängig-Toast', () => {
  it('führt die Aktion aus und schließt den Toast', async () => {
    const onClick = vi.fn()
    const onDismiss = vi.fn()
    const toast = createToast('Bewerbung „X“ gelöscht', 'info', { duration: 10000, action: { label: 'Rückgängig', onClick } })
    render(<ToastRegion toasts={[toast]} onDismiss={onDismiss} />)
    await userEvent.click(screen.getByRole('button', { name: 'Rückgängig' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onDismiss).toHaveBeenCalledWith(toast.id)
  })

  it('Löschen in der Liste zeigt "Rückgängig" und holt die Bewerbung zurück', async () => {
    const app = {
      id: 7,
      company: 'Muster GmbH',
      role: 'Entwickler',
      status: 'applied',
      applied_at: '2026-01-05',
      tags: [],
      created_at: '2026-01-05T10:00:00.000Z',
    }
    const api = mockApi({
      listApplications: vi.fn(async () => [app]),
      getApplicationDeleteImpact: vi.fn(async () => ({ message: null })),
      deleteApplication: vi.fn(async () => ({ changes: 1, trashed: true })),
      restoreApplication: vi.fn(async () => ({ changes: 1, id: 7 })),
    })
    const user = userEvent.setup()
    const calls = []
    const showToast = vi.fn((message, kind, options) => calls.push({ message, kind, options }))
    render(
      <ToastContext.Provider value={showToast}>
        <DataProvider>
          <ApplicationsPage onBack={() => {}} />
        </DataProvider>
      </ToastContext.Provider>,
    )
    await user.click(await screen.findByRole('button', { name: 'Löschen' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText(/Papierkorb/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Löschen' }))
    await waitFor(() => expect(api.deleteApplication).toHaveBeenCalledWith(7))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0].message).toBe('Bewerbung „Muster GmbH“ gelöscht')
    expect(calls[0].options.duration).toBe(10000)
    expect(calls[0].options.action.label).toBe('Rückgängig')
    await calls[0].options.action.onClick()
    expect(api.restoreApplication).toHaveBeenCalledWith(7)
    expect(calls[1].message).toBe('Bewerbung „Muster GmbH“ wiederhergestellt')
  })
})
