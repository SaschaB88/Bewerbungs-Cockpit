import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import ApplicationForm from '../forms/ApplicationForm.jsx'
import { duplicateApplicationFormValues } from '../forms/applicationFormState.js'
import { clearApplicationDraft } from '../../src/applicationDraft.mjs'
import { mockApi, renderForm } from './helpers.jsx'

function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const original = {
  id: 7,
  company: 'Muster GmbH',
  role: 'Entwickler',
  status: 'rejected',
  applied_at: '2026-01-05',
  url: 'https://example.com/job',
  notes: 'Gespräch war gut',
  channel: 'email',
  source: 'LinkedIn',
  employer_street: 'Hauptstr. 1',
  employer_zip: '12345',
  employer_city: 'Berlin',
  location: 'Berlin',
  work_mode: 'hybrid',
  employment_type: 'full_time',
  salary_range: '60-70k',
  reference_number: 'K-42',
  placement_proposal: true,
  vv_number: '99',
  result: 'rejected',
  closed_at: '2026-02-01',
  deadline: '2026-01-31',
  follow_up_at: '2026-01-20',
  archived: true,
  tags: ['remote', 'Wunschfirma'],
}

beforeEach(() => clearApplicationDraft())

describe('Bewerbung duplizieren (F7)', () => {
  it('übernimmt Firma, Anschrift, Fundstelle und Tags; Datum heute, Status Geplant', () => {
    const v = duplicateApplicationFormValues(original)
    expect(v).toMatchObject({
      company: 'Muster GmbH',
      role: 'Entwickler',
      channel: 'email',
      source: 'LinkedIn',
      employer_street: 'Hauptstr. 1',
      employer_zip: '12345',
      employer_city: 'Berlin',
      location: 'Berlin',
      work_mode: 'hybrid',
      employment_type: 'full_time',
      salary_range: '60-70k',
      tags: 'remote, Wunschfirma',
      status: 'planned',
      applied_at: today(),
    })
  })

  it('übernimmt URL, Notizen, Kennziffer, Ergebnis, Fristen und Archiv-Flag nicht', () => {
    const v = duplicateApplicationFormValues(original)
    expect(v).toMatchObject({
      url: '',
      notes: '',
      reference_number: '',
      result: '',
      closed_at: '',
      deadline: '',
      follow_up_at: '',
      vv_number: '',
      placement_proposal: false,
      archived: false,
    })
  })

  it('nimmt Tag-Namen aus dem zweiten Argument (Detailansicht)', () => {
    expect(duplicateApplicationFormValues({ ...original, tags: undefined }, ['a', 'b']).tags).toBe('a, b')
  })

  it('Formular startet vorbefüllt und speichert eine neue Bewerbung', async () => {
    const api = mockApi()
    const onSaved = vi.fn()
    const { user } = renderForm(<ApplicationForm initialValues={duplicateApplicationFormValues(original)} onSaved={onSaved} />)
    expect(screen.getByLabelText('Unternehmen*:')).toHaveValue('Muster GmbH')
    expect(screen.getByLabelText('Rolle:')).toHaveValue('Entwickler')
    expect(screen.getByLabelText('URL:')).toHaveValue('')
    expect(screen.queryByText(/Entwurf wiederhergestellt/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Bewerbung speichern' }))
    await waitFor(() => expect(api.createApplication).toHaveBeenCalledTimes(1))
    const payload = api.createApplication.mock.calls[0][0]
    expect(payload).toMatchObject({ company: 'Muster GmbH', status: 'planned', applied_at: today(), source: 'LinkedIn', tags: ['remote', 'Wunschfirma'] })
    expect(payload.id).toBeUndefined()
    expect(onSaved).toHaveBeenCalled()
  })

  it('zeigt die Dubletten-Warnung aus F6 für das Original', async () => {
    mockApi({ listApplications: vi.fn(async () => [{ ...original }]) })
    renderForm(<ApplicationForm initialValues={duplicateApplicationFormValues(original)} />)
    const note = await screen.findByRole('status')
    expect(note).toHaveTextContent('Bei Muster GmbH gibt es schon eine Bewerbung als Entwickler')
  })
})
