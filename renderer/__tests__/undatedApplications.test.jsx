import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import { DetailContext } from '../appContext.js'
import { useDataActions } from '../DataStore.jsx'
import ProofPage from '../pages/ProofPage.jsx'
import ApplicationsPage from '../pages/ApplicationsPage.jsx'

const report = undated => ({ periodLabel: '01.11.2026 bis 30.11.2026', rows: [], undated })

describe('Bewerbungen ohne „Beworben am“ (K1)', () => {
  it('nennt sie auf der Nachweis-Seite, öffnet den Eintrag und lädt nach Änderungen neu', async () => {
    let undated = [{ id: 7, company: 'Acme', role: 'Dev' }]
    mockApi({ getProofPreview: vi.fn(async () => report(undated)) })
    const openDetail = vi.fn()
    let changed
    function Probe() {
      changed = useDataActions().changed
      return null
    }
    const { user } = renderForm(
      <DetailContext.Provider value={{ openDetail }}>
        <Probe />
        <ProofPage />
      </DetailContext.Provider>,
    )
    const notice = await screen.findByRole('group', { name: 'Bewerbungen ohne Datum' })
    expect(notice).toHaveTextContent('1 Bewerbung ohne „Beworben am“ ist nicht enthalten')
    await user.click(within(notice).getByRole('button', { name: 'Acme (Dev)' }))
    expect(openDetail).toHaveBeenCalledWith(7)

    undated = []
    changed('application')
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Bewerbungen ohne Datum' })).not.toBeInTheDocument())
  })

  it('kürzt eine lange Liste', async () => {
    const undated = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, company: `Firma ${i + 1}`, role: '' }))
    mockApi({ getProofPreview: vi.fn(async () => report(undated)) })
    renderForm(<ProofPage />)
    const notice = await screen.findByRole('group', { name: 'Bewerbungen ohne Datum' })
    expect(within(notice).getAllByRole('button')).toHaveLength(10)
    expect(notice).toHaveTextContent('12 Bewerbungen ohne „Beworben am“ sind nicht enthalten')
    expect(notice).toHaveTextContent('und 2 weitere')
  })

  it('zeigt in der Liste „Datum fehlt“, aber nicht bei geplanten', async () => {
    const base = { archived: false, tags: [], applied_at: null, created_at: '2026-01-05T10:00:00.000Z' }
    mockApi({
      listApplications: vi.fn(async () => [
        { ...base, id: 1, company: 'Abgeschickt GmbH', status: 'applied' },
        { ...base, id: 2, company: 'Geplant AG', status: 'planned' },
      ]),
    })
    renderForm(<ApplicationsPage />)
    const sent = await screen.findByRole('row', { name: /Abgeschickt GmbH/ })
    expect(within(sent).getByText('Datum fehlt')).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /Geplant AG/ })).queryByText('Datum fehlt')).not.toBeInTheDocument()
  })
})
