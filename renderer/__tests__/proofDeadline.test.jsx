import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import AppPages from '../components/app/AppPages.jsx'

const november = { from: '2026-11-01', to: '2026-11-30' }
const deadline = {
  key: 'proof:2026-11-01:2026-12-05',
  kind: 'proof',
  label: 'Nachweis abgeben',
  bucket: 'today',
  day: '2026-12-05',
  when: 'heute',
  application_id: null,
  company: '',
  role: null,
  title: 'Nachweis für November',
  note: 'noch nicht erstellt',
  period: november,
}

function Pages() {
  const [page, setPage] = React.useState('dashboard')
  return (
    <>
      <button onClick={() => setPage('dashboard')}>Zum Dashboard</button>
      <button onClick={() => setPage('proof')}>Seitenleiste Nachweis</button>
      <AppPages page={page} onNavigate={setPage} searchRequest={0} toast={() => {}} />
    </>
  )
}

describe('Abgabetermin für den Nachweis (N6)', () => {
  it('steht in „Als Nächstes“ und öffnet den Nachweis mit dem passenden Monat', async () => {
    const getProofPreview = vi.fn(async () => null)
    mockApi({
      getReminders: async () => ({ groups: { overdue: [], today: [deadline], week: [], hint: [] }, counts: {}, total: 1, upcomingDays: 7 }),
      getProofPreview,
    })
    const { user } = renderForm(<Pages />)
    expect(await screen.findByText('Nachweis abgeben')).toBeInTheDocument()
    expect(screen.getByText('noch nicht erstellt')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Erledigt' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Nachweis für November' }))
    await waitFor(() => expect(getProofPreview).toHaveBeenLastCalledWith(november))

    // Über die Seitenleiste beginnt die Seite wieder mit dem laufenden Monat.
    await user.click(screen.getByRole('button', { name: 'Zum Dashboard' }))
    await user.click(screen.getByRole('button', { name: 'Seitenleiste Nachweis' }))
    await waitFor(() => expect(getProofPreview).toHaveBeenCalledTimes(2))
    expect(getProofPreview).not.toHaveBeenLastCalledWith(november)
  })
})
