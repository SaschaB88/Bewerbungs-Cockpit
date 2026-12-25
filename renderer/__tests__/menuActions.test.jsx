import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act, waitFor } from '@testing-library/react'
import { mockApi } from './helpers.jsx'
import App from '../App.jsx'
import { THEME_STORAGE_KEY } from '../../src/theme.mjs'

// Aktionen aus dem Anwendungsmenü des Main-Prozesses (B2-4).
function setup() {
  let listener = null
  const off = vi.fn()
  mockApi({
    getDeviceSettings: vi.fn(async () => ({ setupDone: true })),
    onMenuAction: vi.fn(cb => {
      listener = cb
      return off
    }),
  })
  const { unmount } = render(<App />)
  return {
    emit: a =>
      act(() => {
        listener && listener(a)
      }),
    off,
    unmount,
  }
}

describe('Anwendungsmenü: Aktionen in der Oberfläche', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('"Neue Bewerbung" öffnet den Dialog', async () => {
    const { emit } = setup()
    emit('new-application')
    expect(await screen.findByRole('dialog')).toBeTruthy()
  })

  it('"Datensicherung", "Einstellungen" und "Kurzanleitung" wechseln die Seite', async () => {
    const { emit } = setup()
    emit('open-data')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Datensicherung' }).getAttribute('aria-current')).toBe('page'))
    emit('open-settings')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Einstellungen' }).getAttribute('aria-current')).toBe('page'))
    emit('open-help')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Hilfe' }).getAttribute('aria-current')).toBe('page'))
  })

  it('"Bewerbungen durchsuchen" öffnet die Liste', async () => {
    const { emit } = setup()
    emit('search')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Bewerbungen' }).getAttribute('aria-current')).toBe('page'))
  })

  it('Design-Einträge setzen und speichern das Design', async () => {
    const { emit } = setup()
    emit('theme:light')
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    emit('theme:dark')
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'))
  })

  it('unbekannte Aktionen und Designwerte werden ignoriert', async () => {
    const { emit } = setup()
    emit('theme:neon')
    emit('format-c')
    emit(42)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
  })

  it('meldet den Listener beim Schließen ab', () => {
    const { off, unmount } = setup()
    expect(off).not.toHaveBeenCalled()
    unmount()
    expect(off).toHaveBeenCalled()
  })
})
