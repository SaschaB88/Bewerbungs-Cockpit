import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import ApplicationForm from '../forms/ApplicationForm.jsx'
import { DetailContext } from '../appContext.js'
import { mockApi, renderForm } from './helpers.jsx'

const existing = [{ id: 7, company_name: 'Muster GmbH', role: 'Entwickler', applied_at: '2026-11-03', status: 'applied' }]

describe('Dubletten-Hinweis beim Anlegen (F6)', () => {
  it('warnt bei gleicher Firma und Stelle, blockiert das Speichern aber nicht', async () => {
    const api = mockApi({ listApplications: vi.fn(async () => existing) })
    const onSaved = vi.fn()
    const { user } = renderForm(<ApplicationForm onSaved={onSaved} />)
    await screen.findByRole('option', { name: 'Beworben' })
    await user.type(screen.getByLabelText('Unternehmen*:'), 'muster gmbh')
    await user.type(screen.getByLabelText('Rolle:'), 'Entwickler')
    const note = await screen.findByRole('status')
    expect(note).toHaveTextContent('Bei Muster GmbH gibt es schon eine Bewerbung als Entwickler')
    expect(note).toHaveTextContent('03.11.2026')
    await user.click(screen.getByRole('button', { name: 'Bewerbung speichern' }))
    await waitFor(() => expect(api.createApplication).toHaveBeenCalledTimes(1))
    expect(onSaved).toHaveBeenCalled()
  })

  it('warnt nicht bei anderer Stelle', async () => {
    mockApi({ listApplications: vi.fn(async () => existing) })
    const { user } = renderForm(<ApplicationForm />)
    await user.type(screen.getByLabelText('Unternehmen*:'), 'Muster GmbH')
    await user.type(screen.getByLabelText('Rolle:'), 'Tester')
    await new Promise(r => setTimeout(r, 30))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('öffnet die Detailansicht über den Link', async () => {
    mockApi({ listApplications: vi.fn(async () => existing) })
    const openDetail = vi.fn()
    const onCancel = vi.fn()
    const { user } = renderForm(
      <DetailContext.Provider value={{ openDetail }}>
        <ApplicationForm onCancel={onCancel} />
      </DetailContext.Provider>,
    )
    await user.type(screen.getByLabelText('Unternehmen*:'), 'Muster GmbH')
    await user.type(screen.getByLabelText('Rolle:'), 'Entwickler')
    await user.click(await screen.findByRole('button', { name: 'Zur Bewerbung' }))
    expect(openDetail).toHaveBeenCalledWith(7)
    expect(onCancel).toHaveBeenCalled()
  })

  it('zeigt beim Bearbeiten keinen Hinweis', async () => {
    mockApi({ listApplications: vi.fn(async () => existing) })
    renderForm(<ApplicationForm item={{ ...existing[0], company: 'Muster GmbH', proof_submissions: [] }} onSaved={() => {}} onCancel={() => {}} />)
    await new Promise(r => setTimeout(r, 30))
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('Entwurf „Neue Bewerbung“ (nur Arbeitsspeicher)', () => {
  it('stellt getippte Werte beim erneuten Öffnen wieder her und kann sie verwerfen', async () => {
    mockApi()
    const first = renderForm(<ApplicationForm />)
    await first.user.type(screen.getByLabelText('Unternehmen*:'), 'Acme')
    await first.user.type(screen.getByLabelText('Notizen:'), 'wichtig')
    first.unmount()

    const second = renderForm(<ApplicationForm />)
    expect(screen.getByLabelText('Unternehmen*:')).toHaveValue('Acme')
    expect(screen.getByLabelText('Notizen:')).toHaveValue('wichtig')
    expect(screen.getByText(/Entwurf wiederhergestellt/)).toBeInTheDocument()
    await second.user.click(screen.getByRole('button', { name: 'Verwerfen' }))
    expect(screen.getByLabelText('Unternehmen*:')).toHaveValue('')
    expect(screen.queryByText(/Entwurf wiederhergestellt/)).toBeNull()
    second.unmount()

    renderForm(<ApplicationForm />)
    expect(screen.getByLabelText('Unternehmen*:')).toHaveValue('')
  })

  it('löscht den Entwurf nach erfolgreichem Speichern', async () => {
    mockApi()
    const first = renderForm(<ApplicationForm onSaved={() => {}} />)
    await first.user.type(screen.getByLabelText('Unternehmen*:'), 'Acme')
    await first.user.click(screen.getByRole('button', { name: 'Bewerbung speichern' }))
    await waitFor(() => expect(window.api.createApplication).toHaveBeenCalled())
    first.unmount()
    renderForm(<ApplicationForm />)
    expect(screen.getByLabelText('Unternehmen*:')).toHaveValue('')
    expect(screen.queryByText(/Entwurf wiederhergestellt/)).toBeNull()
  })

  it('behält den Entwurf beim Link zur vorhandenen Bewerbung, beim Abbrechen in der Modal-Hülle nicht', async () => {
    mockApi({ listApplications: vi.fn(async () => existing) })
    const { default: NewApplicationModal } = await import('../components/NewApplicationModal.jsx')
    const openDetail = vi.fn()
    const onClose = vi.fn()
    const ui = () => (
      <DetailContext.Provider value={{ openDetail }}>
        <NewApplicationModal onClose={onClose} onCreated={() => {}} />
      </DetailContext.Provider>
    )
    const a = renderForm(ui())
    await a.user.type(screen.getByLabelText('Unternehmen*:'), 'Muster GmbH')
    await a.user.type(screen.getByLabelText('Rolle:'), 'Entwickler')
    await a.user.click(await screen.findByRole('button', { name: 'Zur Bewerbung' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    a.unmount()

    const b = renderForm(ui())
    expect(screen.getByLabelText('Unternehmen*:')).toHaveValue('Muster GmbH')
    await b.user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    b.unmount()

    renderForm(ui())
    expect(screen.getByLabelText('Unternehmen*:')).toHaveValue('')
  })

  it('Esc fragt bei wiederhergestelltem Entwurf nach (B1-4)', async () => {
    mockApi()
    const { default: NewApplicationModal } = await import('../components/NewApplicationModal.jsx')
    const a = renderForm(<NewApplicationModal onClose={() => {}} onCreated={() => {}} />)
    await a.user.type(screen.getByLabelText('Unternehmen*:'), 'Acme')
    a.unmount()
    const onClose = vi.fn()
    const b = renderForm(<NewApplicationModal onClose={onClose} onCreated={() => {}} />)
    await b.user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByText('Änderungen verwerfen?')).toBeInTheDocument()
  })
})
