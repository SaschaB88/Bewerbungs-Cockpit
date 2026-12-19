import React from 'react'
import { describe, it, expect } from 'vitest'
import { screen, within } from '@testing-library/react'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SourceStatsPanel from '../components/SourceStatsPanel.jsx'

const sources = {
  sent: 5,
  bySource: [
    { key: 'linkedin', label: 'LinkedIn', sent: 3, response: 2, interview: 1, responseRate: 67, interviewRate: 33 },
    { key: '', label: 'Keine Angabe', sent: 2, response: 0, interview: 0, responseRate: 0, interviewRate: 0 },
  ],
  byChannel: [
    { key: 'E-Mail', label: 'E-Mail', sent: 5, response: 2, interview: 1, responseRate: 40, interviewRate: 20 },
  ],
  weekly: [
    { key: '2026-11-09', label: 'ab 09.11.', count: 1 },
    { key: '2026-11-16', label: 'ab 16.11.', count: 4 },
  ],
  monthly: [{ key: '2026-11', label: 'Nov 2026', count: 5 }],
}

describe('Auswertung nach Fundstelle und Art', () => {
  it('zeigt nichts ohne abgeschickte Bewerbungen', () => {
    const { container } = render(<SourceStatsPanel sources={{ ...sources, sent: 0 }} />)
    expect(container).toBeEmptyDOMElement()
    const none = render(<SourceStatsPanel sources={undefined} />)
    expect(none.container).toBeEmptyDOMElement()
  })

  it('zeigt die Tabelle nach Fundstelle mit Quoten', () => {
    render(<SourceStatsPanel sources={sources} />)
    expect(screen.getByRole('heading', { name: 'Nach Fundstelle' })).toBeInTheDocument()
    const row = screen.getByRole('row', { name: /LinkedIn/ })
    expect(within(row).getByText('3')).toBeInTheDocument()
    expect(row).toHaveTextContent('2 (67 %)')
    expect(row).toHaveTextContent('1 (33 %)')
    expect(screen.getByRole('row', { name: /Keine Angabe/ })).toBeInTheDocument()
  })

  it('wechselt zwischen Fundstelle und Art', async () => {
    const user = userEvent.setup()
    render(<SourceStatsPanel sources={sources} />)
    await user.click(screen.getByRole('button', { name: 'Art' }))
    expect(screen.getByRole('heading', { name: 'Nach Art der Bewerbung' })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /E-Mail/ })).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /LinkedIn/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Art' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('wechselt den Verlauf zwischen Woche und Monat', async () => {
    const user = userEvent.setup()
    render(<SourceStatsPanel sources={sources} />)
    const weekly = screen.getByRole('list', { name: 'Bewerbungen pro Woche' })
    expect(within(weekly).getAllByRole('listitem')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Monat' }))
    const monthly = screen.getByRole('list', { name: 'Bewerbungen pro Monat' })
    expect(within(monthly).getByText('Nov 2026')).toBeInTheDocument()
  })
})
