import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataProvider } from '../DataStore.jsx'
import { ToastContext } from '../appContext.js'
import ApplicationDetailPanel from '../components/ApplicationDetailPanel.jsx'
import { mockApi } from './helpers.jsx'

const application = {
  id: 7,
  company: 'Muster GmbH',
  role: 'Entwickler',
  status: 'applied',
  applied_at: '2026-01-05',
  archived: false,
  created_at: '2026-01-05T10:00:00.000Z',
  status_history: [],
  proof_submissions: [],
}

function renderDetail({ app = application, leaveRef, ...overrides } = {}) {
  let current = app
  const api = mockApi({
    getApplicationFull: vi.fn(async () => ({ application: current, tags: [{ id: 1, name: 'remote' }], contacts: [], activities: [], documents: [] })),
    getDocumentKinds: vi.fn(async () => []),
    getApplicationDeleteImpact: vi.fn(async () => ({ message: null })),
    deleteApplication: vi.fn(async () => ({ changes: 1, trashed: true })),
    restoreApplication: vi.fn(async () => ({ changes: 1, id: 7 })),
    bulkUpdateApplications: vi.fn(async ({ ids, change }) => {
      current = { ...current, ...change }
      return { changes: ids.length }
    }),
    ...overrides,
  })
  const toasts = []
  const showToast = (message, kind, options) => toasts.push({ message, kind, options })
  const onClose = vi.fn()
  const user = userEvent.setup()
  render(
    <ToastContext.Provider value={showToast}>
      <DataProvider>
        <ApplicationDetailPanel applicationId={7} onClose={onClose} leaveRef={leaveRef} />
      </DataProvider>
    </ToastContext.Provider>,
  )
  const button = name => screen.findByRole('button', { name, exact: true })
  return { api, user, onClose, toasts, button }
}

describe('Aktionen in der Detailansicht (B2-1)', () => {
  it('bearbeitet im Dialog und behält die Tags', async () => {
    const { api, user, onClose, toasts, button } = renderDetail()
    await user.click(await button('Bearbeiten'))
    const dialog = screen.getByRole('dialog', { name: 'Bewerbung bearbeiten' })
    expect(within(dialog).getByLabelText(/^Tags/)).toHaveValue('remote')
    const role = within(dialog).getByLabelText('Rolle:')
    await user.clear(role)
    await user.type(role, 'Architekt')
    await user.click(within(dialog).getByRole('button', { name: 'Änderungen speichern' }))
    await waitFor(() => expect(api.updateApplication).toHaveBeenCalledWith(expect.objectContaining({ id: 7, role: 'Architekt', tags: ['remote'] })))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Bewerbung bearbeiten' })).not.toBeInTheDocument())
    expect(toasts.at(-1).message).toBe('Bewerbung aktualisiert')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('Esc und Klicks im Bearbeiten-Dialog schließen das Panel nicht', async () => {
    const { user, onClose, button } = renderDetail()
    await user.click(await button('Bearbeiten'))
    const dialog = screen.getByRole('dialog', { name: 'Bewerbung bearbeiten' })
    await user.click(within(dialog).getByLabelText('Rolle:'))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Bewerbung bearbeiten' })).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('archiviert, bietet "Rückgängig" an und zeigt danach "Dearchivieren"', async () => {
    const { api, user, onClose, toasts, button } = renderDetail()
    await user.click(await button('Archivieren'))
    expect(api.bulkUpdateApplications).toHaveBeenCalledWith({ ids: [7], change: { archived: true } })
    await button('Dearchivieren')
    expect(toasts[0].message).toBe('1 Bewerbung archiviert')
    expect(toasts[0].options.action.label).toBe('Rückgängig')
    await toasts[0].options.action.onClick()
    await button('Archivieren')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('dearchiviert eine archivierte Bewerbung', async () => {
    const { api, user, button } = renderDetail({ app: { ...application, archived: true } })
    await user.click(await button('Dearchivieren'))
    expect(api.bulkUpdateApplications).toHaveBeenCalledWith({ ids: [7], change: { archived: false } })
  })

  it('zeigt einen Fehler beim Archivieren', async () => {
    const { user, button } = renderDetail({
      bulkUpdateApplications: vi.fn(async () => {
        throw new Error('Speichern fehlgeschlagen')
      }),
    })
    await user.click(await button('Archivieren'))
    expect(await screen.findByText(/Speichern fehlgeschlagen/)).toBeInTheDocument()
  })

  it('löscht erst nach Rückfrage, schließt das Panel und kann es zurücknehmen', async () => {
    const { api, user, onClose, toasts, button } = renderDetail()
    await user.click(await button('Löschen'))
    const dialog = screen.getByRole('alertdialog')
    expect(within(dialog).queryByText(/Nicht gespeicherte Eingaben/)).not.toBeInTheDocument()
    expect(api.deleteApplication).not.toHaveBeenCalled()
    const confirm = within(dialog).getByRole('button', { name: 'Löschen' })
    await waitFor(() => expect(confirm).toBeEnabled())
    await user.click(confirm)
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(api.deleteApplication).toHaveBeenCalledWith(7)
    expect(toasts[0].message).toBe('Bewerbung „Muster GmbH“ gelöscht')
    await toasts[0].options.action.onClick()
    expect(api.restoreApplication).toHaveBeenCalledWith(7)
    expect(toasts[1].message).toBe('Bewerbung „Muster GmbH“ wiederhergestellt')
  })

  it('warnt vor dem Löschen bei nicht gespeicherten Eingaben; Abbrechen behält sie', async () => {
    const { user, onClose, button } = renderDetail()
    await user.click(await button('Kontakt hinzufügen'))
    await user.type(screen.getByLabelText(/^Name/), 'Erika')
    await user.click(await button('Löschen'))
    const dialog = screen.getByRole('alertdialog')
    expect(within(dialog).getByText(/Nicht gespeicherte Eingaben/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Erika')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('warnt auch bei geändertem Anzeigentext', async () => {
    const { user, button } = renderDetail()
    await user.click(await screen.findByRole('button', { name: /Anzeigentext/ }))
    await user.type(screen.getByRole('textbox', { name: 'Anzeigentext' }), 'Wir suchen')
    await user.click(await button('Löschen'))
    expect(within(screen.getByRole('alertdialog')).getByText(/Nicht gespeicherte Eingaben/)).toBeInTheDocument()
  })
})

describe('Warnung vor dem Verwerfen von Eingaben (B2-1)', () => {
  const warning = () => screen.queryByRole('alertdialog', { name: 'Eingaben verwerfen?' })

  async function typeContact(options) {
    const view = renderDetail(options)
    await view.user.click(await view.button('Kontakt hinzufügen'))
    await view.user.type(screen.getByLabelText(/^Name/), 'Erika')
    return view
  }

  it('fragt beim Schließen nach; "Weiter bearbeiten" behält die Eingaben', async () => {
    const { user, onClose, button } = await typeContact()
    await user.click(await button('Detailansicht schließen'))
    expect(warning()).toHaveTextContent('gehen verloren')
    await user.click(screen.getByRole('button', { name: 'Weiter bearbeiten' }))
    expect(warning()).not.toBeInTheDocument()
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Erika')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('schließt erst nach "Verwerfen"', async () => {
    const { user, onClose, button } = await typeContact()
    await user.click(await button('Detailansicht schließen'))
    await user.click(screen.getByRole('button', { name: 'Verwerfen' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('fragt bei Esc nach; ein zweites Esc behält die Eingaben', async () => {
    const { user, onClose } = await typeContact()
    await user.keyboard('{Escape}')
    expect(warning()).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(warning()).not.toBeInTheDocument()
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Erika')
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Verwerfen' }))
    // Esc schließt nur das Formular, das Panel bleibt offen.
    expect(screen.queryByLabelText(/^Name/)).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('fragt vor dem Duplizieren nach', async () => {
    const { user, button } = await typeContact()
    await user.click(await button('Duplizieren'))
    expect(warning()).toBeInTheDocument()
  })

  it('fragt auch beim Verlassen von außen nach (leaveRef)', async () => {
    const leaveRef = { current: null }
    const { user } = await typeContact({ leaveRef })
    const action = vi.fn()
    act(() => leaveRef.current(action))
    expect(action).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Verwerfen' }))
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('schließt ohne Eingaben ohne Rückfrage', async () => {
    const { user, onClose, button } = renderDetail()
    await button('Bearbeiten')
    await user.keyboard('{Escape}')
    expect(warning()).not.toBeInTheDocument()
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
