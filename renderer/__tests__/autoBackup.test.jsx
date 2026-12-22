import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import AutoBackupSection from '../components/AutoBackupSection.jsx'

const info = (extra = {}) => ({
  enabled: false,
  folder: null,
  interval: 'daily',
  keep: 7,
  lastSuccessAt: null,
  lastAttemptAt: null,
  lastError: null,
  lastFile: null,
  existing: 0,
  ...extra,
})

describe('Einstellungen: automatische Sicherung', () => {
  it('ohne Ordner ist Einschalten und „Jetzt sichern“ gesperrt', async () => {
    mockApi({ getAutoBackup: vi.fn(async () => info()) })
    renderForm(<AutoBackupSection />)
    expect(await screen.findByText('Noch kein Ordner gewählt')).toBeTruthy()
    expect(screen.getByRole('checkbox').disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Jetzt sichern' }).disabled).toBe(true)
    expect(screen.getByText('Noch keine automatische Sicherung erstellt.')).toBeTruthy()
  })

  it('Ordner wählen, Intervall ändern, Anzahl ändern und einschalten', async () => {
    const api = mockApi({
      getAutoBackup: vi.fn(async () => info({ folder: 'D:\\Sicherung' })),
      chooseAutoBackupFolder: vi.fn(async () => ({ ok: true, ...info({ folder: 'E:\\Stick' }) })),
      updateAutoBackup: vi.fn(async patch => info({ folder: 'D:\\Sicherung', ...patch })),
    })
    const { user } = renderForm(<AutoBackupSection />)
    await screen.findByText('D:\\Sicherung')

    await user.click(screen.getByRole('button', { name: 'Ordner ändern…' }))
    await screen.findByText('E:\\Stick')

    await user.selectOptions(screen.getByLabelText('Intervall:'), 'weekly')
    await waitFor(() => expect(api.updateAutoBackup).toHaveBeenCalledWith({ interval: 'weekly' }))

    const keep = screen.getByLabelText('Aufzubewahrende Stände:')
    await user.clear(keep)
    await user.type(keep, '3')
    await user.tab()
    await waitFor(() => expect(api.updateAutoBackup).toHaveBeenCalledWith({ keep: '3' }))

    await user.click(screen.getByRole('checkbox'))
    await waitFor(() => expect(api.updateAutoBackup).toHaveBeenCalledWith({ enabled: true }))
  })

  it('zeigt die letzte erfolgreiche Sicherung und den Fehler bei nicht erreichbarem Ordner', async () => {
    mockApi({
      getAutoBackup: vi.fn(async () =>
        info({
          enabled: true,
          folder: 'F:\\NAS',
          existing: 4,
          lastSuccessAt: '2026-03-01T10:00:00.000Z',
          lastAttemptAt: '2026-03-02T10:00:00.000Z',
          lastError: 'Der Zielordner ist nicht erreichbar (nicht vorhanden oder Laufwerk nicht angeschlossen).',
        }),
      ),
    })
    renderForm(<AutoBackupSection />)
    expect(await screen.findByText(/Letzte erfolgreiche Sicherung/)).toBeTruthy()
    expect(screen.getByText(/4 Stände/)).toBeTruthy()
    const alert = await screen.findByText(/Die letzte Sicherung ist fehlgeschlagen/)
    expect(alert.textContent).toContain('nicht erreichbar')
  })

  it('„Jetzt sichern“ ruft die Sicherung auf und meldet Erfolg', async () => {
    const api = mockApi({
      getAutoBackup: vi.fn(async () => info({ enabled: true, folder: 'D:\\S' })),
      runAutoBackup: vi.fn(async () => ({
        ok: true,
        error: null,
        ...info({ enabled: true, folder: 'D:\\S', existing: 1, lastSuccessAt: '2026-03-01T10:00:00.000Z' }),
      })),
    })
    const toast = vi.fn()
    const { user } = renderForm(<AutoBackupSection toast={toast} />)
    await user.click(await screen.findByRole('button', { name: 'Jetzt sichern' }))
    await waitFor(() => expect(api.runAutoBackup).toHaveBeenCalled())
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Sicherung gespeichert'))
    expect(await screen.findByText(/Im Ordner liegen 1 Stand/)).toBeTruthy()
  })

  it('zeigt die Warnung zu fehlenden Dokumenten und meldet nicht einfach Erfolg', async () => {
    const warning = 'In der letzten Sicherung fehlt 1 Dokument: cv.pdf.'
    const state = info({ enabled: true, folder: 'D:\\S', existing: 1, lastSuccessAt: '2026-03-01T10:00:00.000Z', lastWarning: warning })
    mockApi({
      getAutoBackup: vi.fn(async () => info({ enabled: true, folder: 'D:\\S' })),
      runAutoBackup: vi.fn(async () => ({ ok: true, error: null, ...state })),
    })
    const toast = vi.fn()
    const { user } = renderForm(<AutoBackupSection toast={toast} />)
    await user.click(await screen.findByRole('button', { name: 'Jetzt sichern' }))
    expect((await screen.findByRole('alert')).textContent).toContain('cv.pdf')
    expect(toast).toHaveBeenCalledWith('Sicherung gespeichert, aber unvollständig')
  })
})
