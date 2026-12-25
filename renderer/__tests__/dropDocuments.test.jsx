import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataProvider } from '../DataStore.jsx'
import { ToastContext } from '../appContext.js'
import ApplicationDetailPanel from '../components/ApplicationDetailPanel.jsx'
import { mockApi } from './helpers.jsx'

const application = { id: 7, company: 'Muster GmbH', role: 'Entwickler', status: 'applied', status_history: [], proof_submissions: [] }
const file = new File(['x'], 'CV.pdf')
const withFiles = (files = [file]) => ({ dataTransfer: { types: ['Files'], files } })
const hint = () => screen.queryByText('Loslassen, um Dateien anzuhängen')

async function renderDetail(attachDroppedDocuments = vi.fn(async () => ({ ok: true, added: [{ id: 1 }], errors: [] }))) {
  const api = mockApi({
    getApplicationFull: vi.fn(async () => ({ application, tags: [], contacts: [], activities: [], documents: [] })),
    getDocumentKinds: vi.fn(async () => null),
    attachDroppedDocuments,
  })
  const showToast = vi.fn()
  const user = userEvent.setup()
  render(
    <ToastContext.Provider value={showToast}>
      <DataProvider>
        <ApplicationDetailPanel applicationId={7} onClose={vi.fn()} />
      </DataProvider>
    </ToastContext.Provider>,
  )
  await screen.findByRole('heading', { name: 'Dokumente' })
  // Die Effekte (auch die Drag-Listener) laufen erst nach dem Rendern.
  await waitFor(() => expect(api.getDocumentKinds).toHaveBeenCalled())
  return { api, user, showToast, drawer: screen.getByRole('dialog') }
}

describe('Dateien in die Detailansicht ziehen (N3)', () => {
  it('zeigt beim Ziehen den Hinweis mit der Art und hängt beim Loslassen an', async () => {
    const { api, user, showToast, drawer } = await renderDetail()
    await user.selectOptions(screen.getByLabelText('Art:'), 'cv')
    fireEvent.dragOver(drawer, withFiles())
    expect(hint().parentElement).toHaveTextContent('Art: Lebenslauf')
    fireEvent.drop(drawer, withFiles())
    expect(hint()).not.toBeInTheDocument()
    expect(api.attachDroppedDocuments).toHaveBeenCalledWith(7, 'cv', [file])
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Dokument angehängt'))
  })

  it('blendet den Hinweis erst beim Verlassen der Detailansicht aus', async () => {
    const { drawer } = await renderDetail()
    const leave = relatedTarget => {
      const event = createEvent.dragLeave(drawer, withFiles())
      Object.defineProperty(event, 'relatedTarget', { value: relatedTarget })
      fireEvent(drawer, event)
    }
    fireEvent.dragEnter(drawer, withFiles())
    leave(screen.getByRole('heading', { name: 'Dokumente' }))
    expect(hint()).toBeInTheDocument()
    leave(null)
    expect(hint()).not.toBeInTheDocument()
  })

  it('lässt gezogenen Text unberührt', async () => {
    const { api, drawer } = await renderDetail()
    const text = { dataTransfer: { types: ['text/plain'], files: [] } }
    expect(fireEvent.dragOver(drawer, text)).toBe(true)
    expect(hint()).not.toBeInTheDocument()
    expect(fireEvent.drop(drawer, text)).toBe(true)
    expect(api.attachDroppedDocuments).not.toHaveBeenCalled()
  })

  it('nimmt während des Kopierens nichts an', async () => {
    let finish
    const { api, drawer } = await renderDetail(vi.fn(() => new Promise(resolve => (finish = resolve))))
    fireEvent.drop(drawer, withFiles())
    await screen.findByRole('button', { name: 'Kopiere…' })
    fireEvent.dragOver(drawer, withFiles())
    expect(hint()).not.toBeInTheDocument()
    expect(fireEvent.drop(drawer, withFiles())).toBe(false)
    expect(api.attachDroppedDocuments).toHaveBeenCalledTimes(1)
    finish({ ok: true, added: [{ id: 1 }], errors: [] })
    await screen.findByRole('button', { name: 'Datei anhängen…' })
  })

  it('nennt abgelehnte Dateien', async () => {
    const { showToast, drawer } = await renderDetail(
      vi.fn(async () => ({ ok: false, added: [], errors: [{ name: 'a.exe', message: 'Dateityp nicht erlaubt' }] })),
    )
    fireEvent.drop(drawer, withFiles())
    expect(await screen.findByText('a.exe: Dateityp nicht erlaubt')).toBeInTheDocument()
    expect(showToast).not.toHaveBeenCalled()
  })

  it('behält Eingaben in einem offenen Formular', async () => {
    const { user, showToast, drawer } = await renderDetail()
    await user.click(screen.getByRole('button', { name: 'Kontakt hinzufügen' }))
    await user.type(screen.getByLabelText(/^Name/), 'Erika')
    fireEvent.drop(drawer, withFiles())
    await waitFor(() => expect(showToast).toHaveBeenCalled())
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Erika')
  })
})
