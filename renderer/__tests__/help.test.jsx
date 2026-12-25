import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import HelpPage from '../pages/HelpPage.jsx'

describe('Hilfe (N10)', () => {
  it('führt aus der Kurzanleitung auf die passenden Seiten', async () => {
    mockApi()
    const onNavigate = vi.fn()
    const { user } = renderForm(<HelpPage onNavigate={onNavigate} />)
    for (const [name, page] of [
      ['Zu den Einstellungen', 'settings'],
      ['Zu den Bewerbungen', 'applications'],
      ['Zum Dashboard', 'dashboard'],
      ['Zum Nachweis', 'proof'],
      ['Zur Datensicherung', 'data'],
    ]) {
      await user.click(screen.getByRole('button', { name }))
      expect(onNavigate).toHaveBeenLastCalledWith(page)
    }
  })

  it('verlinkt die Formulare mit der Version und warnt vor persönlichen Daten', async () => {
    mockApi({ getUpdateState: vi.fn(async () => ({ status: 'idle', currentVersion: '1.2.3' })) })
    renderForm(<HelpPage onNavigate={vi.fn()} />)
    const bug = screen.getByRole('link', { name: 'Fehler melden' })
    await waitFor(() => expect(bug.getAttribute('href')).toMatch(/\/issues\/new\?template=fehler\.yml&version=1\.2\.3$/))
    expect(bug.getAttribute('target')).toBe('_blank')
    expect(screen.getByRole('link', { name: 'Idee vorschlagen' }).getAttribute('href')).toContain('template=idee.yml')
    expect(screen.getByRole('link', { name: 'Frage stellen' }).getAttribute('href')).toContain('template=frage.yml')
    expect(screen.getByText(/Meldungen auf GitHub sind öffentlich/)).toBeTruthy()
  })

  it('zeigt die Formulare auch ohne bekannte Version', () => {
    mockApi()
    renderForm(<HelpPage onNavigate={vi.fn()} />)
    expect(screen.getByRole('link', { name: 'Fehler melden' }).getAttribute('href')).toMatch(/template=fehler\.yml$/)
  })
})
