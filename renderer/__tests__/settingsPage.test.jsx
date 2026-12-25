import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import SettingsPage from '../pages/SettingsPage.jsx'

const settings = (extra = {}) => ({
  applicant_name: 'Max Muster',
  customer_number: '123',
  bg_number: null,
  monthly_goal: 5,
  proof_due_day: null,
  follow_up_days: 14,
  no_response_days: 42,
  upcoming_days: 7,
  event_minutes: 60,
  reminders_enabled: true,
  ...extra,
})

const autoBackup = () => ({
  enabled: false,
  folder: null,
  interval: 'daily',
  keep: 7,
  lastSuccessAt: null,
  lastAttemptAt: null,
  lastError: null,
  lastFile: null,
  existing: 0,
})

function setup(overrides = {}) {
  const toast = vi.fn()
  const api = mockApi({
    getSettings: vi.fn(async () => settings()),
    updateSettings: vi.fn(async () => ({ changes: 1 })),
    getAutoBackup: vi.fn(async () => autoBackup()),
    getDeviceSettings: vi.fn(async () => ({ autostart: false, closeToTray: false, autostartSupported: true })),
    ...overrides,
  })
  const utils = renderForm(<SettingsPage toast={toast} />)
  return { api, toast, ...utils }
}

describe('Einstellungsseite', () => {
  it('zeigt gespeicherte Werte und Voreinstellungen', async () => {
    setup()
    expect((await screen.findByLabelText('Name:')).value).toBe('Max Muster')
    await waitFor(() => expect(screen.getByLabelText('Kundennummer:').value).toBe('123'))
    expect(screen.getByLabelText('BG-Nummer:').value).toBe('')
    expect(screen.getByLabelText(/Monatsziel/).value).toBe('5')
    expect(screen.getByLabelText(/„Nachfassen\?“ nach/).value).toBe('14')
    expect(screen.getByLabelText(/„Keine Rückmeldung\?“ nach/).value).toBe('42')
    expect(screen.getByLabelText(/„Als Nächstes“ zeigt/).value).toBe('7')
    expect(screen.getByLabelText(/Dauer eines Kalendertermins/).value).toBe('60')
    expect(screen.getByLabelText(/Desktop-Benachrichtigungen/).checked).toBe(true)
    expect(screen.getByLabelText('Darstellung:')).toBeTruthy()
    expect(await screen.findByText('Noch kein Ordner gewählt')).toBeTruthy()
  })

  it('speichert Name und Nummern', async () => {
    const { api, toast, user } = setup()
    const name = await screen.findByLabelText('Name:')
    await waitFor(() => expect(name.value).toBe('Max Muster'))
    await user.clear(name)
    await user.type(name, 'Erika Beispiel')
    await user.click(screen.getByRole('button', { name: 'Angaben speichern' }))
    await waitFor(() =>
      expect(api.updateSettings).toHaveBeenCalledWith({
        applicant_name: 'Erika Beispiel',
        customer_number: '123',
        bg_number: '',
      }),
    )
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Angaben gespeichert'))
  })

  it('speichert Schwellenwerte, Abgabetermin und den Schalter für Erinnerungen', async () => {
    const { api, toast, user } = setup()
    const days = await screen.findByLabelText(/„Nachfassen\?“ nach/)
    await waitFor(() => expect(days.value).toBe('14'))
    await user.clear(days)
    await user.type(days, '10')
    await user.type(screen.getByLabelText(/Nachweis abgeben jeden Monat am/), '5')
    await user.click(screen.getByLabelText(/Desktop-Benachrichtigungen/))
    await user.click(screen.getByLabelText(/Antrag auf Reisekosten erinnern/))
    await user.click(screen.getByRole('button', { name: 'Einstellungen speichern' }))
    await waitFor(() =>
      expect(api.updateSettings).toHaveBeenCalledWith({
        monthly_goal: '5',
        proof_due_day: '5',
        follow_up_days: '10',
        no_response_days: '42',
        upcoming_days: '7',
        event_minutes: '60',
        reminders_enabled: false,
        cost_reminders_enabled: false,
      }),
    )
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Einstellungen gespeichert'))
  })

  it('zeigt eine Fehlermeldung des Main-Prozesses', async () => {
    const { user } = setup({
      updateSettings: vi.fn(async () => {
        throw new Error('Nachfassen nach (Tage): Bitte eine ganze Zahl zwischen 1 und 365 eingeben.')
      }),
    })
    const days = await screen.findByLabelText(/„Nachfassen\?“ nach/)
    await waitFor(() => expect(days.value).toBe('14'))
    await user.clear(days)
    await user.click(screen.getByRole('button', { name: 'Einstellungen speichern' }))
    expect((await screen.findByRole('alert')).textContent).toContain('zwischen 1 und 365')
  })

  it('„Voreinstellungen für Fristen laden“ setzt die Werte zurück, ohne zu speichern', async () => {
    const { api, user } = setup({ getSettings: vi.fn(async () => settings({ follow_up_days: 30, event_minutes: 90 })) })
    const days = await screen.findByLabelText(/„Nachfassen\?“ nach/)
    await waitFor(() => expect(days.value).toBe('30'))
    await user.click(screen.getByRole('button', { name: 'Voreinstellungen für Fristen laden' }))
    expect(days.value).toBe('14')
    expect(screen.getByLabelText(/Dauer eines Kalendertermins/).value).toBe('60')
    expect(api.updateSettings).not.toHaveBeenCalled()
  })

  it('Design wählen ändert das Theme und die Seitenleiste bleibt synchron', async () => {
    const { api, user } = setup()
    const select = await screen.findByLabelText('Darstellung:')
    await user.selectOptions(select, 'light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem('bewerbungs-cockpit.theme')).toBe('light')
    expect(api.updateSettings).toHaveBeenCalledWith({ theme: 'light' })
  })

  it('lehnt „Nachfassen?“ ab, wenn es nicht kleiner als „Keine Rückmeldung?“ ist', async () => {
    const { api, user } = setup()
    const days = await screen.findByLabelText(/„Nachfassen\?“ nach/)
    await waitFor(() => expect(days.value).toBe('14'))
    await user.clear(days)
    await user.type(days, '42')
    await user.click(screen.getByRole('button', { name: 'Einstellungen speichern' }))
    expect((await screen.findByRole('alert')).textContent).toContain('kleiner')
    expect(api.updateSettings).not.toHaveBeenCalled()
  })
})
