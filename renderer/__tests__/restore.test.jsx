import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import DataPage from '../pages/DataPage.jsx'
import { mockApi, renderForm } from './helpers.jsx'

const counts = { applications: 1, companies: 1, contacts: 0, activities: 0, documents: 1, trash: 0 }

function setup(kind) {
  mockApi({
    chooseRestoreFile: vi.fn(async () => ({
      ok: true,
      token: 't',
      fileName: 'datei',
      summary: { kind, createdAt: null, counts, files: 0, documentsWithoutFile: 1 },
    })),
    restoreBackup: vi.fn(async () => ({ ok: true, counts, documentsKept: kind === 'database' })),
    cancelPendingImport: vi.fn(),
  })
  return renderForm(<DataPage />)
}

describe('Sicherung wiederherstellen', () => {
  it('sagt bei einer reinen Datenbankdatei, dass die Dokumente erhalten bleiben', async () => {
    const { user } = setup('database')
    await user.click(screen.getByRole('button', { name: 'Sicherung auswählen…' }))
    expect(await screen.findByText(/Deine vorhandenen Dokumente bleiben erhalten/)).toBeInTheDocument()
    expect(screen.queryByText(/nur als Eintrag enthalten/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Daten ersetzen' }))
    expect(await screen.findByText(/Die Dokumente wurden nicht verändert/)).toBeInTheDocument()
  })

  it('warnt bei einer vollständigen Sicherung vor Einträgen ohne Datei', async () => {
    const { user } = setup('backup')
    await user.click(screen.getByRole('button', { name: 'Sicherung auswählen…' }))
    expect(await screen.findByText(/nur als Eintrag enthalten/)).toBeInTheDocument()
    expect(screen.queryByText(/bleiben erhalten\./)).not.toBeInTheDocument()
  })
})
