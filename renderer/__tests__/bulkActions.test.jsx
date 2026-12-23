import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataProvider } from '../DataStore.jsx'
import { ToastContext } from '../appContext.js'
import ApplicationsPage from '../pages/ApplicationsPage.jsx'
import { mockApi } from './helpers.jsx'

const apps = [
  { id: 1, company: 'Alpha GmbH', role: 'Dev', status: 'applied', applied_at: '2026-11-01', tags: [], created_at: '2026-11-01T10:00:00.000Z' },
  { id: 2, company: 'Beta AG', role: 'Ops', status: 'applied', applied_at: '2026-11-02', tags: ['remote'], created_at: '2026-11-02T10:00:00.000Z' },
  { id: 3, company: 'Gamma KG', role: 'QA', status: 'rejected', applied_at: '2026-11-03', tags: [], created_at: '2026-11-03T10:00:00.000Z' },
]

function setup(overrides = {}) {
  sessionStorage.clear()
  const api = mockApi({
    listApplications: vi.fn(async () => apps),
    listTags: vi.fn(async () => [{ id: 1, name: 'remote', count: 1 }]),
    bulkUpdateApplications: vi.fn(async ({ ids }) => ({ changes: ids.length, skipped: 0, total: ids.length })),
    ...overrides,
  })
  const user = userEvent.setup()
  const toasts = []
  const showToast = vi.fn((message, kind, options) => toasts.push({ message, kind, options }))
  render(
    <ToastContext.Provider value={showToast}>
      <DataProvider>
        <ApplicationsPage onBack={() => {}} />
      </DataProvider>
    </ToastContext.Provider>,
  )
  return { api, user, toasts }
}

const rowBox = name => screen.findByRole('checkbox', { name: new RegExp(`${name}.*auswählen`) })

describe('Sammelaktionen in der Liste (F9)', () => {
  it('archiviert beim Setzen eines Endstands mit und nimmt nur das Archivieren zurück', async () => {
    const { api, user, toasts } = setup()
    await user.click(await rowBox('Alpha GmbH'))
    const bar = screen.getByRole('region', { name: 'Sammelaktionen' })
    const select = within(bar).getByLabelText('Neuer Status für die Auswahl')
    await within(bar).findByRole('option', { name: 'Absage erhalten' })
    await user.selectOptions(select, 'applied')
    expect(within(bar).queryByRole('checkbox', { name: 'Auch archivieren' })).not.toBeInTheDocument()
    await user.selectOptions(select, 'rejected')
    await user.click(within(bar).getByRole('checkbox', { name: 'Auch archivieren' }))
    await user.click(within(bar).getByRole('button', { name: 'Status setzen' }))
    await waitFor(() =>
      expect(api.bulkUpdateApplications).toHaveBeenCalledWith({
        ids: [1],
        change: { status: 'rejected', status_changed_at: expect.any(String), archive: true },
      }),
    )
    await waitFor(() => expect(toasts[0]?.message).toBe('Status von 1 Bewerbung auf „Absage erhalten“ gesetzt und archiviert'))
    await toasts[0].options.action.onClick()
    expect(api.bulkUpdateApplications).toHaveBeenLastCalledWith({ ids: [1], change: { archived: false } })
  })

  it('zeigt die Leiste erst bei einer Auswahl und zählt mit', async () => {
    const { user } = setup()
    await user.click(await rowBox('Alpha GmbH'))
    const bar = screen.getByRole('region', { name: 'Sammelaktionen' })
    expect(within(bar).getByText('1 Bewerbung ausgewählt')).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: /Beta AG.*auswählen/ }))
    expect(within(bar).getByText('2 Bewerbungen ausgewählt')).toBeInTheDocument()
    await user.click(within(bar).getByRole('button', { name: 'Auswahl aufheben' }))
    expect(screen.queryByRole('region', { name: 'Sammelaktionen' })).not.toBeInTheDocument()
  })

  it('"Alle auswählen" wählt alle sichtbaren und ist teilweise gesetzt bei Einzelauswahl', async () => {
    const { user } = setup()
    await user.click(await rowBox('Alpha GmbH'))
    const all = screen.getByRole('checkbox', { name: 'Alle sichtbaren Bewerbungen auswählen' })
    expect(all.indeterminate).toBe(true)
    await user.click(all)
    expect(screen.getByText('3 Bewerbungen ausgewählt')).toBeInTheDocument()
    expect(all.checked).toBe(true)
    await user.click(all)
    expect(screen.queryByRole('region', { name: 'Sammelaktionen' })).not.toBeInTheDocument()
  })

  it('wirkt nur auf sichtbare Zeilen, wenn gefiltert wird', async () => {
    const { user } = setup()
    await user.click(await rowBox('Alpha GmbH'))
    await user.click(screen.getByRole('checkbox', { name: /Beta AG.*auswählen/ }))
    await user.type(screen.getByLabelText('Suche'), 'Beta')
    const bar = screen.getByRole('region', { name: 'Sammelaktionen' })
    expect(within(bar).getByText('1 Bewerbung ausgewählt')).toBeInTheDocument()
  })

  it('archiviert die Auswahl und bietet Rückgängig an', async () => {
    const { api, user, toasts } = setup()
    await user.click(await screen.findByRole('checkbox', { name: 'Alle sichtbaren Bewerbungen auswählen' }))
    await user.click(screen.getByRole('button', { name: 'Archivieren' }))
    await waitFor(() => expect(api.bulkUpdateApplications).toHaveBeenCalledWith({ ids: [3, 2, 1], change: { archived: true } }))
    expect(toasts[0].message).toBe('3 Bewerbungen archiviert')
    expect(toasts[0].options.action.label).toBe('Rückgängig')
    expect(screen.queryByRole('region', { name: 'Sammelaktionen' })).not.toBeInTheDocument()
    await toasts[0].options.action.onClick()
    expect(api.bulkUpdateApplications).toHaveBeenLastCalledWith({ ids: [3, 2, 1], change: { archived: false } })
  })

  it('setzt den Status mit Datum', async () => {
    const { api, user, toasts } = setup()
    await user.click(await rowBox('Alpha GmbH'))
    await user.click(screen.getByRole('checkbox', { name: /Beta AG.*auswählen/ }))
    const bar = screen.getByRole('region', { name: 'Sammelaktionen' })
    const submit = within(bar).getByRole('button', { name: 'Status setzen' })
    expect(submit).toBeDisabled()
    await user.selectOptions(within(bar).getByLabelText('Neuer Status für die Auswahl'), 'rejected')
    await user.click(submit)
    await waitFor(() => expect(api.bulkUpdateApplications).toHaveBeenCalledTimes(1))
    const arg = api.bulkUpdateApplications.mock.calls[0][0]
    expect(arg.ids.sort()).toEqual([1, 2])
    expect(arg.change.status).toBe('rejected')
    expect(arg.change.status_changed_at).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(toasts[0].message).toBe('Status von 2 Bewerbungen auf „Absage erhalten“ gesetzt')
  })

  it('fügt einen Tag hinzu', async () => {
    const { api, user, toasts } = setup()
    await user.click(await rowBox('Alpha GmbH'))
    const bar = screen.getByRole('region', { name: 'Sammelaktionen' })
    await user.type(within(bar).getByLabelText('Tag für die Auswahl'), 'Wunschfirma')
    await user.click(within(bar).getByRole('button', { name: 'Tag hinzufügen' }))
    await waitFor(() => expect(api.bulkUpdateApplications).toHaveBeenCalledWith({ ids: [1], change: { add_tag: 'Wunschfirma' } }))
    expect(toasts[0].message).toBe('Tag „Wunschfirma“ zu 1 Bewerbung hinzugefügt')
  })

  it('zeigt einen Fehler und behält die Auswahl', async () => {
    const { user } = setup({
      bulkUpdateApplications: vi.fn(async () => {
        throw new Error('Voll GmbH: Höchstens 20 Tags je Bewerbung.')
      }),
    })
    await user.click(await rowBox('Alpha GmbH'))
    const bar = screen.getByRole('region', { name: 'Sammelaktionen' })
    await user.type(within(bar).getByLabelText('Tag für die Auswahl'), 'x')
    await user.click(within(bar).getByRole('button', { name: 'Tag hinzufügen' }))
    expect(await within(bar).findByRole('alert')).toHaveTextContent('Höchstens 20 Tags')
    expect(within(bar).getByText('1 Bewerbung ausgewählt')).toBeInTheDocument()
  })
})
