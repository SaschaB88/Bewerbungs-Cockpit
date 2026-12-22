import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { mockApi } from './helpers.jsx'
import App from '../App.jsx'
import { THEME_STORAGE_KEY } from '../../src/theme.mjs'

// Design in den Einstellungen der Datenbank (B2-5).
function setup(settings, extra = {}) {
  const api = mockApi({
    getDeviceSettings: vi.fn(async () => ({ setupDone: true })),
    getSettings: vi.fn(async () => settings),
    updateSettings: vi.fn(async () => ({ changes: 1 })),
    ...extra,
  })
  render(<App />)
  return api
}

describe('Design aus den Einstellungen', () => {
  beforeEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
  })

  it('übernimmt das gespeicherte Design der Datenbank', async () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    const api = setup({ theme: 'light' })
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(api.updateSettings).not.toHaveBeenCalled()
  })

  it('schreibt eine frühere Wahl aus dem localStorage einmalig in die Einstellungen', async () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light')
    const api = setup({ theme: null })
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledWith({ theme: 'light' }))
  })

  it('schreibt nichts, wenn weder Datenbank noch localStorage ein Design kennen', async () => {
    const api = setup({ theme: null })
    await waitFor(() => expect(api.getSettings).toHaveBeenCalled())
    expect(api.updateSettings).not.toHaveBeenCalled()
  })

  it('Menüwahl speichert das Design in den Einstellungen', async () => {
    let listener = null
    const api = setup(
      { theme: null },
      {
        onMenuAction: vi.fn(cb => {
          listener = cb
          return () => {}
        }),
      },
    )
    await waitFor(() => expect(listener).toBeTruthy())
    listener('theme:dark')
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledWith({ theme: 'dark' }))
  })

  it('startet standardmäßig dunkel, auch wenn das System hell ist', async () => {
    const orig = window.matchMedia
    window.matchMedia = vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
    try {
      setup({ theme: null })
      await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'))
    } finally {
      window.matchMedia = orig
    }
  })

  it('läuft auch ohne Einstellungen-Schnittstelle weiter', async () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light')
    mockApi({ getDeviceSettings: vi.fn(async () => ({ setupDone: true })) })
    render(<App />)
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))
  })
})
