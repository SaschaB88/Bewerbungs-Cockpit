import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor, act } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import FirstRunSetup from '../components/FirstRunSetup.jsx'

const info = (extra = {}) => ({ autostart: false, closeToTray: false, setupDone: false, autostartSupported: true, ...extra })

describe('Willkommens-Dialog beim ersten Start (F10)', () => {
  it('erscheint beim ersten Start mit beiden Schaltern aus', async () => {
    mockApi({ getDeviceSettings: vi.fn(async () => info()) })
    renderForm(<FirstRunSetup />)
    const dialog = await screen.findByRole('dialog', { name: 'Willkommen: Start und Schließen' })
    expect(dialog).toBeTruthy()
    expect((await screen.findByLabelText(/Mit Windows starten/)).checked).toBe(false)
    expect(screen.getByLabelText(/Schließen minimiert in den Tray/).checked).toBe(false)
  })

  it('erscheint nicht, wenn er schon gesehen wurde', async () => {
    const api = mockApi({ getDeviceSettings: vi.fn(async () => info({ setupDone: true })) })
    renderForm(<FirstRunSetup />)
    await waitFor(() => expect(api.getDeviceSettings).toHaveBeenCalled())
    await new Promise(r => setTimeout(r, 30))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Speichern merkt sich den Dialog und zeigt keinen Hinweis', async () => {
    const api = mockApi({
      getDeviceSettings: vi.fn(async () => info()),
      updateDeviceSettings: vi.fn(async patch => info(patch)),
    })
    const { user } = renderForm(<FirstRunSetup />)
    await screen.findByRole('dialog', { name: 'Willkommen: Start und Schließen' })
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(api.updateDeviceSettings).toHaveBeenCalledWith({ setupDone: true }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('Später entscheiden merkt sich den Dialog und zeigt den Hinweis mit dem Fundort', async () => {
    const api = mockApi({
      getDeviceSettings: vi.fn(async () => info()),
      updateDeviceSettings: vi.fn(async patch => info(patch)),
    })
    const { user } = renderForm(<FirstRunSetup />)
    await screen.findByRole('dialog', { name: 'Willkommen: Start und Schließen' })
    await user.click(screen.getByRole('button', { name: 'Später entscheiden' }))
    const note = await screen.findByRole('dialog', { name: 'Hinweis: Einstellungen' })
    expect(note.textContent).toContain('Einstellungen → Start und Schließen')
    expect(api.updateDeviceSettings).toHaveBeenCalledWith({ setupDone: true })
    await user.click(screen.getByRole('button', { name: 'Verstanden' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('Esc wirkt wie Später entscheiden, auch nach einer Änderung (ohne Verwerfen-Rückfrage)', async () => {
    const api = mockApi({
      getDeviceSettings: vi.fn(async () => info()),
      updateDeviceSettings: vi.fn(async patch => info(patch)),
    })
    const { user } = renderForm(<FirstRunSetup />)
    const box = await screen.findByLabelText(/Schließen minimiert in den Tray/)
    await user.click(box)
    await waitFor(() => expect(api.updateDeviceSettings).toHaveBeenCalledWith({ closeToTray: true }))
    // Der Schalter ist während des Speicherns gesperrt; erst danach wirkt Esc sicher im Dialog.
    await waitFor(() => expect(box.disabled).toBe(false))
    await user.keyboard('{Escape}')
    expect(await screen.findByRole('dialog', { name: 'Hinweis: Einstellungen' })).toBeTruthy()
    expect(screen.queryByText('Änderungen verwerfen?')).toBeNull()
    expect(api.updateDeviceSettings).toHaveBeenCalledWith({ setupDone: true })
  })

  it('Esc wirkt auch, wenn der Schalter noch speichert (Fokus bleibt im Dialog)', async () => {
    let release = () => {}
    const api = mockApi({
      getDeviceSettings: vi.fn(async () => info()),
      updateDeviceSettings: vi.fn(patch =>
        patch.setupDone
          ? Promise.resolve(info(patch))
          : new Promise(res => {
              release = () => res(info(patch))
            }),
      ),
    })
    const { user } = renderForm(<FirstRunSetup />)
    const box = await screen.findByLabelText(/Schließen minimiert in den Tray/)
    await user.click(box)
    await waitFor(() => expect(api.updateDeviceSettings).toHaveBeenCalledWith({ closeToTray: true }))
    act(() => release())
    await waitFor(() => expect(box.disabled).toBe(false))
    expect(document.activeElement).toBe(box)
    await user.keyboard('{Escape}')
    expect(await screen.findByRole('dialog', { name: 'Hinweis: Einstellungen' })).toBeTruthy()
  })

  it('Einstellungen öffnen im Hinweis springt zur Einstellungsseite', async () => {
    mockApi({
      getDeviceSettings: vi.fn(async () => info()),
      updateDeviceSettings: vi.fn(async patch => info(patch)),
    })
    const onOpenSettings = vi.fn()
    const { user } = renderForm(<FirstRunSetup onOpenSettings={onOpenSettings} />)
    await screen.findByRole('dialog', { name: 'Willkommen: Start und Schließen' })
    await user.click(screen.getByRole('button', { name: 'Später entscheiden' }))
    await user.click(await screen.findByRole('button', { name: 'Einstellungen öffnen' }))
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('bei verstecktem Fenster (Start im Hintergrund) erst nach dem Sichtbarwerden', async () => {
    let shown = () => {}
    mockApi({
      getDeviceSettings: vi.fn(async () => info()),
      isWindowVisible: vi.fn(async () => false),
      onWindowShown: vi.fn(cb => {
        shown = cb
        return () => {}
      }),
    })
    renderForm(<FirstRunSetup />)
    await new Promise(r => setTimeout(r, 30))
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => shown())
    expect(await screen.findByRole('dialog', { name: 'Willkommen: Start und Schließen' })).toBeTruthy()
  })

  it('ein Speicherfehler hält niemanden im Dialog fest', async () => {
    const toast = vi.fn()
    mockApi({
      getDeviceSettings: vi.fn(async () => info()),
      updateDeviceSettings: vi.fn(async () => {
        throw new Error('Datei gesperrt')
      }),
    })
    const { user } = renderForm(<FirstRunSetup toast={toast} />)
    await screen.findByRole('dialog', { name: 'Willkommen: Start und Schließen' })
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(toast).toHaveBeenCalledWith(expect.any(String), 'error')
  })
})
