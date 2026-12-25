import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import { ToastContext } from '../appContext.js'
import ExpensesPage from '../pages/ExpensesPage.jsx'
import NextUpPanel from '../components/NextUpPanel.jsx'
import ActivityForm from '../forms/ActivityForm.jsx'

const applications = [{ id: 1, company: 'Alpha', role: 'Koch' }]
const travel = {
  id: 2,
  date: '2026-12-10',
  kind: 'travel',
  amount_cents: 1200,
  description: 'Bahn',
  claim_status: 'requested',
  application_id: 1,
  application_label: 'Alpha (Koch)',
  application_deleted: false,
}
const photo = {
  id: 1,
  date: '2026-11-05',
  kind: 'photo',
  amount_cents: 2490,
  description: null,
  claim_status: 'open',
  application_id: 5,
  application_label: 'Beta',
  application_deleted: true,
}

function setup(overrides = {}) {
  const toast = vi.fn()
  const api = mockApi({
    listApplications: vi.fn(async () => applications),
    listExpenses: vi.fn(async () => [travel, photo]),
    createExpense: vi.fn(async () => ({ id: 3 })),
    updateExpense: vi.fn(async () => ({ changes: 1 })),
    deleteExpense: vi.fn(async () => ({ changes: 1 })),
    exportExpenses: vi.fn(async () => ({ ok: true, path: 'C:\\kosten.pdf', count: 1 })),
    ...overrides,
  })
  const withToast = ui => <ToastContext.Provider value={toast}>{ui}</ToastContext.Provider>
  return { api, toast, show: ui => renderForm(withToast(ui)) }
}

describe('Bewerbungskosten (N2)', () => {
  it('erfasst Kosten und prüft den Betrag', async () => {
    const { api, toast, show } = setup({ listExpenses: vi.fn(async () => []) })
    const { user } = show(<ExpensesPage />)
    await user.click(await screen.findByRole('button', { name: 'Erste Kosten erfassen' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Kosten erfassen' }))
    await user.selectOptions(dialog.getByLabelText('Art*:'), 'travel')
    await user.type(dialog.getByLabelText('Betrag in Euro*:'), 'viel')
    await user.selectOptions(dialog.getByLabelText('Bewerbung:'), '1')
    await user.click(dialog.getByRole('button', { name: 'Kosten speichern' }))
    expect(await dialog.findByText(/gültigen Betrag/)).toBeInTheDocument()
    expect(api.createExpense).not.toHaveBeenCalled()

    await user.clear(dialog.getByLabelText('Betrag in Euro*:'))
    await user.type(dialog.getByLabelText('Betrag in Euro*:'), '12,50')
    await user.click(dialog.getByRole('button', { name: 'Kosten speichern' }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Kosten gespeichert'))
    expect(api.createExpense.mock.calls[0][0]).toMatchObject({ kind: 'travel', amount_cents: 1250, application_id: 1, claim_status: 'open' })
    await waitFor(() => expect(api.listExpenses).toHaveBeenCalledTimes(2))
  })

  it('filtert, summiert und exportiert genau die Auswahl', async () => {
    const { api, toast, show } = setup()
    const { user } = show(<ExpensesPage />)
    expect(await screen.findByText('Summe: 36,90 €')).toBeInTheDocument()
    expect(screen.getByText('Beta (gelöscht)')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Erstattung:'), 'requested')
    expect(screen.getByText('Summe: 12,00 €')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Liste als PDF' }))
    expect(api.exportExpenses).toHaveBeenCalledWith({ from: '', to: '', status: 'requested' })
    await waitFor(() => expect(toast).toHaveBeenCalledWith('1 Eintrag gespeichert unter C:\\kosten.pdf'))
    await user.selectOptions(screen.getByLabelText('Erstattung:'), 'rejected')
    expect(screen.getByRole('button', { name: 'Liste als PDF' })).toBeDisabled()
  })

  it('ändert den Stand in der Tabelle, bearbeitet und löscht', async () => {
    const { api, show } = setup()
    const { user } = show(<ExpensesPage />)
    await user.selectOptions(await screen.findByLabelText('Erstattung für Fahrt zum Gespräch vom 10.12.2026'), 'reimbursed')
    expect(api.updateExpense).toHaveBeenCalledWith({ id: 2, claim_status: 'reimbursed' })

    await user.click(screen.getByRole('button', { name: 'Bewerbungsfotos vom 05.11.2026 bearbeiten' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Kosten bearbeiten' }))
    expect(dialog.getByLabelText('Betrag in Euro*:')).toHaveValue('24,90')
    expect(dialog.getByLabelText('Bewerbung:')).toHaveValue('5')
    await user.click(dialog.getByRole('button', { name: 'Kosten speichern' }))
    await waitFor(() => expect(api.updateExpense.mock.calls.at(-1)[0]).toMatchObject({ id: 1, amount_cents: 2490, application_id: 5 }))

    await user.click(await screen.findByRole('button', { name: 'Bewerbungsfotos vom 05.11.2026 löschen' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' }))
    expect(api.deleteExpense).toHaveBeenCalledWith(1)
  })

  it('zeigt Fehler des Main-Prozesses', async () => {
    const { show } = setup({
      exportExpenses: vi.fn(async () => {
        throw new Error('Datei gesperrt')
      }),
    })
    const { user } = show(<ExpensesPage />)
    await user.click(await screen.findByRole('button', { name: 'Liste als PDF' }))
    expect(await screen.findByText('Datei gesperrt')).toBeInTheDocument()
  })
})

describe('Antrag auf Reisekosten (N2)', () => {
  const item = {
    key: 'cost_request:7',
    kind: 'cost_request',
    label: 'Reisekosten beantragen',
    bucket: 'request',
    day: '2027-01-20',
    when: 'in 26 Tagen',
    application_id: 1,
    activity_id: 7,
    company: 'Alpha',
    title: 'Vorstellungsgespräch',
  }

  it('lässt sich in „Als Nächstes“ vermerken und rückgängig machen', async () => {
    const { api, toast, show } = setup({
      getReminders: vi.fn(async () => ({ groups: { overdue: [], today: [], request: [item], week: [], hint: [] }, total: 1, upcomingDays: 7 })),
    })
    const { user } = show(<NextUpPanel />)
    expect(await screen.findByText('Vor dem Termin beantragen')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Beantragt' }))
    expect(api.updateActivity).toHaveBeenLastCalledWith({ id: 7, cost_request: 'requested' })
    await waitFor(() => expect(toast).toHaveBeenCalled())
    const [text, , options] = toast.mock.calls[0]
    expect(text).toBe('Reisekosten für Alpha als beantragt vermerkt')
    options.action.onClick()
    await waitFor(() => expect(api.updateActivity).toHaveBeenLastCalledWith({ id: 7, cost_request: null }))
  })

  it('steht im Aktivitätsformular nur bei Terminen vor Ort', async () => {
    const { api, show } = setup()
    const { user } = show(<ActivityForm applications={applications} />)
    expect(screen.queryByLabelText('Antrag auf Reisekosten:')).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Art*:'), 'interview')
    await user.selectOptions(screen.getByLabelText('Antrag auf Reisekosten:'), 'not_needed')
    await user.click(screen.getByRole('button', { name: 'Aktivität speichern' }))
    await waitFor(() => expect(api.createActivity.mock.calls[0][0]).toMatchObject({ type: 'interview', cost_request: 'not_needed' }))
  })
})
