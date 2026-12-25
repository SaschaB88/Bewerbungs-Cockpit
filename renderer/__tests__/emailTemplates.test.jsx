import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import EmailTemplatesPage from '../pages/EmailTemplatesPage.jsx'
import Sidebar from '../components/Sidebar.jsx'
import { ToastContext } from '../appContext.js'

const renderPage = api => {
  mockApi(api)
  const toast = vi.fn()
  return {
    toast,
    ...renderForm(
      <ToastContext.Provider value={toast}>
        <EmailTemplatesPage />
      </ToastContext.Provider>,
    ),
  }
}

describe('E-Mail-Vorlagen (N5)', () => {
  it('hat einen eigenen Eintrag in der Seitenleiste', async () => {
    mockApi()
    const onNavigate = vi.fn()
    const { user } = renderForm(<Sidebar page="dashboard" onNavigate={onNavigate} />)
    await user.click(screen.getByRole('button', { name: 'E-Mail-Vorlagen' }))
    expect(onNavigate).toHaveBeenCalledWith('templates')
  })

  it('kopiert Betreff und Text der gewählten Vorlage mit dem eigenen Namen', async () => {
    const copyText = vi.fn(async () => ({ ok: true }))
    const { user, toast } = renderPage({ copyText, getSettings: vi.fn(async () => ({ applicant_name: 'Kim Beispiel' })) })
    const choice = screen.getByRole('button', { name: 'Angebot ablehnen' })
    await user.click(choice)
    expect(choice.getAttribute('aria-current')).toBe('true')
    const detail = screen.getByRole('region', { name: 'Angebot ablehnen' })
    expect(await within(detail).findByText(/Kim Beispiel/)).toBeTruthy()

    await user.click(within(detail).getByRole('button', { name: 'Betreff kopieren' }))
    expect(copyText).toHaveBeenLastCalledWith('Ihr Angebot für die Stelle als [Stelle]')
    expect(toast).toHaveBeenLastCalledWith('Betreff kopiert')

    await user.click(within(detail).getByRole('button', { name: 'Text kopieren' }))
    expect(copyText.mock.lastCall[0]).toMatch(/^Guten Tag [\s\S]+nicht anzunehmen[\s\S]+Mit freundlichen Grüßen\nKim Beispiel$/)
    expect(toast).toHaveBeenLastCalledWith('Text kopiert')
  })

  it('zeigt einen Fehler, wenn das Kopieren scheitert', async () => {
    const { user, toast } = renderPage({
      copyText: vi.fn(async () => {
        throw new Error('Der Text konnte nicht kopiert werden.')
      }),
    })
    await user.click(screen.getByRole('button', { name: 'Text kopieren' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Der Text konnte nicht kopiert werden.')
    expect(toast).not.toHaveBeenCalled()
  })
})
