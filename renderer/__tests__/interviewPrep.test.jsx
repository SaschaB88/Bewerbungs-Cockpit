import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import NextUpPanel from '../components/NextUpPanel.jsx'
import { ToastContext } from '../appContext.js'

const appointment = (extra = {}) => ({
  key: 'appointment:7:x',
  kind: 'appointment',
  label: 'Termin',
  bucket: 'week',
  day: '2026-11-19',
  when: 'morgen, 10:00 Uhr',
  application_id: 1,
  company: 'Acme',
  role: 'Dev',
  activity_id: 7,
  activity_type: 'interview',
  title: 'Vorstellungsgespräch',
  prep_available: true,
  has_prep: false,
  prep_progress: { done: 0, total: 0 },
  ...extra,
})
const reminders = items => ({ groups: { overdue: [], today: [], week: items, hint: [] }, counts: {}, total: items.length })
const activity = (prep = null) => ({
  id: 7,
  application_id: 1,
  type: 'interview',
  type_label: 'Vorstellungsgespräch',
  date: '2026-11-19T09:00:00.000Z',
  application_company: 'Acme',
  application_role: 'Dev',
  prep,
})

describe('Gesprächsvorbereitung aus "Als Nächstes"', () => {
  it('zeigt den Button nur bei Vorstellungsgesprächen, mit Checklistenstand', async () => {
    mockApi({
      getReminders: vi.fn(async () =>
        reminders([
          appointment({ prep_progress: { done: 1, total: 3 }, has_prep: true }),
          appointment({ key: 'appointment:8:x', activity_id: 8, activity_type: 'assessment', prep_available: false, title: 'Assessment' }),
        ]),
      ),
    })
    renderForm(<NextUpPanel />)
    const btn = await screen.findByRole('button', { name: 'Gesprächsvorbereitung für Acme' })
    expect(btn).toHaveTextContent('Vorbereitung (1/3)')
    expect(screen.getAllByRole('button', { name: /Gesprächsvorbereitung/ })).toHaveLength(1)
  })

  it('öffnet den Dialog, speichert Notizen und Checkliste über updateActivity', async () => {
    const api = mockApi({
      getReminders: vi.fn(async () => reminders([appointment()])),
      listActivities: vi.fn(async () => [activity()]),
    })
    const toast = vi.fn()
    const { user } = renderForm(
      <ToastContext.Provider value={toast}>
        <NextUpPanel />
      </ToastContext.Provider>,
    )
    await user.click(await screen.findByRole('button', { name: 'Gesprächsvorbereitung für Acme' }))
    const dialog = await screen.findByRole('dialog', { name: 'Gesprächsvorbereitung' })
    await within(dialog).findByLabelText('Fragen an die Firma:')
    await user.type(within(dialog).getByLabelText('Fragen an die Firma:'), 'Teamgröße?')
    await user.type(within(dialog).getByLabelText('Gehaltsvorstellung:'), '55k')
    await user.type(within(dialog).getByLabelText('Anfahrt:'), 'Bahn')
    await user.click(within(dialog).getByRole('button', { name: 'Standardpunkte einfügen' }))
    await user.click(within(dialog).getByLabelText('Punkt 2 erledigt'))
    await user.click(within(dialog).getByRole('button', { name: 'Punkt 5 entfernen' }))
    await user.click(within(dialog).getByRole('button', { name: 'Punkt hinzufügen' }))
    await user.type(within(dialog).getByLabelText('Punkt 5'), 'Notizblock')
    await user.click(within(dialog).getByRole('button', { name: 'Vorbereitung speichern' }))
    await waitFor(() => expect(api.updateActivity).toHaveBeenCalled())
    const { id, prep } = api.updateActivity.mock.calls[0][0]
    expect(id).toBe(7)
    expect(prep).toMatchObject({ questions: 'Teamgröße?', salary: '55k', travel: 'Bahn' })
    expect(prep.checklist).toHaveLength(5)
    expect(prep.checklist[1]).toEqual({ text: 'Fragen an die Firma vorbereitet', done: true })
    expect(prep.checklist[4]).toEqual({ text: 'Notizblock', done: false })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Gesprächsvorbereitung' })).toBeNull())
    expect(toast).toHaveBeenCalledWith('Gesprächsvorbereitung gespeichert')
    await waitFor(() => expect(api.getReminders).toHaveBeenCalledTimes(2))
  })

  it('zeigt gespeicherte Werte an und meldet Fehler im Dialog', async () => {
    mockApi({
      getReminders: vi.fn(async () => reminders([appointment({ has_prep: true })])),
      listActivities: vi.fn(async () => [activity({ questions: 'Gehalt?', salary: null, travel: 'Auto', checklist: [{ text: 'CV', done: true }] })]),
      updateActivity: vi.fn(async () => {
        throw new Error('Speichern fehlgeschlagen')
      }),
    })
    const { user } = renderForm(<NextUpPanel />)
    await user.click(await screen.findByRole('button', { name: 'Gesprächsvorbereitung für Acme' }))
    const dialog = await screen.findByRole('dialog', { name: 'Gesprächsvorbereitung' })
    expect(await within(dialog).findByLabelText('Fragen an die Firma:')).toHaveValue('Gehalt?')
    expect(within(dialog).getByLabelText('Anfahrt:')).toHaveValue('Auto')
    expect(within(dialog).getByLabelText('Punkt 1 erledigt')).toBeChecked()
    await user.click(within(dialog).getByRole('button', { name: 'Vorbereitung speichern' }))
    expect(await within(dialog).findByText(/Speichern fehlgeschlagen/)).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Gesprächsvorbereitung' })).toBeInTheDocument()
  })
})
