import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataProvider } from '../DataStore.jsx'
import { ToastContext } from '../appContext.js'
import ApplicationsPage from '../pages/ApplicationsPage.jsx'
import { mockApi } from './helpers.jsx'

const base = { status: 'applied', applied_at: '2026-01-05', archived: false, tags: [], created_at: '2026-01-05T10:00:00.000Z' }
const apps = [
  { ...base, id: 1, company: 'Muster GmbH', role: 'Entwickler', source: 'LinkedIn', url: 'https://example.com/stelle' },
  { ...base, id: 2, company: 'Beispiel AG', role: 'Tester', created_at: '2026-01-06T10:00:00.000Z' },
]

async function renderList() {
  let current = apps
  const api = mockApi({
    listApplications: vi.fn(async () => current),
    getReminders: vi.fn(async () => ({
      groups: {},
      total: 0,
      next: { 1: { kind: 'follow_up', label: 'Nachfassen', when: 'fällig seit gestern', bucket: 'overdue', day: '2026-01-19', order: 0 } },
    })),
    bulkUpdateApplications: vi.fn(async ({ ids, change }) => {
      current = current.map(a => (ids.includes(a.id) ? { ...a, ...change } : a))
      return { changes: ids.length }
    }),
  })
  const toasts = []
  const user = userEvent.setup()
  render(
    <ToastContext.Provider value={(message, kind, options) => toasts.push({ message, kind, options })}>
      <DataProvider>
        <ApplicationsPage />
      </DataProvider>
    </ToastContext.Provider>,
  )
  await screen.findByText('Nachfassen')
  const row = name => screen.getByRole('row', { name })
  return { api, user, toasts, row }
}

describe('Tabellenzeile der Bewerbungsliste (B2-2)', () => {
  it('zeigt nächsten Schritt, Fundstelle und das Link-Symbol, aber keinen Löschen-Knopf', async () => {
    const { row } = await renderList()
    expect(screen.getByRole('button', { name: /Nächster Schritt/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Fundstelle/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Erstellt/ })).not.toBeInTheDocument()
    const first = within(row(/Muster GmbH/))
    expect(first.getByText('fällig seit gestern')).toBeInTheDocument()
    expect(first.getByText('LinkedIn')).toBeInTheDocument()
    expect(first.getByRole('link', { name: /Anzeige zu .* öffnen/ })).toHaveAttribute('href', 'https://example.com/stelle')
    expect(within(row(/Beispiel AG/)).queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Löschen/ })).not.toBeInTheDocument()
  })

  it('sortiert nach dem nächsten Schritt', async () => {
    const { user } = await renderList()
    const companies = () => screen.getAllByRole('button', { name: /^Details zu/ }).map(b => b.textContent)
    expect(companies()).toEqual(['Beispiel AG', 'Muster GmbH'])
    await user.click(screen.getByRole('button', { name: /Nächster Schritt/ }))
    expect(companies()).toEqual(['Muster GmbH', 'Beispiel AG'])
  })

  it('archiviert aus der Zeile und nimmt es per "Rückgängig" zurück', async () => {
    const { api, user, toasts, row } = await renderList()
    await user.click(screen.getByRole('checkbox', { name: /Beispiel AG.*auswählen/ }))
    await user.click(within(row(/Muster GmbH/)).getByRole('button', { name: /archivieren$/ }))
    expect(api.bulkUpdateApplications).toHaveBeenCalledWith({ ids: [1], change: { archived: true } })
    await waitFor(() => expect(screen.queryByRole('row', { name: /Muster GmbH/ })).not.toBeInTheDocument())
    // Die Auswahl der anderen Zeile bleibt stehen.
    expect(screen.getByRole('checkbox', { name: /Beispiel AG.*auswählen/ })).toBeChecked()
    expect(toasts[0].message).toBe('1 Bewerbung archiviert')
    await toasts[0].options.action.onClick()
    await waitFor(() => expect(screen.getByRole('row', { name: /Muster GmbH/ })).toBeInTheDocument())
  })
})
