import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import DeviceSettingsSection from '../components/DeviceSettingsSection.jsx'

const info = (extra = {}) => ({ autostart: false, closeToTray: false, autostartSupported: true, ...extra })

describe('Einstellungen: Start und Schließen (F10)', () => {
  it('beide Schalter sind standardmäßig aus', async () => {
    mockApi({ getDeviceSettings: vi.fn(async () => info()) })
    renderForm(<DeviceSettingsSection />)
    const autostart = await screen.findByLabelText(/Mit Windows starten/)
    expect(autostart.checked).toBe(false)
    expect(screen.getByLabelText(/Schließen minimiert in den Tray/).checked).toBe(false)
  })

  it('Schalter senden jeweils nur ihre Änderung und melden per Hinweis', async () => {
    const toast = vi.fn()
    const api = mockApi({
      getDeviceSettings: vi.fn(async () => info()),
      updateDeviceSettings: vi.fn(async patch => info(patch)),
    })
    const { user } = renderForm(<DeviceSettingsSection toast={toast} />)
    await user.click(await screen.findByLabelText(/Mit Windows starten/))
    await waitFor(() => expect(api.updateDeviceSettings).toHaveBeenCalledWith({ autostart: true }))
    await waitFor(() => expect(screen.getByLabelText(/Mit Windows starten/).checked).toBe(true))
    expect(toast).toHaveBeenCalledWith('Autostart eingeschaltet')

    await user.click(screen.getByLabelText(/Schließen minimiert in den Tray/))
    await waitFor(() => expect(api.updateDeviceSettings).toHaveBeenCalledWith({ closeToTray: true }))
    await waitFor(() => expect(screen.getByLabelText(/Schließen minimiert in den Tray/).checked).toBe(true))

    await user.click(screen.getByLabelText(/Schließen minimiert in den Tray/))
    await waitFor(() => expect(api.updateDeviceSettings).toHaveBeenLastCalledWith({ closeToTray: false }))
    expect(toast).toHaveBeenLastCalledWith('Schließen beendet jetzt die App')
  })

  it('Autostart ist gesperrt, wenn das System ihn nicht unterstützt', async () => {
    mockApi({ getDeviceSettings: vi.fn(async () => info({ autostartSupported: false })) })
    renderForm(<DeviceSettingsSection />)
    expect((await screen.findByLabelText(/Mit Windows starten/)).disabled).toBe(true)
    expect(screen.getByLabelText(/Schließen minimiert in den Tray/).disabled).toBe(false)
  })

  it('zeigt einen Fehler und lässt den Schalter unverändert', async () => {
    mockApi({
      getDeviceSettings: vi.fn(async () => info()),
      updateDeviceSettings: vi.fn(async () => {
        throw new Error('Autostart nicht möglich')
      }),
    })
    const { user } = renderForm(<DeviceSettingsSection />)
    await user.click(await screen.findByLabelText(/Mit Windows starten/))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByLabelText(/Mit Windows starten/).checked).toBe(false)
  })
})
