import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor, act } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import UpdateSection from '../components/UpdateSection.jsx'
import UpdateNotice from '../components/UpdateNotice.jsx'

const device = (extra = {}) => ({ autostart: false, closeToTray: false, autoUpdate: true, autostartSupported: true, ...extra })
const state = (extra = {}) => ({ status: 'idle', reason: null, currentVersion: '0.6.0', version: null, percent: 0, error: null, ...extra })

// Mock der Preload-Brücke samt Ereignis: emit() simuliert eine Meldung des Hauptprozesses.
function setup(initial, overrides = {}) {
  let listener = null
  let shownListener = null
  const api = mockApi({
    getDeviceSettings: vi.fn(async () => device()),
    updateDeviceSettings: vi.fn(async patch => device(patch)),
    getUpdateState: vi.fn(async () => initial),
    checkForUpdates: vi.fn(async () => initial),
    installUpdate: vi.fn(async () => ({ ok: true })),
    onUpdateState: vi.fn(cb => {
      listener = cb
      return () => {
        listener = null
      }
    }),
    onWindowShown: vi.fn(cb => {
      shownListener = cb
      return () => {
        shownListener = null
      }
    }),
    ...overrides,
  })
  return {
    api,
    emit: s =>
      act(() => {
        listener && listener(s)
      }),
    shown: () =>
      act(() => {
        shownListener && shownListener()
      }),
  }
}

describe('Einstellungen: Updates (F14)', () => {
  it('Schalter ist standardmäßig an und zeigt die installierte Version', async () => {
    setup(state({ status: 'uptodate' }))
    renderForm(<UpdateSection />)
    const box = await screen.findByLabelText(/Beim Start nach Updates suchen/)
    expect(box.checked).toBe(true)
    expect(screen.getByText(/Installierte Version: 0\.6\.0/)).toBeTruthy()
    expect(screen.getByText('Die App ist auf dem neuesten Stand.')).toBeTruthy()
  })

  it('Ausschalten sendet nur autoUpdate und meldet per Hinweis', async () => {
    const toast = vi.fn()
    const api = setup(state()).api
    const { user } = renderForm(<UpdateSection toast={toast} />)
    await user.click(await screen.findByLabelText(/Beim Start nach Updates suchen/))
    await waitFor(() => expect(api.updateDeviceSettings).toHaveBeenCalledWith({ autoUpdate: false }))
    await waitFor(() => expect(screen.getByLabelText(/Beim Start nach Updates suchen/).checked).toBe(false))
    expect(toast).toHaveBeenCalledWith('Update-Suche beim Start ausgeschaltet')
  })

  it('"Jetzt nach Updates suchen" fragt den Hauptprozess und zeigt den Zustand', async () => {
    const { api, emit } = setup(state())
    const { user } = renderForm(<UpdateSection />)
    await user.click(await screen.findByRole('button', { name: 'Jetzt nach Updates suchen' }))
    expect(api.checkForUpdates).toHaveBeenCalledTimes(1)
    await emit(state({ status: 'checking' }))
    expect(screen.getByText('Suche nach Updates …')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Jetzt nach Updates suchen' }).disabled).toBe(true)
    await emit(state({ status: 'downloading', version: '0.7.0', percent: 40 }))
    expect(screen.getByText(/Version 0\.7\.0 wird geladen \(40 %\)/)).toBeTruthy()
  })

  it('fertiges Update: Neustart-Knopf ruft installUpdate', async () => {
    const { api } = setup(state({ status: 'ready', version: '0.7.0', percent: 100 }))
    const { user } = renderForm(<UpdateSection />)
    await user.click(await screen.findByRole('button', { name: 'Jetzt neu starten' }))
    expect(api.installUpdate).toHaveBeenCalledTimes(1)
  })

  it('Fehler nach manueller Prüfung wird angezeigt', async () => {
    setup(state({ status: 'error', error: 'getaddrinfo ENOTFOUND github.com' }))
    renderForm(<UpdateSection />)
    expect(await screen.findByText(/Die Suche ist fehlgeschlagen: getaddrinfo ENOTFOUND github.com/)).toBeTruthy()
  })

  it('ZIP-Version: Hinweis auf den Installer, Schalter gesperrt, kein Prüfen-Knopf', async () => {
    setup(state({ status: 'unsupported', reason: 'not-installed' }))
    renderForm(<UpdateSection />)
    expect(await screen.findByText(/entpackte ZIP-Version/)).toBeTruthy()
    expect(screen.getByLabelText(/Beim Start nach Updates suchen/).disabled).toBe(true)
    expect(screen.queryByRole('button', { name: 'Jetzt nach Updates suchen' })).toBeNull()
  })

  it('Entwicklungslauf: erklärt, dass nicht gesucht wird', async () => {
    setup(state({ status: 'unsupported', reason: 'dev' }))
    renderForm(<UpdateSection />)
    expect(await screen.findByText(/Im Entwicklungslauf wird nicht nach Updates gesucht/)).toBeTruthy()
  })

  it('ohne Update-Brücke (kein getUpdateState) bleibt der Abschnitt leer', async () => {
    mockApi({ getDeviceSettings: vi.fn(async () => device()) })
    const { container } = renderForm(<UpdateSection />)
    await new Promise(r => setTimeout(r, 20))
    expect(container.querySelector('#updates-title')).toBeNull()
  })
})

describe('Update-Hinweis (F14)', () => {
  it('meldet ein fertiges Update einmal mit "Jetzt neu starten"', async () => {
    const toast = vi.fn()
    const { api, emit } = setup(state({ status: 'checking' }))
    renderForm(<UpdateNotice toast={toast} />)
    await waitFor(() => expect(api.getUpdateState).toHaveBeenCalled())
    expect(toast).not.toHaveBeenCalled()

    await emit(state({ status: 'ready', version: '0.7.0', percent: 100 }))
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
    const [message, kind, options] = toast.mock.calls[0]
    expect(message).toMatch(/Neue Version 0\.7\.0 ist bereit/)
    expect(kind).toBe('info')
    expect(options.action.label).toBe('Jetzt neu starten')
    options.action.onClick()
    expect(api.installUpdate).toHaveBeenCalledTimes(1)

    // Gleicher Zustand noch einmal: kein zweiter Hinweis.
    await emit(state({ status: 'ready', version: '0.7.0', percent: 100 }))
    expect(toast).toHaveBeenCalledTimes(1)
  })

  it('zeigt den Hinweis erneut, wenn das Fenster nach einem Start im Hintergrund sichtbar wird', async () => {
    const toast = vi.fn()
    const { shown } = setup(state({ status: 'ready', version: '0.7.0' }))
    renderForm(<UpdateNotice toast={toast} />)
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
    await shown()
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(2))
  })

  it('kein Hinweis bei Fehler, aktuellem Stand oder nicht unterstützt', async () => {
    const toast = vi.fn()
    const { api, emit } = setup(state({ status: 'unsupported', reason: 'dev' }))
    renderForm(<UpdateNotice toast={toast} />)
    await waitFor(() => expect(api.getUpdateState).toHaveBeenCalled())
    await emit(state({ status: 'error', error: 'offline' }))
    await emit(state({ status: 'uptodate' }))
    expect(toast).not.toHaveBeenCalled()
  })
})
